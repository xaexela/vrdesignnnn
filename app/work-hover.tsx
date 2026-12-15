"use client";

import { useLayoutEffect, useRef } from "react";
import { mountHoverVideo, type HoverVideo } from "./hover-video";
import type { Work } from "./work-lane";
import { containImage, moveImage, shiftImagePose, viewportBox, type ImageOrigin, type MovingImage } from "./work-motion";
import type { ViewerSelection } from "./work-viewer";

export type HoveredWork = {
  id: number;
  work: Work;
  tile: HTMLElement;
  row: Element;
  origin: ImageOrigin;
};

function expandedBox(origin: ImageOrigin) {
  const { image, box } = origin;
  const ratio = image.naturalWidth / image.naturalHeight;
  const viewport = viewportBox();
  const maxWidth = Math.min(box.width * 1.14, viewport.width - 16);
  const maxHeight = Math.min(256, viewport.height * .46);
  const width = Math.min(maxWidth, maxHeight * ratio, Math.sqrt(box.width * box.height * ratio * 1.3));
  const height = width / ratio;
  const x = Math.max(8, Math.min(viewport.right - width - 8, box.x + (box.width - width) / 2));
  const y = Math.max(8, Math.min(viewport.bottom - height - 8, box.y + (box.height - height) / 2));
  return new DOMRect(x, y, width, height);
}

export function WorkHover({
  hovered,
  active,
  open,
  activate,
  leave,
  discard,
}: {
  hovered: HoveredWork;
  active: boolean;
  open: (work: Work, origin: ViewerSelection["origin"]) => void;
  activate: (id: number) => void;
  leave: (id: number) => void;
  discard: (id: number) => void;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const tileSurface = useRef<HTMLDivElement>(null);
  const motion = useRef<MovingImage | undefined>(undefined);
  const surfaceAnimation = useRef<Animation | undefined>(undefined);
  const video = useRef<HoverVideo | undefined>(undefined);
  const offset = useRef(0);
  const align = useRef<() => void>(() => {});
  const { id, origin, tile, row } = hovered;
  const target = active ? expandedBox(origin) : origin.clip;
  const left = Math.min(origin.clip.left, target.left);
  const top = Math.min(origin.clip.top, target.top);
  const width = Math.max(origin.clip.right, target.right) - left;
  const height = Math.max(origin.clip.bottom, target.bottom) - top;

  useLayoutEffect(() => {
    const root = overlay.current;
    const picture = frame.current;
    const surface = tileSurface.current;
    if (!root || !picture || !surface) return;

    surface.style.opacity = "1";
    const animation = moveImage(picture, origin.image, origin.pose, origin.pose, 0);
    motion.current = animation;
    const rail = row.getBoundingClientRect();
    const follow = () => {
      const bounds = tile.getBoundingClientRect();
      if (bounds.right <= rail.left || bounds.left >= rail.right) {
        root.style.visibility = "hidden";
        discard(id);
        return;
      }
      offset.current = bounds.left - origin.box.left;
      root.style.transform = `translateX(${offset.current}px)`;
    };
    align.current = follow;

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") leave(id);
    }

    function discardOnLayoutChange() {
      discard(id);
    }

    tile.setAttribute("data-lifted", "");
    follow();
    row.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("keydown", dismissOnEscape);
    window.addEventListener("resize", discardOnLayoutChange);
    window.addEventListener("scroll", discardOnLayoutChange, { passive: true });

    return () => {
      video.current?.remove();
      video.current = undefined;
      animation.stop();
      surfaceAnimation.current?.cancel();
      row.removeEventListener("scroll", follow);
      window.removeEventListener("keydown", dismissOnEscape);
      window.removeEventListener("resize", discardOnLayoutChange);
      window.removeEventListener("scroll", discardOnLayoutChange);
      tile.removeAttribute("data-lifted");
    };
  }, [origin, tile, row, id, leave, discard]);

  useLayoutEffect(() => {
    if (!active) return;
    row.setAttribute("data-expanded", String(id));
    return () => {
      if (row.getAttribute("data-expanded") === String(id)) row.removeAttribute("data-expanded");
    };
  }, [active, id, row]);

  useLayoutEffect(() => {
    const picture = motion.current;
    const surface = tileSurface.current;
    if (!picture || !surface) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const current = picture.read();
    const currentOpacity = getComputedStyle(surface).opacity;
    const atRest = !active && !video.current && currentOpacity === "1"
      && current.filter === origin.rest.filter && Number(current.opacity) === Number(origin.rest.opacity);
    const duration = reduced || atRest ? 0 : active ? 240 : 250;
    const goal = active ? containImage(origin.image, expandedBox(origin), viewportBox(), origin.radius) : origin.rest;
    const finish = picture.transition(current, goal, duration);
    const opacity = active ? 0 : 1;
    surfaceAnimation.current?.cancel();
    surface.style.opacity = String(opacity);
    if (duration && typeof surface.animate === "function") {
      surfaceAnimation.current = surface.animate(
        [{ opacity: currentOpacity }, { opacity }],
        { duration, easing: active ? "ease-out" : "ease-in", fill: "backwards" },
      );
    }

    let superseded = false;
    finish.then(() => {
      if (!active && !superseded) discard(id);
    }, () => {});
    return () => { superseded = true; };
  }, [active, origin, id, discard]);

  useLayoutEffect(() => {
    const src = hovered.work.motion;
    const surface = motion.current?.surface;
    if (!src || !surface) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    const updatePlayback = () => {
      window.clearTimeout(timer);
      if (!active || preference.matches) {
        video.current?.pause();
        return;
      }

      timer = window.setTimeout(() => {
        video.current ??= mountHoverVideo(surface, src);
        video.current.play();
      }, video.current ? 0 : 105);
    };

    updatePlayback();
    preference.addEventListener("change", updatePlayback);
    return () => {
      window.clearTimeout(timer);
      preference.removeEventListener("change", updatePlayback);
    };
  }, [active, hovered.work.motion]);

  function showWork() {
    const picture = motion.current;
    if (!picture) return;
    align.current();
    const snapshot = video.current?.frame(hovered.work.image.width, hovered.work.image.height);
    open(hovered.work, {
      image: snapshot ?? picture.image,
      pose: shiftImagePose(picture.read(), offset.current),
      preview: snapshot?.src,
    });
  }

  return (
    <div className="work-hover" ref={overlay} data-active={active || undefined} aria-hidden="true">
      <div className="work-hover-surface" ref={tileSurface} style={{
        left: origin.box.left, top: origin.box.top, width: origin.box.width, height: origin.box.height,
        border: origin.border, borderRadius: origin.radius, backgroundColor: origin.background,
      }} />
      <div className="image-flight" ref={frame} />
      <div
        className="work-hover-hit"
        data-hover-hit={id}
        style={{ left, top, width, height }}
        onPointerEnter={() => activate(id)}
        onPointerLeave={() => leave(id)}
        onClick={showWork}
      />
    </div>
  );
}
