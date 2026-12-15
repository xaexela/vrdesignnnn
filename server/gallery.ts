import sharp from "sharp";
import { defaultGallery, maxGalleryImages, type GalleryImage, type GalleryState, type UploadedImage } from "@/app/gallery-data";
import { readGalleryLane, workLabels, type WorkId } from "@/app/gallery-order";
import { getDatabase } from "./database";
import { makeImagePreview, mimeByFormat } from "./image-preview";

type Database = ReturnType<typeof getDatabase>;
type Publication = { revision: string; imageOrder: string };
type ImageBytes = { mime: string; image: Uint8Array<ArrayBuffer> };
type NewImage = UploadedImage & {
  mime: string;
  image: Buffer;
  preview: Buffer;
  previewWidth: number;
  previewHeight: number;
};
const uploadedId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const uploadLifetime = 24 * 60 * 60 * 1000;
const previewMime = "image/webp";
const legacyPreviews = new Map<string, Promise<ImageBytes | null>>();

function readLegacyOrder(db: Database) {
  const hasTable = db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?");
  if (!hasTable.get("gallery_content") || !hasTable.get("gallery_content_lane1")) return;

  const rows = db.query(`
    SELECT work FROM gallery_content_lane1
    WHERE _parent_id = (SELECT id FROM gallery_content ORDER BY id LIMIT 1)
    ORDER BY _order, id
  `).all();
  return readGalleryLane(rows);
}

function readGallery(db: Database): GalleryState {
  const publication = db.query<Publication, []>(
    "SELECT revision, image_order AS imageOrder FROM gallery_publication WHERE id = 1",
  ).get();
  if (!publication) {
    const images = readLegacyOrder(db)?.map((id) => ({ id, label: workLabels[id] })) ?? defaultGallery.images;
    return { revision: null, images };
  }

  const uploaded = new Map(db.query<UploadedImage, []>(`
    SELECT original.id, original.label, original.width, original.height,
      preview.width AS previewWidth, preview.height AS previewHeight
    FROM gallery_images AS original LEFT JOIN gallery_image_previews AS preview USING (id)
  `).all().map((entry) => [entry.id, entry]));
  const ids = JSON.parse(publication.imageOrder) as string[];
  const images = ids.flatMap<GalleryImage>((id) => {
    if (Object.hasOwn(workLabels, id)) return [{ id: id as WorkId, label: workLabels[id as WorkId] }];
    const image = uploaded.get(id);
    return image ? [image] : [];
  });

  return { revision: publication.revision, images };
}

export function getGallery() {
  const db = getDatabase();
  return { state: db.transaction(() => readGallery(db))() };
}

export function getGalleryImage(id: string) {
  if (!uploadedId.test(id)) return null;
  return getDatabase().query<ImageBytes, [string]>("SELECT mime, image FROM gallery_images WHERE id = ?").get(id);
}

function makePreview(image: ReturnType<typeof sharp>) {
  return makeImagePreview(image, 960, 720);
}

export async function getGalleryPreview(id: string) {
  if (!uploadedId.test(id)) return null;
  const db = getDatabase();
  const cached = db.query<{ image: ImageBytes["image"] }, [string]>(
    "SELECT image FROM gallery_image_previews WHERE id = ?",
  ).get(id);
  if (cached) return { mime: previewMime, image: cached.image };
  const existing = legacyPreviews.get(id);
  if (existing) return existing;

  const original = getGalleryImage(id);
  if (!original) return null;
  const pending = makePreview(sharp(original.image))
    .then(({ data, info }) => {
      const saved = db.query(`
        INSERT OR IGNORE INTO gallery_image_previews (id, width, height, image)
        SELECT id, ?, ?, ? FROM gallery_images WHERE id = ?
      `).run(info.width, info.height, data, id);
      if (saved.changes) return { mime: previewMime, image: data };
      const stored = db.query<{ image: ImageBytes["image"] }, [string]>(
        "SELECT image FROM gallery_image_previews WHERE id = ?",
      ).get(id);
      return stored && { mime: previewMime, image: stored.image };
    }, () => null)
    .finally(() => legacyPreviews.delete(id));

  legacyPreviews.set(id, pending);
  return pending;
}

function readUpload(db: Database, id: string, owner: string) {
  return db.query<UploadedImage, [string, string, number]>(`
    SELECT id, label, width, height, preview_width AS previewWidth, preview_height AS previewHeight
    FROM gallery_uploads WHERE id = ? AND owner = ? AND created_at >= ?
  `).get(id, owner, Date.now() - uploadLifetime);
}

export function getStagedGalleryPreview(id: string, owner: string) {
  if (!uploadedId.test(id)) return null;
  const preview = getDatabase().query<{ image: ImageBytes["image"] }, [string, string, number]>(`
    SELECT preview AS image FROM gallery_uploads WHERE id = ? AND owner = ? AND created_at >= ?
  `).get(id, owner, Date.now() - uploadLifetime);
  return preview && { mime: previewMime, image: preview.image };
}

async function prepareImage(id: string, name: string, image: Buffer): Promise<NewImage | undefined> {
  if (!uploadedId.test(id) || !image.length) return;
  try {
    const pipeline = sharp(image);
    const metadata = await pipeline.metadata();
    const mime = mimeByFormat.get(metadata.format);
    const { width, height } = metadata.autoOrient ?? metadata;
    if (!mime || !width || !height) return;
    const { data: preview, info } = await makePreview(pipeline);
    const label = name.replace(/\.[^.]+$/, "").trim().slice(0, 100) || "Загруженное изображение";
    return { id, label, width, height, mime, image, preview, previewWidth: info.width, previewHeight: info.height };
  } catch {
    return undefined;
  }
}

