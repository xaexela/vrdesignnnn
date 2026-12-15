import { connection } from "next/server";
import { Suspense } from "react";
import { getGallery } from "@/server/gallery";
import { defaultGallery, galleryRowCount } from "./gallery-data";
import { GalleryEditor } from "./gallery-editor";

async function ManagedGallery() {
  await connection();

  let gallery;
  try { gallery = getGallery(); }
  catch (error) { console.error("Could not load gallery", error); }
  return <GalleryEditor initial={gallery?.state ?? defaultGallery} />;
}

export function Gallery() {
  const rows = galleryRowCount(defaultGallery.images.length);
  const placeholder = <div className="gallery" aria-hidden="true">
    {Array.from({ length: rows }, (_, index) => <div className="gallery-placeholder" key={index} />)}
  </div>;
  return <Suspense fallback={placeholder}><ManagedGallery /></Suspense>;
}
