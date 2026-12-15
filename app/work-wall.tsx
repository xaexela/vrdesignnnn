"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { workIds, workLabels, type WorkId } from "./gallery-order";
import { canLoopGalleryRow, galleryImageUrl, galleryRowCount, type GalleryDraftImage, type GalleryImage, type UploadedImage } from "./gallery-data";
import { WorkLane, type GalleryEdit, type Work } from "./work-lane";
import { WorkHover, type HoveredWork } from "./work-hover";
import { measureTile } from "./work-motion";
import { WorkViewer, type ViewerSelection } from "./work-viewer";
import streamerAvatar from "../legacy/assets/previews/other-avatarr.webp";
import vrAvatar from "../legacy/assets/previews/other-avatarvr.webp";
import hype from "../legacy/assets/previews/other-hype.webp";
import osuMeetup from "../legacy/assets/previews/other-osumeetup.webp";
import youtubeCover from "../legacy/assets/previews/other-thumbnailyt.webp";
import paidEdit from "../legacy/assets/previews/other-ytpaid.webp";
import xaexelaAlternate from "../legacy/assets/previews/steam-4mb.webp";
import ashley from "../legacy/assets/previews/steam-ashleys.webp";
import ashleyGuide from "../legacy/assets/previews/steam-guide_ashley1.webp";
import stilsus from "../legacy/assets/previews/steam-stilsus.webp";
import xaexela from "../legacy/assets/previews/steam-xaexelaa.webp";
import header2ddch from "../legacy/assets/previews/twitch-header_2ddch.webp";
import virtuxBanner from "../legacy/assets/previews/twitch-header_virtux.webp";
import virtux from "../legacy/assets/previews/twitch-header_virtux2.webp";
import lennypai from "../legacy/assets/previews/twitch-lennypaioffline.webp";
import virtuxOffline from "../legacy/assets/previews/twitch-offlinevirtux.webp";
import panels2ddch from "../legacy/assets/previews/twitch-panels_2ddch.webp";
import streamerAvatarOriginal from "../legacy/other/avatarr.png";
import vrAvatarOriginal from "../legacy/other/avatarvr.jpg";
import hypeOriginal from "../legacy/other/hype.png";
import osuMeetupOriginal from "../legacy/other/osumeetup.jpg";
import youtubeCoverOriginal from "../legacy/other/thumbnailyt.png";
import paidEditOriginal from "../legacy/other/ytpaid.png";
import xaexelaAlternateOriginal from "../legacy/steam/4mb.gif";
import ashleyOriginal from "../legacy/steam/ashleys.jpg";
import ashleyGuideOriginal from "../legacy/steam/guide_ashley1.png";
import stilsusOriginal from "../legacy/steam/stilsus.gif";
import xaexelaOriginal from "../legacy/steam/xaexelaa.gif";
import header2ddchOriginal from "../legacy/twitch/header_2ddch.png";
import virtuxBannerOriginal from "../legacy/twitch/header_virtux.png";
import virtuxOriginal from "../legacy/twitch/header_virtux2.png";
import lennypaiOriginal from "../legacy/twitch/lennypaioffline.jpg";
import virtuxOfflineOriginal from "../legacy/twitch/offlinevirtux.png";
import panels2ddchOriginal from "../legacy/twitch/panels_2ddch.png";

const artwork: Record<WorkId, Omit<Work, "id" | "label">> = {
  lennypai: { image: lennypai, original: lennypaiOriginal, width: 137 },
  "virtux-banner": { image: virtuxBanner, original: virtuxBannerOriginal, width: 123 },
  "vr-avatar": { image: vrAvatar, original: vrAvatarOriginal, width: 86 },
  stilsus: { image: stilsus, original: stilsusOriginal, width: 92, motion: "/motion/steam-stilsus.mp4" },
  "2ddch-header": { image: header2ddch, original: header2ddchOriginal, width: 139 },
  "streamer-avatar": { image: streamerAvatar, original: streamerAvatarOriginal, width: 95 },
  "virtux-offline": { image: virtuxOffline, original: virtuxOfflineOriginal, width: 118 },
  virtux: { image: virtux, original: virtuxOriginal, width: 116 },
  "youtube-cover": { image: youtubeCover, original: youtubeCoverOriginal, width: 104 },
  ashley: { image: ashley, original: ashleyOriginal, width: 148 },
  "xaexela-alt": { image: xaexelaAlternate, original: xaexelaAlternateOriginal, width: 97, crop: "50% 20%", motion: "/motion/steam-4mb.mp4" },
  "2ddch-panels": { image: panels2ddch, original: panels2ddchOriginal, width: 144 },
  xaexela: { image: xaexela, original: xaexelaOriginal, width: 91, crop: "50% 22%", motion: "/motion/steam-xaexelaa.mp4" },
  "osu-meetup": { image: osuMeetup, original: osuMeetupOriginal, width: 126 },
  "ashley-guide": { image: ashleyGuide, original: ashleyGuideOriginal, width: 89 },
  "paid-edit": { image: paidEdit, original: paidEditOriginal, width: 138 },
  hype: { image: hype, original: hypeOriginal, width: 121 },
};

