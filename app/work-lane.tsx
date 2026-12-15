"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { canLoopGalleryRow, type GalleryUploadState } from "./gallery-data";
import inline from "./inline-edit.module.css";

export type Work = {
  id: string;
  image: StaticImageData;
  original: StaticImageData;
  label: string;
  width: number;
  crop?: string;
  motion?: string;
  upload?: Exclude<GalleryUploadState, { phase: "ready" }>;
};

export type GalleryEdit = { remove: (id: string) => void; retry: (id: string) => void; disabled: boolean };

type Props = {
  works: readonly Work[];
  number: number;
  speed: number;
  viewerOpen: boolean;
  editing?: GalleryEdit;
  openWork: (work: Work, tile: HTMLElement) => void;
  hoverWork: (work: Work, tile: HTMLElement) => void;
  dismissHover: () => void;
};

function WorkTile({ work, index, editing, openWork }: {
  work: Work; index: number; editing?: GalleryEdit; openWork: Props["openWork"];
}) {
  const { setNodeRef, isDragging, setActivatorNodeRef, attributes, listeners, transform, transition } = useSortable({
    id: work.id, disabled: !editing || editing.disabled,
  });
  const style = {
    "--tile-width": work.width,
    transform: CSS.Transform.toString(transform),
    transition,
  } as CSSProperties;
  const [preview, setPreview] = useState<{ src: string; status: "loaded" | "error" }>();
  const upload = work.upload;
  const { image } = work;
  const previewStatus = preview?.src === image.src ? preview.status : "loading";
  const error = upload?.phase === "error" ? upload.message : previewStatus === "error" ? "Превью недоступно" : undefined;

  return (
    <div className="gallery-item" ref={setNodeRef} style={style} data-gallery-id={work.id}
      data-dragging={isDragging ? "" : undefined}>
      <button type="button" className="tile" data-work={index} aria-label={work.label} aria-haspopup="dialog"
        disabled={!!upload || previewStatus === "loading"} title={error}
        onClick={(event) => openWork(work, event.currentTarget)}>
        <Image src={image} alt="" unoptimized draggable={false} loading={editing ? "eager" : undefined}
          style={{ objectPosition: work.crop }}
          data-ready={previewStatus === "loaded" || undefined}
          onLoad={() => setPreview({ src: image.src, status: "loaded" })}
          onError={() => setPreview({ src: image.src, status: "error" })} />
        {error && <svg className="tile-error" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.5" strokeLinecap="round" role="img" aria-label={error}>
          <path d="M12 8v5m0 3h.01M10.3 4.9 3.2 17.2A1.8 1.8 0 0 0 4.8 20h14.4a1.8 1.8 0 0 0 1.6-2.8L13.7 4.9a2 2 0 0 0-3.4 0Z" />
        </svg>}
      </button>
      {editing && <div className="gallery-item-controls">
        <button type="button" className={`${inline.icon} ${inline.grip}`} ref={setActivatorNodeRef}
          {...attributes} {...listeners} aria-label={`Перетащить: ${work.label}`} disabled={editing.disabled} />
        <button type="button" className={`${inline.icon} ${inline.remove}`} aria-label={`Удалить: ${work.label}`}
          onClick={() => editing.remove(work.id)} disabled={editing.disabled} />
      </div>}
      {editing && upload?.phase === "error" && (
        <button type="button" className={`gallery-upload-retry ${inline.icon} ${inline.cancel}`}
          title={upload.message} aria-label={`Повторить загрузку: ${work.label}`} onClick={() => editing.retry(work.id)} />
      )}
    </div>
  );
}

