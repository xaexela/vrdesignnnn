function setupMotion() {
  const root = document.documentElement;
  const toggle = document.querySelector('#motion-button');
  const dialog = document.querySelector('#lightbox');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const videos = Array.from(document.querySelectorAll('.motion-video'));
  const sections = document.querySelectorAll('.section-head, .about-grid, .service-grid, .footer-grid');
  let enabled = !reducedMotion.matches;

  function updateTitle() {
    toggle.title = i18n.message(enabled ? 'pauseMotion' : 'playMotion');
  }

  function updatePlayback() {
    const idle = document.hidden || dialog.open;
    root.dataset.motion = enabled ? 'on' : 'off';
    toggle.setAttribute('aria-pressed', String(enabled));
    updateTitle();

    videos.forEach(video => {
      if (!enabled || idle || !video.parentElement.classList.contains('is-in-view') || video.error) {
        video.pause();
        return;
      }

      if (!video.hasAttribute('src')) {
        video.src = video.dataset.src;
      }

      if (video.paused) {
        video.play().catch(error => {
          if (error.name !== 'AbortError' && video.paused) {
            video.parentElement.classList.remove('has-frame');
          }
        });
      }
    });
  }

  videos.forEach(video => {
    video.muted = true;
    video.addEventListener('playing', () => video.parentElement.classList.add('has-frame'));
    video.addEventListener('error', () => video.parentElement.classList.remove('has-frame'));
  });

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    updatePlayback();
  });

  reducedMotion.addEventListener('change', event => {
    enabled = !event.matches;
    updatePlayback();
  });

  document.addEventListener('site:languagechange', updateTitle);
  document.addEventListener('visibilitychange', updatePlayback);
  dialog.addEventListener('toggle', updatePlayback);

  const previewObserver = new IntersectionObserver(entries => {
    entries.forEach(({ target, intersectionRatio }) => {
      target.classList.toggle('is-in-view', intersectionRatio >= .1);
    });
    updatePlayback();
  }, { threshold: .1 });

  updatePlayback();
  videos.forEach(video => previewObserver.observe(video.parentElement));

  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        target.classList.add('has-entered');
        sectionObserver.unobserve(target);
      }
    });
  }, { rootMargin: '0px 0px -24px' });
  sections.forEach(section => sectionObserver.observe(section));
}

function fadeLoadedImage(image) {
  return image.animate({ opacity: [0, 1] }, { duration: 220, easing: 'ease-out' });
}

function setupPreviewImages() {
  const root = document.documentElement;
  const dialog = document.querySelector('#lightbox');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target: image, isIntersecting }) => {
      if (!isIntersecting) {
        return;
      }

      observer.unobserve(image);
      if (image.complete) {
        return;
      }

      image.classList.add('image-pending');
      image.decode().then(() => {
        const card = image.closest('.work-card');
        const cardIsEntering = card?.getAnimations().some(animation => animation.playState === 'running');
        if (root.dataset.motion === 'on' && !document.hidden && !dialog.open && !cardIsEntering &&
            !image.closest('[hidden], .has-frame')) {
          fadeLoadedImage(image);
        }
      }, () => {}).finally(() => image.classList.remove('image-pending'));
    });
  });

  document.querySelectorAll('.category > img, .work-preview img').forEach(image => observer.observe(image));
}

function setupSectionNavigation() {
  document.querySelectorAll('a[data-scroll-section]').forEach(link => {
    const target = document.getElementById(link.hash.slice(1));

    link.addEventListener('click', event => {
      if (!target || event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
        return;
      }

      event.preventDefault();
      if (window.location.hash) {
        const url = new URL(window.location.href);
        url.hash = '';
        window.history.replaceState(window.history.state, '', url);
      }

      target.focus({ preventScroll: true });
      target.scrollIntoView();
    });
  });
}

