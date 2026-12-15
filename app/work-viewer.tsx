"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Work } from "./work-lane";
import { containImage, moveImage, type ImageOrigin, type MovingImage } from "./work-motion";

export type ViewerSelection = {
  id: number;
  work: Work;
  origin?: Pick<ImageOrigin, "image" | "pose"> & { preview?: string };
};

function ViewerMedia({ work, stage, preview }: { work: Work; stage: RefObject<HTMLDivElement | null>; preview?: string }) {
  const [original, setOriginal] = useState<"loading" | "ready" | "error">("loading");
  const style = {
    "--ratio": work.original.width / work.original.height,
  } as CSSProperties;

  async function showOriginal(image: HTMLImageElement) {
    try {
      await image.decode();
    } catch {
      if (!image.complete || !image.naturalWidth) return;
    }

    if (image.isConnected) setOriginal("ready");
  }

  return (
    <div className="viewer-media" ref={stage} style={style} data-original={original} aria-busy={original === "loading" || undefined}>
      <Image className="viewer-preview" src={preview ?? work.image} width={work.image.width} height={work.image.height}
        alt={work.label} unoptimized loading="eager" />
      <Image className="viewer-original" src={work.original} alt="" aria-hidden="true" unoptimized loading="eager"
        onLoad={(event) => void showOriginal(event.currentTarget)} onError={() => setOriginal("error")} />
    </div>
  );
}

export function WorkViewer({ selection, onClose }: { selection?: ViewerSelection; onClose: () => void }) {
  const viewer = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const flightSurface = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const flight = useRef<MovingImage | undefined>(undefined);
  const animations = useRef<Animation[]>([]);

  function dismiss() {
    const dialog = viewer.current;
    const scene = stage.current;
    const scrim = shade.current;
    const control = closeButton.current;
    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;
    if (!scene || !scrim || !control || typeof scene.animate !== "function"
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.close();
      return;
    }

    dialog.dataset.closing = "";
    const current = flight.current;
    let visible: HTMLElement = scene;
    if (current && frame.current && flightSurface.current) {
      const pose = current.read();
      current.stop();
      flight.current = moveImage(frame.current, current.image, pose, pose, 0);
      visible = flightSurface.current;
    }

    const shadeOpacity = getComputedStyle(scrim).opacity;
    animations.current.forEach((animation) => animation.cancel());
    const timing = { duration: 230, easing: "ease-out", fill: "both" } as const;
    const fade = visible.animate([
      { offset: 0, opacity: 1, filter: "blur(0px)", easing: "ease-out" },
      { offset: .25, opacity: 1, easing: "ease-out" },
      { offset: 1, opacity: 0, filter: "blur(14px)" },
    ], { ...timing, easing: "linear" });
    animations.current = [
      fade,
      control.animate([{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(4px)" }], timing),
      scrim.animate([{ opacity: shadeOpacity }, { opacity: 0 }], timing),
    ];
    fade.finished.then(() => dialog.close(), () => {});
  }

  useLayoutEffect(() => {
    const dialog = viewer.current;
    const scrim = shade.current;
    const scene = stage.current;
    const picture = frame.current;
    if (!selection || !dialog || !scrim || !scene || !picture) return;

    const modal = dialog;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!modal.open) modal.showModal();
    closeButton.current?.focus();
    if (typeof scrim.animate !== "function") return;

    function settle() {
      if (modal.hasAttribute("data-closing")) return;
      flight.current?.stop();
      flight.current = undefined;
      delete modal.dataset.opening;
    }

    if (!reduced.matches) {
      animations.current = [
        scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" }),
      ];
      const origin = selection.origin;
      if (origin) {
        const destination = containImage(
          origin.image,
          scene.getBoundingClientRect(),
          modal.getBoundingClientRect(),
          getComputedStyle(scene).borderRadius,
        );
        modal.dataset.opening = "";
        const active = moveImage(picture, origin.image, origin.pose, destination, 460);
        flight.current = active;
        active.finished.then(() => {
          if (flight.current === active) settle();
        }, () => {});
      }
    }

    function changeMotion(event: MediaQueryListEvent) {
      if (!event.matches) return;
      if (modal.hasAttribute("data-closing")) modal.close();
      else settle();
      animations.current.forEach((animation) => animation.cancel());
    }

    window.addEventListener("resize", settle);
    window.visualViewport?.addEventListener("resize", settle);
    reduced.addEventListener("change", changeMotion);

    return () => {
      window.removeEventListener("resize", settle);
      window.visualViewport?.removeEventListener("resize", settle);
      reduced.removeEventListener("change", changeMotion);
      flight.current?.stop();
      flight.current = undefined;
      animations.current.forEach((animation) => animation.cancel());
      animations.current = [];
      delete modal.dataset.opening;
      delete modal.dataset.closing;
    };
  }, [selection]);

  return (
    <dialog
      className="viewer"
      ref={viewer}
      aria-label={selection?.work.label ?? "Просмотр работы"}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClose={() => {
        if (!viewer.current?.open) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget
          || (event.target instanceof Element && event.target.closest(".viewer-media"))) dismiss();
      }}
    >
      <div className="viewer-shade" ref={shade} aria-hidden="true" />
      {selection && (
        <ViewerMedia key={selection.id} work={selection.work} stage={stage} preview={selection.origin?.preview} />
      )}
      <div className="viewer-flight" ref={flightSurface} aria-hidden="true">
        <div className="image-flight" ref={frame} />
      </div>
      <button
        className="viewer-control viewer-close"
        type="button"
        ref={closeButton}
        aria-label="Закрыть просмотр"
        onClick={dismiss}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </dialog>
  );
}
