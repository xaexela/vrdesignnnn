export type Frame = Pick<DOMRect, "left" | "top" | "right" | "bottom">;
type ImagePose = { clipPath: string; transform: string; filter: string; opacity: string | number };

export type ImageOrigin = {
  image: HTMLImageElement;
  pose: ImagePose;
  rest: ImagePose;
  clip: Frame;
  box: DOMRect;
  border: string;
  background: string;
  radius: string;
};

const originalColor = "saturate(1) brightness(1)";

export function viewportBox() {
  return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
}

function mask(box: Frame, viewport: DOMRect, corners: string) {
  return `inset(${box.top - viewport.top}px ${viewport.right - box.right}px ${viewport.bottom - box.bottom}px ${box.left - viewport.left}px round ${corners})`;
}

function imageTransform(image: HTMLImageElement, box: DOMRect, viewport: DOMRect, cover: boolean, x = .5, y = .5) {
  const width = Number(image.getAttribute("width")) || image.naturalWidth;
  const height = Number(image.getAttribute("height")) || image.naturalHeight;
  const scale = cover ? Math.max(box.width / width, box.height / height) : Math.min(box.width / width, box.height / height);
  const left = box.left - viewport.left + (box.width - width * scale) * x;
  const top = box.top - viewport.top + (box.height - height * scale) * y;
  return `translate(${left}px, ${top}px) scale(${scale})`;
}

export function containImage(image: HTMLImageElement, box: DOMRect, viewport: DOMRect, radius: string): ImagePose {
  return {
    clipPath: mask(box, viewport, radius),
    transform: imageTransform(image, box, viewport, false),
    filter: originalColor,
    opacity: 1,
  };
}

export function shiftImagePose(pose: ImagePose, x: number): ImagePose {
  const parts = pose.clipPath.match(/^inset\(([^)]+) round ([^)]+)\)$/);
  if (!x || !parts) return pose;

  const [, insets, corners] = parts;
  const [top, right = top, bottom = top, left = right] = insets.split(" ").map(parseFloat);
  const transform = new DOMMatrix(pose.transform);
  transform.e += x;
  return {
    ...pose,
    clipPath: `inset(${top}px ${right - x}px ${bottom}px ${left + x}px round ${corners})`,
    transform: transform.toString(),
  };
}

export function measureTile(tile: HTMLElement): ImageOrigin | undefined {
  const image = tile.querySelector("img");
  const row = tile.closest(".gallery-row");
  if (!image?.naturalWidth || !row) return;

  const viewport = viewportBox();
  const box = tile.getBoundingClientRect();
  const media = image.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  const clip = {
    left: Math.max(viewport.left, media.left, rowBox.left),
    top: Math.max(viewport.top, media.top, rowBox.top),
    right: Math.min(viewport.right, media.right, rowBox.right),
    bottom: Math.min(viewport.bottom, media.bottom, rowBox.bottom),
  };
  if (clip.right - clip.left < 2 || clip.bottom - clip.top < 2) return;

  const imageStyle = getComputedStyle(image);
  const tileStyle = getComputedStyle(tile);
  const radius = Math.max(0, parseFloat(tileStyle.borderTopLeftRadius) - parseFloat(tileStyle.borderTopWidth));
  const corner = (xClipped: boolean, yClipped: boolean) => xClipped || yClipped ? "0px" : `${radius}px`;
  const leftClipped = clip.left > media.left;
  const rightClipped = clip.right < media.right;
  const topClipped = clip.top > media.top;
  const bottomClipped = clip.bottom < media.bottom;
  const corners = [
    corner(leftClipped, topClipped), corner(rightClipped, topClipped),
    corner(rightClipped, bottomClipped), corner(leftClipped, bottomClipped),
  ].join(" ");
  const [offsetX = .5, offsetY = .5] = imageStyle.objectPosition.split(" ")
    .map((position) => parseFloat(position) / 100);
  const rest = {
    clipPath: mask(media, viewport, `${radius}px`),
    transform: imageTransform(image, media, viewport, true, offsetX, offsetY),
    filter: imageStyle.filter,
    opacity: imageStyle.opacity,
  };

  return {
    image,
    rest,
    box,
    clip,
    border: tileStyle.border,
    background: tileStyle.backgroundColor,
    radius: tileStyle.borderRadius,
    pose: {
      ...rest,
      clipPath: mask(clip, viewport, corners),
      opacity: String(Number(imageStyle.opacity) * Number(tileStyle.opacity)),
    },
  };
}

export function moveImage(frame: HTMLElement, source: HTMLImageElement, from: ImagePose, to: ImagePose, duration: number) {
  const surface = document.createElement("div");
  surface.className = "image-flight-media";
  const image = source.cloneNode() as HTMLImageElement;
  image.removeAttribute("class");
  image.removeAttribute("style");
  image.alt = "";
  image.draggable = false;
  surface.style.width = `${Number(image.getAttribute("width")) || image.naturalWidth}px`;
  surface.style.height = `${Number(image.getAttribute("height")) || image.naturalHeight}px`;
  surface.append(image);
  frame.replaceChildren(surface);
  let reveal: Animation | undefined;
  let move: Animation | undefined;

  function transition(start: ImagePose, end: ImagePose, duration: number) {
    reveal?.cancel();
    move?.cancel();
    frame.style.clipPath = end.clipPath;
    surface.style.transform = end.transform;
    surface.style.filter = end.filter;
    surface.style.opacity = String(end.opacity);
    if (!duration || typeof surface.animate !== "function") return Promise.resolve();

    const timing = { duration, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" } as const;
    reveal = frame.animate([{ clipPath: start.clipPath }, { clipPath: end.clipPath }], timing);
    move = surface.animate(
      [start, end].map(({ transform, filter, opacity }) => ({ transform, filter, opacity })),
      timing,
    );
    return move.finished;
  }

  return {
    image,
    surface,
    transition,
    finished: transition(from, to, duration),
    stop: () => {
      reveal?.cancel();
      move?.cancel();
      if (frame.firstChild === surface) {
        surface.remove();
        frame.style.removeProperty("clip-path");
      }
    },
    read: (): ImagePose => {
      const { transform, filter, opacity } = getComputedStyle(surface);
      return { clipPath: getComputedStyle(frame).clipPath, transform, filter, opacity };
    },
  };
}

export type MovingImage = ReturnType<typeof moveImage>;
