import { galleryLanes, workLabels, type WorkId } from "./gallery-order";

export type UploadedImage = {
  id: string;
  label: string;
  width: number;
  height: number;
  previewWidth?: number | null;
  previewHeight?: number | null;
};
export type GalleryUploadState =
  | { phase: "queued" }
  | { phase: "uploading" }
  | { phase: "processing" }
  | { phase: "error"; message: string }
  | { phase: "ready"; image: UploadedImage };

export type GalleryDraftImage = {
  id: string;
  label: string;
  file: File;
  original: string;
  upload: GalleryUploadState;
};
export type GalleryImage = { id: WorkId; label: string } | UploadedImage;
export type GalleryState = { revision: string | null; images: GalleryImage[] };

export const defaultGallery: GalleryState = {
  revision: null,
  images: galleryLanes[0].works.map((id) => ({ id, label: workLabels[id] })),
};

export const acceptedImageTypes = "image/jpeg,image/png,image/webp,image/gif";
export const maxGalleryImages = 100;

export function galleryRowCount(imageCount: number) {
  return Math.min(5, Math.ceil(imageCount / 6));
}

export function canLoopGalleryRow(widths: readonly number[], gap: number, viewportWidth: number) {
  if (widths.length < 2) return false;
  const trackWidth = widths.reduce((total, width) => total + width, gap * (widths.length - 1));
  // The widest tile and its gap must be able to leave before the row exposes its end.
  return trackWidth >= viewportWidth + Math.max(...widths) + gap + 2;
}

export function galleryImageUrl(id: string, preview = false) {
  return `/api/gallery/images/${id}${preview ? "?preview=1" : ""}`;
}
