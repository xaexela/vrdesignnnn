import sharp from "sharp";

export const mimeByFormat = new Map([
  ["jpeg", "image/jpeg"], ["png", "image/png"], ["webp", "image/webp"], ["gif", "image/gif"],
]);

export function makeImagePreview(image: ReturnType<typeof sharp>, width: number, height: number) {
  return image.autoOrient()
    .resize({ width, height, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 76 })
    .toBuffer({ resolveWithObject: true });
}