function setupPortfolio() {
  const tabList = document.querySelector('#work-categories');
  const tabs = Array.from(tabList.querySelectorAll('a'));
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  let selectedIndex = -1;

  function select(index, focus = false) {
    if (index !== selectedIndex) {
      tabs.forEach((tab, position) => {
        const current = position === index;
        tab.setAttribute('aria-selected', String(current));
        tab.tabIndex = current ? 0 : -1;
        panels[position].hidden = !current;
        panels[position].classList.toggle('is-switching', current && selectedIndex !== -1);
      });
      selectedIndex = index;
    }

    if (focus) {
      tabs[index].focus();
    }
  }

  function selectedFromHash() {
    return tabs.findIndex(tab => tab.hash === window.location.hash);
  }

  function updateLabel() {
    tabList.setAttribute('aria-label', i18n.message('portfolioCategories'));
  }

  tabList.setAttribute('role', 'tablist');
  updateLabel();
  document.addEventListener('site:languagechange', updateLabel);

  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;

    tab.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
        return;
      }

      event.preventDefault();
      select(index);
    });
  });

  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) {
      return;
    }

    const destinations = {
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };

    if (Object.hasOwn(destinations, event.key)) {
      event.preventDefault();
      select(destinations[event.key], true);
    } else if (event.key === ' ') {
      event.preventDefault();
      select(index);
    }
  });

  select(Math.max(0, selectedFromHash()));
  window.addEventListener('hashchange', () => {
    const index = selectedFromHash();
    if (index >= 0) {
      select(index);
      panels[index].scrollIntoView();
    }
  });
}

