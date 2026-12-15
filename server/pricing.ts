import sharp from "sharp";
import {
  defaultPricingSheet, maxDescriptionLength, maxPriceLength, maxServiceLength, type Price, type PricingCard, type PricingSheet,
} from "@/app/pricing-data";
import { getDatabase } from "./database";
import { makeImagePreview, mimeByFormat } from "./image-preview";

type Database = ReturnType<typeof getDatabase>;
type CardRow = Omit<PricingCard, "prices">;
type GlobalRow = { id: number; revision: string | null };
const kinds = new Set(["twitch", "steam", "obs", "panels", "social", "other"]);
const newId = /^[a-f0-9-]{36}$/i;

function readPriceSheet(db: Database): { global: GlobalRow | null; sheet: PricingSheet } {
  const global = db.query<GlobalRow, []>("SELECT id, updated_at AS revision FROM pricing_content ORDER BY id LIMIT 1").get();
  if (!global) return { global, sheet: defaultPricingSheet };

  const cards = db.query<CardRow, [number]>(`
    SELECT id, kind, title, description FROM pricing_content_cards WHERE _parent_id = ? ORDER BY _order, id
  `).all(global.id);
  const prices = db.query<Price & { position: number | null }, [string]>(`
    SELECT id, name, detail, amount, usd, image_id AS imageId, position
    FROM pricing_content_cards_prices LEFT JOIN pricing_rate_display ON price_id = id
    WHERE _parent_id = ? ORDER BY _order, id
  `);
  if (!cards.length && !global.revision) return { global, sheet: defaultPricingSheet };
  const order: { id: string; position: number }[] = [];
  const services = cards.map((card) => ({
    ...card,
    prices: prices.all(card.id).map(({ position, ...price }) => {
      order.push({ id: price.id, position: position ?? Infinity });
      return price;
    }),
  }));
  order.sort((a, b) => a.position - b.position);
  return { global, sheet: { revision: global.revision, cards: services, rateOrder: order.map(({ id }) => id) } };
}

export function getPriceSheet(): PricingSheet {
  const db = getDatabase();
  return db.transaction(() => readPriceSheet(db).sheet)();
}