const catalog = Object.fromEntries(workIds.map((id) => [id, { ...artwork[id], id, label: workLabels[id] }])) as Record<WorkId, Work>;

export type GalleryWorkSource = GalleryImage | GalleryDraftImage;

function uploadedWork(entry: UploadedImage, originalUrl = galleryImageUrl(entry.id)): Work {
  const image = {
    src: galleryImageUrl(entry.id, true),
    width: entry.previewWidth ?? entry.width,
    height: entry.previewHeight ?? entry.height,
  };
  const original = { src: originalUrl, width: entry.width, height: entry.height };
  return { id: entry.id, image, original, label: entry.label, width: 122 };
}

export function galleryWork(entry: GalleryWorkSource): Work {
  if ("upload" in entry) {
    if (entry.upload.phase === "ready") return uploadedWork(entry.upload.image, entry.original);
    const work = uploadedWork({ id: entry.id, label: entry.label, width: 320, height: 180 }, entry.original);
    return { ...work, image: work.original, upload: entry.upload };
  }
  return "width" in entry ? uploadedWork(entry) : catalog[entry.id];
}

function splitRows<T>(items: readonly T[], rows: number) {
  const perRow = Math.floor(items.length / rows);
  const extra = items.length % rows;
  return Array.from({ length: rows }, (_, index) => {
    const start = index * perRow + Math.min(index, extra);
    return items.slice(start, start + perRow + (index < extra ? 1 : 0));
  });
}