function setupLightbox() {
  const dialog = document.querySelector('#lightbox');
  if (typeof dialog.showModal !== 'function') {
    return;
  }

  const gallery = dialog.querySelector('.lightbox-gallery');
  const thumbnails = dialog.querySelector('.lightbox-thumbnails');
  const root = document.documentElement;
  const items = new Map();
  const decodedSources = new Set();
  const wheelDistance = 60;
  let trigger;
  let activeThumbnail;
  let pendingIndex;
  let wheelTravel = 0;
  let lastWheelInput = -Infinity;
  let drag;
  let ignoreDragClick = false;

  function currentIndex() {
    const index = Math.round(gallery.scrollLeft / (gallery.clientWidth || 1));
    return Math.max(0, Math.min(gallery.children.length - 1, index));
  }

  function slideOffset(slide) {
    return Math.min(slide.offsetLeft, gallery.scrollWidth - gallery.clientWidth);
  }

  function updateThumbnail() {
    const thumbnail = thumbnails.children[currentIndex()];
    if (thumbnail === activeThumbnail) {
      return;
    }

    activeThumbnail?.removeAttribute('aria-current');
    thumbnail?.setAttribute('aria-current', 'true');
    activeThumbnail = thumbnail;
  }

  function showSlide(index, animate = true) {
    const targetIndex = Math.max(0, Math.min(gallery.children.length - 1, index));
    const slide = gallery.children[targetIndex];
    if (!slide || (animate && pendingIndex === targetIndex)) {
      return;
    }

    const left = slideOffset(slide);
    const smooth = animate && root.dataset.motion === 'on' && Math.abs(gallery.scrollLeft - left) > 1;
    pendingIndex = smooth ? targetIndex : undefined;

    // Let the transition finish before handing control back to native scroll snapping.
    gallery.classList.add('is-settling');
    gallery.scrollTo({ left, behavior: smooth ? 'smooth' : 'instant' });
    if (!smooth) {
      gallery.classList.remove('is-settling');
      updateThumbnail();
      updateCurrentImage();
    }
  }

  function closeLightbox() {
    if (dialog.classList.contains('is-closing')) {
      return;
    }

    items.forEach(item => item.fade?.pause());
    const appearance = getComputedStyle(dialog);
    dialog.style.setProperty('--exit-opacity', appearance.opacity);
    dialog.style.setProperty('--exit-filter', appearance.filter);
    dialog.style.setProperty('--exit-backdrop-opacity', getComputedStyle(dialog, '::backdrop').opacity);
    dialog.classList.add('is-closing');
    const animations = dialog.getAnimations();
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => dialog.close());
  }

  function updateImage(item) {
    if (!dialog.open || dialog.classList.contains('is-closing')) {
      return;
    }

    const allowMotion = root.dataset.motion === 'on' && !document.hidden;
    const atRest = item.inFocus && pendingIndex === undefined && !drag?.moved &&
      Math.abs(gallery.scrollLeft - slideOffset(item.slide)) <= 1;
    const loadOriginal = item.visible && !item.failed && (!item.animated || allowMotion);

    if (item.fullImage?.isConnected) {
      if (item.animated && (!loadOriginal || !item.inFocus)) {
        item.fade?.cancel();
        item.fullImage.remove();
        item.image.hidden = item.image.complete && !item.image.naturalWidth;
        item.status.hidden = !item.image.hidden;
        item.image.removeAttribute('aria-hidden');
      } else if (item.fade) {
        if (!allowMotion) {
          item.fade.finish();
        } else if (atRest) {
          item.fade.play();
        } else {
          item.fade.pause();
        }
      }
      return;
    }

    if (!loadOriginal) {
      return;
    }

    if (!item.fullImage) {
      const original = new Image();
      original.className = 'lightbox-original-art';
      original.alt = item.image.alt;
      original.draggable = false;
      original.src = item.original;
      item.fullImage = original;
      item.needsFade = !original.complete && !decodedSources.has(original.src);
      original.decode().then(() => {
        decodedSources.add(original.src);
        item.decoded = true;
        if (item.slide.isConnected) {
          updateImage(item);
        }
      }, () => {
        item.failed = true;
      });
    }

    if (!item.decoded || !atRest) {
      return;
    }

    item.art.append(item.fullImage);
    item.status.hidden = true;
    item.image.setAttribute('aria-hidden', 'true');
    const dialogIsEntering = dialog.getAnimations().some(animation => animation.playState === 'running');
    if (item.needsFade && allowMotion && !dialogIsEntering) {
      const fade = fadeLoadedImage(item.fullImage);
      item.fade = fade;
      fade.finished.then(() => {
        item.image.hidden = true;
        item.fade = undefined;
      }, () => {
        item.fade = undefined;
      });
    } else {
      item.image.hidden = true;
    }
    item.needsFade = false;
  }

  function updateCurrentImage() {
    const item = items.get(gallery.children[currentIndex()]);
    if (item) {
      updateImage(item);
    }
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, intersectionRatio }) => {
      const item = items.get(target);
      if (item) {
        item.visible = intersectionRatio >= .45;
        item.inFocus = intersectionRatio >= .98;
        updateImage(item);
      }
    });
  }, { root: gallery, threshold: [.45, .98] });

  function updateMotionImages() {
    items.forEach(item => {
      if (item.animated || item.fade) {
        updateImage(item);
      }
    });
  }

  const motionObserver = new MutationObserver(updateMotionImages);
  motionObserver.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  document.addEventListener('visibilitychange', updateMotionImages);

  document.querySelector('#work').addEventListener('click', event => {
    const preview = event.target.closest('.work-preview');
    if (!preview || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      return;
    }

    event.preventDefault();
    trigger = preview;
    const previews = Array.from(preview.closest('.work-panel').querySelectorAll('.work-preview'));
    observer.disconnect();
    items.forEach(item => item.fade?.cancel());
    items.clear();
    dialog.classList.remove('is-closing');
    gallery.classList.remove('is-dragging', 'is-settling');
    drag = undefined;
    thumbnails.replaceChildren();
    activeThumbnail = undefined;
    pendingIndex = undefined;
    wheelTravel = 0;
    lastWheelInput = -Infinity;
    ignoreDragClick = false;

    const slides = previews.map((work, index) => {
      const slide = document.createElement('figure');
      slide.className = 'lightbox-slide';

      const title = document.createElement('strong');
      title.textContent = work.closest('.work-card').querySelector('h4').textContent;
      const position = document.createElement('span');
      position.textContent = `${index + 1} / ${previews.length}`;
      const caption = document.createElement('figcaption');
      caption.append(title, position);

      const image = new Image();
      image.alt = title.textContent;
      image.draggable = false;
      image.loading = work === preview ? 'eager' : 'lazy';
      image.decoding = 'async';
      const status = document.createElement('p');
      status.className = 'lightbox-error';
      status.setAttribute('role', 'status');
      status.textContent = i18n.message('imageError');
      status.hidden = true;
      const item = {
        slide,
        image,
        status,
        poster: work.querySelector('img').src,
        original: work.href,
        animated: Boolean(work.querySelector('.motion-video')),
        visible: work === preview,
        inFocus: work === preview,
        decoded: false,
        failed: false,
      };

      image.addEventListener('load', () => {
        if (!item.fullImage?.isConnected) {
          image.hidden = false;
        }
        status.hidden = true;
      });

      image.addEventListener('error', () => {
        image.hidden = true;
        status.hidden = Boolean(item.fullImage?.isConnected);
      });

      image.src = item.poster;
      const art = document.createElement('div');
      art.className = 'lightbox-art';
      item.art = art;
      art.append(image, status);
      slide.append(art, caption);

      const thumbnail = document.createElement('button');
      thumbnail.className = 'lightbox-thumbnail';
      thumbnail.type = 'button';
      thumbnail.setAttribute('aria-label', i18n.message('artworkPosition', title.textContent, index + 1, previews.length));
      const thumbnailImage = new Image();
      thumbnailImage.alt = '';
      thumbnailImage.src = item.poster;
      thumbnail.append(thumbnailImage);
      thumbnail.addEventListener('click', () => showSlide(index, Math.abs(index - currentIndex()) === 1));
      thumbnails.append(thumbnail);

      items.set(slide, item);
      return slide;
    });

    gallery.replaceChildren(...slides);
    dialog.showModal();
    showSlide(previews.indexOf(preview), false);
    slides.forEach(slide => observer.observe(slide));
  });

  gallery.addEventListener('scroll', () => {
    const target = gallery.children[pendingIndex];
    if (target && Math.abs(gallery.scrollLeft - slideOffset(target)) <= 1) {
      showSlide(pendingIndex, false);
      return;
    }
    updateThumbnail();
    updateCurrentImage();
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (pendingIndex !== undefined) {
      showSlide(pendingIndex, false);
    }
  });

  dialog.addEventListener('wheel', event => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (event.ctrlKey || !delta || dialog.classList.contains('is-closing')) {
      return;
    }

    event.preventDefault();
    const direction = Math.sign(delta);
    if (event.timeStamp - lastWheelInput > 160 || Math.sign(wheelTravel) !== direction) {
      wheelTravel = 0;
    }
    lastWheelInput = event.timeStamp;
    wheelTravel += event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? delta : direction * wheelDistance;
    if (Math.abs(wheelTravel) >= wheelDistance) {
      wheelTravel = 0;
      showSlide((pendingIndex ?? currentIndex()) + direction);
    }
  }, { passive: false });

  dialog.addEventListener('pointerdown', event => {
    ignoreDragClick = false;
    if (!gallery.contains(event.target)) {
      return;
    }

    wheelTravel = 0;
    if (event.pointerType === 'mouse' && event.button === 0) {
      drag = { id: event.pointerId, startX: event.clientX, moved: false };
    } else if (pendingIndex !== undefined) {
      gallery.scrollTo({ left: gallery.scrollLeft, behavior: 'instant' });
      pendingIndex = undefined;
      gallery.classList.remove('is-settling');
    }
  });

  document.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) {
      return;
    }

    if (!(event.buttons & 1)) {
      finishDrag(event);
      return;
    }

    drag.distance = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(drag.distance) < 6) {
        return;
      }

      drag.moved = true;
      drag.index = currentIndex();
      drag.left = gallery.scrollLeft;
      gallery.classList.add('is-dragging');
      pendingIndex = undefined;
      gallery.classList.remove('is-settling');
    }

    gallery.scrollTo({ left: drag.left - drag.distance, behavior: 'instant' });
  });

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) {
      return;
    }

    const gesture = drag;
    drag = undefined;
    if (!gesture.moved) {
      return;
    }

    ignoreDragClick = true;
    let index = currentIndex();
    const threshold = Math.min(90, gallery.clientWidth * .2);
    if (event.type === 'pointerup' && index === gesture.index && Math.abs(gesture.distance) >= threshold) {
      index -= Math.sign(gesture.distance);
    }

    showSlide(index);
    gallery.classList.remove('is-dragging');
  }

  document.addEventListener('pointerup', finishDrag);
  document.addEventListener('pointercancel', finishDrag);

  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    const index = pendingIndex ?? currentIndex();
    const destinations = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      PageUp: index - 1,
      PageDown: index + 1,
      Home: 0,
      End: gallery.children.length - 1,
    };

    if (Object.hasOwn(destinations, event.key)) {
      event.preventDefault();
      const destination = destinations[event.key];
      showSlide(destination, false);
      if (thumbnails.contains(document.activeElement)) {
        thumbnails.children[destination]?.focus({ preventScroll: true });
      }
    }
  });

  dialog.addEventListener('click', event => {
    if (ignoreDragClick) {
      ignoreDragClick = false;
      return;
    }

    if (event.target.closest('button, figcaption, .lightbox-error')) {
      return;
    }

    const image = event.target.closest('.lightbox-art img');
    if (image?.naturalWidth && image.naturalHeight) {
      // The image box fills the viewer, but object-fit contains the artwork inside it.
      const { left, top, width, height } = image.getBoundingClientRect();
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      const centerX = left + width / 2;
      const centerY = top + height / 2;
      if (Math.abs(event.clientX - centerX) <= image.naturalWidth * scale / 2 &&
          Math.abs(event.clientY - centerY) <= image.naturalHeight * scale / 2) {
        return;
      }
    }

    closeLightbox();
  });

  dialog.querySelector('.lightbox-controls').addEventListener('submit', event => {
    event.preventDefault();
    closeLightbox();
  });

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeLightbox();
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) {
      return;
    }

    observer.disconnect();
    dialog.classList.remove('is-closing');
    gallery.classList.remove('is-dragging', 'is-settling');
    drag = undefined;
    pendingIndex = undefined;
    items.forEach(item => item.fade?.cancel());
    items.clear();
    gallery.replaceChildren();
    thumbnails.replaceChildren();
    activeThumbnail = undefined;
    trigger.focus({ preventScroll: true });
  });
}