export async function stageGalleryUpload(id: string, name: string, body: ArrayBuffer, owner: string, signal: AbortSignal) {
  if (!uploadedId.test(id)) return { status: 400 } as const;
  const upload = await prepareImage(id, name, Buffer.from(body));
  if (signal.aborted) return { status: 400 } as const;
  if (!upload) return { status: 415 } as const;

  const db = getDatabase();
  return db.transaction(() => {
    const now = Date.now();
    db.query("DELETE FROM gallery_uploads WHERE created_at < ?").run(now - uploadLifetime);
    if (db.query("SELECT 1 FROM gallery_images WHERE id = ?").get(id)) return { status: 409 } as const;
    const saved = db.query(`
      INSERT INTO gallery_uploads (id, owner, created_at, label, width, height, mime, image, preview_width, preview_height, preview)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET created_at = excluded.created_at, label = excluded.label,
        width = excluded.width, height = excluded.height, mime = excluded.mime, image = excluded.image,
        preview_width = excluded.preview_width, preview_height = excluded.preview_height, preview = excluded.preview
      WHERE gallery_uploads.owner = excluded.owner
    `).run(id, owner, now, upload.label, upload.width, upload.height, upload.mime, upload.image,
      upload.previewWidth, upload.previewHeight, upload.preview);
    if (!saved.changes) return { status: 409 } as const;
    const { label, width, height, previewWidth, previewHeight } = upload;
    return { status: 201, image: { id, label, width, height, previewWidth, previewHeight } } as const;
  }).immediate();
}

export function discardGalleryUpload(id: string, owner: string) {
  if (uploadedId.test(id)) getDatabase().query("DELETE FROM gallery_uploads WHERE id = ? AND owner = ?").run(id, owner);
}

export async function saveGallery(form: FormData, owner: string) {
  const revision = form.get("revision");
  const content = form.get("order");
  if (typeof revision !== "string" || typeof content !== "string") return { status: 400 } as const;
  let order: unknown;
  try {
    order = JSON.parse(content);
  } catch {
    return { status: 400 } as const;
  }
  if (!Array.isArray(order) || order.length > maxGalleryImages || !order.every((id) => typeof id === "string")
    || new Set(order).size !== order.length) return { status: 400 } as const;
  const ids = new Set<string>(order);
  const uploads = new Map<string, NewImage>();

  // A page loaded before per-file uploads were introduced can still submit files with its draft.
  for (const [field, file] of form) {
    if (field === "revision" || field === "order") continue;
    if (!(file instanceof File) || !ids.has(field) || uploads.has(field) || Object.hasOwn(workLabels, field)) {
      return { status: 400 } as const;
    }
    const image = await prepareImage(field, file.name, Buffer.from(await file.arrayBuffer()));
    if (!image) return { status: 415 } as const;
    uploads.set(field, image);
  }

  const db = getDatabase();
  return db.transaction(() => {
    const state = readGallery(db);
    if ((state.revision ?? "") !== revision) return { status: 409 } as const;
    const existing = new Set(state.images.map(({ id }) => id));
    if ([...uploads.keys()].some((id) => existing.has(id))) return { status: 400 } as const;

    const additions = order.filter((id) => !existing.has(id) && !uploads.has(id));
    if (additions.some((id) => !readUpload(db, id, owner))) return { status: 422 } as const;
    const publishImage = db.query(`
      INSERT INTO gallery_images (id, label, width, height, mime, image)
      SELECT id, label, width, height, mime, image FROM gallery_uploads WHERE id = ? AND owner = ?
    `);
    const publishPreview = db.query(`
      INSERT INTO gallery_image_previews (id, width, height, image)
      SELECT id, preview_width, preview_height, preview FROM gallery_uploads WHERE id = ? AND owner = ?
    `);
    const removeUpload = db.query("DELETE FROM gallery_uploads WHERE id = ? AND owner = ?");
    for (const id of additions) {
      publishImage.run(id, owner);
      publishPreview.run(id, owner);
      removeUpload.run(id, owner);
    }

    const insert = db.query("INSERT INTO gallery_images (id, label, width, height, mime, image) VALUES (?, ?, ?, ?, ?, ?)");
    const insertPreview = db.query("INSERT INTO gallery_image_previews (id, width, height, image) VALUES (?, ?, ?, ?)");
    for (const upload of uploads.values()) {
      insert.run(upload.id, upload.label, upload.width, upload.height, upload.mime, upload.image);
      insertPreview.run(upload.id, upload.previewWidth, upload.previewHeight, upload.preview);
    }

    const remove = db.query("DELETE FROM gallery_images WHERE id = ?");
    for (const image of state.images) {
      if ("width" in image && !ids.has(image.id)) remove.run(image.id);
    }
    const nextRevision = crypto.randomUUID();
    db.query(`
      INSERT INTO gallery_publication (id, revision, image_order) VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET revision = excluded.revision, image_order = excluded.image_order
    `).run(nextRevision, JSON.stringify(order));
    return { status: 200, state: readGallery(db) } as const;
  }).immediate();
}