export function WorkWall({ images, editing, sorting }: { images: GalleryWorkSource[]; editing?: GalleryEdit; sorting?: boolean }) {
  const works = useMemo(() => images.map(galleryWork), [images]);
  const maxRows = galleryRowCount(works.length);
  const [fittedRows, setFittedRows] = useState<number>();
  const rowCount = Math.min(fittedRows ?? maxRows, maxRows);
  const lanes = useMemo(() => rowCount ? splitRows(works, rowCount) : [], [works, rowCount]);
  const galleryRef = useRef<HTMLDivElement>(null);
  const nextSelection = useRef(0);
  const activeHover = useRef<number | undefined>(undefined);
  const pointer = useRef<{ x: number; y: number } | undefined>(undefined);
  const hoverCheck = useRef(0);
  const [selected, setSelected] = useState<ViewerSelection>();
  const [hover, setHover] = useState<{ works: HoveredWork[]; active?: number }>({ works: [] });
  const dismissHover = useCallback(() => setHover((state) => state.works.length ? { works: [] } : state), []);
  const activateHover = useCallback((id: number) => {
    setHover((state) => state.active === id || !state.works.some((work) => work.id === id)
      ? state : { ...state, active: id });
  }, []);
  const leaveHover = useCallback((id: number) => {
    setHover((state) => state.active === id ? { works: state.works } : state);
  }, []);
  const discardHover = useCallback((id: number) => {
    setHover((state) => ({
      works: state.works.filter((work) => work.id !== id),
      active: state.active === id ? undefined : state.active,
    }));
  }, []);

  useLayoutEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery || !maxRows) return;

    function fitRows() {
      const track = gallery?.querySelector(".gallery-track");
      if (!gallery?.clientWidth || !track) return;
      const gap = Number.parseFloat(getComputedStyle(track).columnGap);
      const widths = new Map(Array.from(gallery.querySelectorAll<HTMLElement>(".gallery-item"), (tile) => [
        tile.dataset.galleryId, Number.parseFloat(getComputedStyle(tile).inlineSize),
      ]));
      const orderedWidths = works.map(({ id }) => widths.get(id) ?? 0);
      for (let rows = maxRows; rows > 1; rows--) {
        if (splitRows(orderedWidths, rows).every((row) => canLoopGalleryRow(row, gap, gallery.clientWidth))) {
          setFittedRows(rows);
          return;
        }
      }
      setFittedRows(1);
    }

    fitRows();
    const resize = new ResizeObserver(fitRows);
    resize.observe(gallery);
    return () => resize.disconnect();
  }, [works, maxRows]);

  useLayoutEffect(() => {
    const gallery = galleryRef.current;
    const scene = gallery?.closest<HTMLElement>(".portfolio");
    if (!gallery || !scene) return;

    let frame = 0;

    function reveal() {
      if (!gallery || !scene) return;
      if (scene.hasAttribute("data-gallery-intro")) {
        delete gallery.dataset.revealPending;
        return;
      }
      if (!scene.hasAttribute("data-lunar-ready")) return;
      scene.dataset.galleryIntro = "";
      if (!scene.hasAttribute("data-lunar-revealing")) {
        delete gallery.dataset.revealPending;
        return;
      }

      const tiles = Array.from(gallery.querySelectorAll(".gallery-row")).flatMap((row, index) => {
        const rail = row.getBoundingClientRect();
        if (!rail.width) return [];
        const center = rail.left + rail.width / 2;
        const rowTiles = Array.from(row.querySelectorAll<HTMLElement>(".tile"))
          .map((tile) => ({ tile, bounds: tile.getBoundingClientRect() }))
          .map(({ tile, bounds }) => ({
            tile, distance: Math.min(rail.width / 2, Math.abs(bounds.left + bounds.width / 2 - center)),
          }));
        const nearest = Math.min(...rowTiles.map(({ distance }) => distance));
        return rowTiles.map(({ tile, distance }) => ({
          tile, delay: index * 30 + (distance - nearest) / rail.width * 320,
        }));
      });

      const lastStep = Math.max(0, ...tiles.map(({ delay }) => delay));
      for (const { tile, delay } of tiles) {
        tile.style.setProperty("--tile-reveal-start", String(lastStep ? .45 * delay / lastStep : 0));
      }
      delete gallery.dataset.revealPending;
    }

    function queueReveal() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reveal);
    }

    const ready = new MutationObserver(queueReveal);
    ready.observe(scene, { attributes: true, attributeFilter: ["data-lunar-ready"] });
    queueReveal();

    return () => {
      ready.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const queueHoverCheck = useCallback(() => {
    if (hoverCheck.current || activeHover.current === undefined) return;
    hoverCheck.current = requestAnimationFrame(() => {
      hoverCheck.current = 0;
      const id = activeHover.current;
      if (id === undefined) return;

      const point = pointer.current;
      const target = point && document.elementFromPoint(point.x, point.y)?.closest<HTMLElement>("[data-hover-hit]");
      if (target?.dataset.hoverHit !== String(id)) leaveHover(id);
    });
  }, [leaveHover]);

  useLayoutEffect(() => {
    activeHover.current = hover.active;
    // An overlay can mount after the pointer has already left its tile.
    queueHoverCheck();
  }, [hover.active, queueHoverCheck]);

  useEffect(() => {
    function trackPointer(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      pointer.current = { x: event.clientX, y: event.clientY };
      queueHoverCheck();
    }

    function trackScroll(event: Event) {
      if (event.target instanceof Element && event.target.hasAttribute("data-expanded")) queueHoverCheck();
    }

    function releasePointer() {
      pointer.current = undefined;
      const id = activeHover.current;
      if (id !== undefined) leaveHover(id);
    }

    window.addEventListener("pointermove", trackPointer, { capture: true, passive: true });
    window.addEventListener("scroll", trackScroll, { capture: true, passive: true });
    document.documentElement.addEventListener("pointerleave", releasePointer);
    window.addEventListener("blur", releasePointer);

    return () => {
      cancelAnimationFrame(hoverCheck.current);
      hoverCheck.current = 0;
      window.removeEventListener("pointermove", trackPointer, true);
      window.removeEventListener("scroll", trackScroll, true);
      document.documentElement.removeEventListener("pointerleave", releasePointer);
      window.removeEventListener("blur", releasePointer);
    };
  }, [leaveHover, queueHoverCheck]);

  function openViewer(work: Work, origin?: ViewerSelection["origin"]) {
    dismissHover();
    setSelected({ id: ++nextSelection.current, work, origin });
  }

  function hoverWork(work: Work, tile: HTMLElement) {
    if (selected || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const row = tile.closest(".gallery-row");
    if (!row) return;
    const existing = hover.works.find((entry) => entry.row === row && entry.work === work);
    if (existing) {
      activateHover(existing.id);
      return;
    }

    const origin = measureTile(tile);
    if (!origin) return;
    const entry = { id: ++nextSelection.current, work, tile, row, origin };
    setHover((state) => {
      const match = state.works.find((hovered) => hovered.row === row && hovered.work === work);
      return match ? { ...state, active: match.id } : { works: [...state.works, entry], active: entry.id };
    });
  }

  return (
    <>
      <div className="gallery" role="group" aria-label="Избранные работы" ref={galleryRef} data-reveal-pending=""
        data-sorting={sorting || undefined}>
        {lanes.map((works, index) => (
          <WorkLane
            key={index}
            number={index + 1}
            speed={22 + (index % 3) * 4}
            works={works}
            viewerOpen={selected !== undefined}
            editing={editing}
            openWork={(work, tile) => openViewer(work, measureTile(tile))}
            hoverWork={hoverWork}
            dismissHover={dismissHover}
          />
        ))}
      </div>
      {!editing && hover.works.map((entry) => (
        <WorkHover
          key={entry.id}
          hovered={entry}
          active={entry.id === hover.active}
          open={openViewer}
          activate={activateHover}
          leave={leaveHover}
          discard={discardHover}
        />
      ))}
      <WorkViewer selection={selected} onClose={() => setSelected(undefined)} />
    </>
  );
}