function setupSupport() {
  const button = document.querySelector('#copy-address');
  const wallet = document.querySelector('#wallet');
  const address = document.querySelector('#wallet-address');
  const status = document.querySelector('#copy-status');
  let statusMessage;

  function showStatus() {
    status.textContent = statusMessage ? i18n.message(statusMessage) : '';
  }

  wallet.hidden = true;
  button.hidden = false;
  document.addEventListener('site:languagechange', showStatus);
  button.addEventListener('click', async () => {
    statusMessage = undefined;
    showStatus();

    try {
      await navigator.clipboard.writeText(address.value);
      wallet.hidden = true;
      statusMessage = 'addressCopied';
    } catch {
      wallet.hidden = false;
      address.focus();
      address.select();
      statusMessage = 'copyManually';
    }
    showStatus();
  });
}

function setupFloatingContact() {
  const contact = document.querySelector('.floating-contact');
  const hero = document.querySelector('.hero');
  const offer = document.querySelector('.pack-order');
  const compact = window.matchMedia('(max-width: 31rem)');
  const visible = new Set([hero]);

  function updateContact() {
    contact.inert = visible.has(hero) || (compact.matches && visible.has(offer));
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting, intersectionRatio }) => {
      if (target === hero ? isIntersecting : intersectionRatio >= .12) {
        visible.add(target);
      } else {
        visible.delete(target);
      }
    });
    updateContact();
  }, { rootMargin: '-96px 0px 0px', threshold: [0, .12] });

  observer.observe(hero);
  observer.observe(offer);
  compact.addEventListener('change', updateContact);
}

setupSectionNavigation();
setupPortfolio();
setupLightbox();
setupSupport();
setupFloatingContact();
setupMotion();
setupPreviewImages();