export function WorkLane({ works, number, speed, viewerOpen, editing, openWork, hoverWork, dismissHover }: Props) {
  const railRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [firstWork, setFirstWork] = useState<string>();
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const isEditing = !!editing;
  const start = editing ? 0 : Math.max(0, works.findIndex(({ id }) => id === firstWork));
  const orderedWorks = start ? [...works.slice(start), ...works.slice(0, start)] : works;
  const paused = !!editing || viewerOpen;
  const direction = number % 2 === 0 ? -1 : 1;

  useEffect(() => {
    const rail = railRef.current;
    const track = trackRef.current;
    if (!isEditing || !rail || !track) return;

    function updateEdges() {
      if (!rail) return;
      setCanScrollLeft(rail.scrollLeft > 1);
      setCanScrollRight(rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 1);
    }

    const resize = new ResizeObserver(updateEdges);
    resize.observe(rail);
    resize.observe(track);
    rail.addEventListener("scroll", updateEdges, { passive: true });
    return () => {
      resize.disconnect();
      rail.removeEventListener("scroll", updateEdges);
    };
  }, [isEditing]);

  function scrollRow(side: -1 | 1) {
    const rail = railRef.current;
    if (!rail) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollBy({ left: side * rail.clientWidth * .8, behavior: reduceMotion ? "instant" : "smooth" });
  }

  useEffect(() => {
    const rail = railRef.current;
    const track = trackRef.current;
    if (!rail || !track || paused) return;
    const gallery = rail.closest(".gallery");
    const scene = rail.closest<HTMLElement>(".portfolio");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastFrame = 0;
    let position = rail.scrollLeft * direction;
    let visible = false;
    let loopable = false;
    let gap = 0;
    const strides = new Map<Element, number>();
    let pointerDown = false;
    let resumeAfter = 0;
    let startupTime = 0;
    const startupDuration = 420;

    function animate(now: number) {
      if (!rail || !track) return;
      const elapsed = lastFrame ? Math.min(42, now - lastFrame) : 0;
      lastFrame = now;
      const current = rail.scrollLeft * direction;
      const waiting = gallery?.hasAttribute("data-reveal-pending") === true;
      const revealing = scene?.hasAttribute("data-lunar-revealing") === true;
      if (waiting) {
        position = current;
      } else if (Math.abs(current - position) > 1) {
        position = current;
        if (!revealing) resumeAfter = now + 800;
      }

      if (!waiting && !pointerDown && now > resumeAfter && !rail.matches(":focus-visible, :has(:focus-visible)")) {
        startupTime = Math.min(startupDuration, startupTime + elapsed);
        const startupProgress = startupTime / startupDuration;
        const ramp = startupProgress * startupProgress * (3 - 2 * startupProgress);
        const introSpeed = Number(scene?.style.getPropertyValue("--intro-opacity") || 1);
        position += speed * Math.min(ramp, introSpeed) * elapsed / 1000;
        let next = track.firstElementChild;
        while (next?.nextElementSibling) {
          const stride = strides.get(next);
          if (stride === undefined || position < stride) break;
          position -= stride;
          next = next.nextElementSibling;
        }
        if (next instanceof HTMLElement && next !== track.firstElementChild) {
          // Move only tiles that have left the viewport, and compensate before the browser paints.
          const id = next.dataset.galleryId;
          flushSync(() => setFirstWork(id));
        }
        rail.scrollLeft = position * direction;
      }

      frame = requestAnimationFrame(animate);
    }

    function updatePlayback() {
      cancelAnimationFrame(frame);
      lastFrame = 0;
      if (rail && loopable && visible && !document.hidden && !reducedMotion.matches) {
        position = rail.scrollLeft * direction;
        frame = requestAnimationFrame(animate);
      }
    }

    function measureTrack() {
      if (!rail || !track) return;
      gap = Number.parseFloat(getComputedStyle(track).columnGap);
      const widths = Array.from(track.children, (tile) => {
        const width = Number.parseFloat(getComputedStyle(tile).inlineSize);
        strides.set(tile, width + gap);
        return width;
      });
      loopable = canLoopGalleryRow(widths, gap, rail.clientWidth);
      updatePlayback();
    }

    function pauseAfterInput() { resumeAfter = performance.now() + 850; }
    function beginInput() { pointerDown = true; }
    function endInput() {
      if (!pointerDown) return;
      pointerDown = false;
      pauseAfterInput();
    }

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    });
    const resize = new ResizeObserver(measureTrack);
    visibility.observe(rail);
    resize.observe(rail);
    resize.observe(track);
    reducedMotion.addEventListener("change", updatePlayback);
    document.addEventListener("visibilitychange", updatePlayback);
    rail.addEventListener("pointerdown", beginInput);
    rail.addEventListener("wheel", pauseAfterInput, { passive: true });
    window.addEventListener("pointerup", endInput);
    window.addEventListener("pointercancel", endInput);
    measureTrack();

    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      reducedMotion.removeEventListener("change", updatePlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
      rail.removeEventListener("pointerdown", beginInput);
      rail.removeEventListener("wheel", pauseAfterInput);
      window.removeEventListener("pointerup", endInput);
      window.removeEventListener("pointercancel", endInput);
    };
  }, [direction, paused, speed, works]);

  return (
    <div className="gallery-lane">
      <div className="gallery-row" ref={railRef} role="group" aria-label={`Ряд ${number}`} tabIndex={0}
        dir={!editing && direction === -1 ? "rtl" : "ltr"}
        onPointerMove={(event) => {
          if (editing || event.pointerType !== "mouse" || !(event.target instanceof Element) ||
            event.currentTarget.closest(".gallery[data-reveal-pending], .portfolio[data-lunar-revealing]")) return;
          const tile = event.target.closest<HTMLElement>(".tile");
          const work = tile && orderedWorks[Number(tile.dataset.work)];
          if (tile && work) hoverWork(work, tile);
        }}
        onFocusCapture={(event) => {
          if (event.target.matches(":focus-visible")) dismissHover();
        }}>
        <div className="gallery-track" ref={trackRef}>
          {orderedWorks.map((work, index) => <WorkTile key={work.id} work={work} index={index} editing={editing} openWork={openWork} />)}
        </div>
      </div>
      {editing && (canScrollLeft || canScrollRight) && (
        <div className="gallery-row-navigation">
          <button type="button" className={`${inline.icon} ${inline.next}`} data-side="left" disabled={!canScrollLeft}
            aria-label={`Прокрутить ряд ${number} влево`} onClick={() => scrollRow(-1)} />
          <button type="button" className={`${inline.icon} ${inline.next}`} data-side="right" disabled={!canScrollRight}
            aria-label={`Прокрутить ряд ${number} вправо`} onClick={() => scrollRow(1)} />
        </div>
      )}
    </div>
  );
}