export function getPricingImage(id: string) {
  if (!newId.test(id)) return null;
  return getDatabase().query<{ image: Uint8Array<ArrayBuffer> }, [string]>(
    "SELECT image FROM pricing_rate_display WHERE image_id = ?",
  ).get(id);
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function optionalText(value: unknown, limit: number) {
  if (value === undefined || value === null) return null;
  return typeof value === "string" && value.length <= limit ? value.trim() || null : undefined;
}

function parseEdits(value: unknown, current: PricingCard[]): PricingCard[] | undefined {
  if (!Array.isArray(value) || value.length > 100) return;
  const cardIds = new Set(current.map((card) => card.id));
  const oldPrices = new Map(current.flatMap((card) => card.prices.map((price) => [price.id, price] as const)));
  const seenCards = new Set<string>();
  const seenPrices = new Set<string>();
  const edits: PricingCard[] = [];

  for (const entry of value) {
    const data = record(entry);
    if (!data || typeof data.id !== "string" || seenCards.has(data.id) ||
      (!cardIds.has(data.id) && !newId.test(data.id))) return;
    if (typeof data.kind !== "string" || !kinds.has(data.kind) || !Array.isArray(data.prices) ||
      data.prices.length > 100) return;
    const title = optionalText(data.title, maxServiceLength);
    const description = optionalText(data.description, maxDescriptionLength);
    if (!title || description === undefined) return;
    seenCards.add(data.id);

    const prices: Price[] = [];
    for (const item of data.prices) {
      const price = record(item);
      if (!price || typeof price.id !== "string" || seenPrices.has(price.id) ||
        (!oldPrices.has(price.id) && !newId.test(price.id))) return;
      const name = optionalText(price.name, maxServiceLength);
      const amount = optionalText(price.amount, maxPriceLength);
      const detail = optionalText(price.detail, maxDescriptionLength);
      const usd = optionalText(price.usd, maxPriceLength);
      const currentImage = oldPrices.get(price.id)?.imageId ?? null;
      if (!name || !amount || detail === undefined || usd === undefined ||
        (price.imageId != null && price.imageId !== currentImage)) return;
      seenPrices.add(price.id);
      prices.push({ id: price.id, name, amount, usd, detail, imageId: price.imageId === null ? null : currentImage });
    }

    edits.push({ id: data.id, kind: data.kind as PricingCard["kind"], title, description, prices });
  }

  return edits;
}

function writeCards(db: Database, id: number, cards: PricingCard[]) {
  const insertCard = db.query(`
    INSERT INTO pricing_content_cards (id, _parent_id, _order, kind, title, description) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET _order = excluded._order, kind = excluded.kind,
      title = excluded.title, description = excluded.description
  `);
  const insertPrice = db.query(`
    INSERT INTO pricing_content_cards_prices (id, _parent_id, _order, name, detail, amount, usd)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET _parent_id = excluded._parent_id, _order = excluded._order,
      name = excluded.name, detail = excluded.detail, amount = excluded.amount, usd = excluded.usd
  `);

  cards.forEach((card, index) => {
    insertCard.run(card.id, id, index + 1, card.kind, card.title, card.description ?? null);
    card.prices.forEach((price, priceIndex) => {
      insertPrice.run(price.id, card.id, priceIndex + 1, price.name, price.detail ?? null, price.amount, price.usd ?? null);
    });
  });
}

function readOrder(value: unknown, prices: Price[], oldOrder: string[]) {
  const ids = new Set(prices.map(({ id }) => id));
  if (value === undefined) {
    return [...new Set([...oldOrder.filter((id) => ids.has(id)), ...ids])];
  }
  if (Array.isArray(value) && value.length === ids.size && new Set(value).size === ids.size &&
    value.every((id): id is string => typeof id === "string" && ids.has(id))) return value;
}

async function preparePricingImages(files: Map<string, File>) {
  const images = new Map<string, Buffer>();
  for (const [id, file] of files) {
    try {
      const pipeline = sharp(Buffer.from(await file.arrayBuffer()));
      const { format } = await pipeline.metadata();
      if (!mimeByFormat.has(format)) return;
      const preview = await makeImagePreview(pipeline, 864, 576);
      images.set(id, preview.data);
    } catch {
      return;
    }
  }
  return images;
}

export async function savePriceSheet(input: unknown, files = new Map<string, File>()) {
  const data = record(input);
  if (!data || (data.revision !== null && typeof data.revision !== "string")) return { status: 400 } as const;
  const db = getDatabase();
  const sheet = getPriceSheet();
  if (sheet.revision !== data.revision) return { status: 409 } as const;
  const edits = parseEdits(data.cards, sheet.cards);
  if (!edits) return { status: 400 } as const;
  const prices = edits.flatMap(({ prices }) => prices);
  const order = readOrder(data.rateOrder, prices, sheet.rateOrder);
  const priceIds = new Set(prices.map(({ id }) => id));
  if (!order || [...files.keys()].some((id) => !priceIds.has(id))) return { status: 400 } as const;
  const images = await preparePricingImages(files);
  if (!images) return { status: 415 } as const;

  return db.transaction(() => {
    const { global, sheet: current } = readPriceSheet(db);
    if (current.revision !== data.revision) return { status: 409 } as const;

    const previous = Date.parse(sheet.revision ?? "");
    const revision = new Date(Number.isFinite(previous) ? Math.max(Date.now(), previous + 1) : Date.now()).toISOString();
    const id = global?.id ?? Number(db.query("INSERT INTO pricing_content (created_at) VALUES (?)").run(revision).lastInsertRowid);
    writeCards(db, id, edits);
    const cardIds = new Set(edits.map(({ id }) => id));
    const deleteCard = db.query("DELETE FROM pricing_content_cards WHERE id = ? AND _parent_id = ?");
    const deletePrice = db.query("DELETE FROM pricing_content_cards_prices WHERE id = ? AND _parent_id = ?");
    for (const card of current.cards) {
      if (!cardIds.has(card.id)) deleteCard.run(card.id, id);
      else for (const price of card.prices) {
        if (!priceIds.has(price.id)) deletePrice.run(price.id, card.id);
      }
    }
    const savePosition = db.query(`
      INSERT INTO pricing_rate_display (price_id, position) VALUES (?, ?)
      ON CONFLICT(price_id) DO UPDATE SET position = excluded.position
    `);
    order.forEach((id, position) => savePosition.run(id, position));
    const changeImage = db.query("UPDATE pricing_rate_display SET image_id = ?, image = ? WHERE price_id = ?");
    for (const price of prices) {
      const image = images.get(price.id);
      if (image) changeImage.run(crypto.randomUUID(), image, price.id);
      else if (price.imageId === null) changeImage.run(null, null, price.id);
    }
    db.query("UPDATE pricing_content SET updated_at = ? WHERE id = ?").run(revision, id);

    return { status: 200, sheet: readPriceSheet(db).sheet } as const;
  }).immediate();
}
