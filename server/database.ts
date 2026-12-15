import { Database } from "bun:sqlite";
import { fileURLToPath } from "node:url";

let database: Database | undefined;

export function getDatabase() {
  if (database) return database;

  const url = process.env.DATABASE_URL?.trim() || "file:./.payload.sqlite";
  if (/^[a-z][a-z\d+.-]+:\/\//i.test(url) && !url.startsWith("file://")) {
    throw new Error("DATABASE_URL must point to a local SQLite file");
  }
  const filename = url.startsWith("file://") ? fileURLToPath(url) : url.replace(/^file:/, "");
  const db = new Database(filename);

  try {
    db.exec("PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
    db.transaction(() => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS pricing_content (
          id INTEGER PRIMARY KEY,
          updated_at TEXT,
          created_at TEXT
        );
        CREATE TABLE IF NOT EXISTS pricing_content_cards (
          id TEXT PRIMARY KEY NOT NULL,
          _parent_id INTEGER NOT NULL REFERENCES pricing_content(id) ON DELETE CASCADE,
          _order INTEGER NOT NULL,
          kind TEXT NOT NULL,
          title TEXT NOT NULL,
          description TEXT
        );
        CREATE TABLE IF NOT EXISTS pricing_content_cards_prices (
          id TEXT PRIMARY KEY NOT NULL,
          _parent_id TEXT NOT NULL REFERENCES pricing_content_cards(id) ON DELETE CASCADE,
          _order INTEGER NOT NULL,
          name TEXT NOT NULL,
          detail TEXT,
          amount TEXT NOT NULL,
          usd TEXT
        );
        CREATE TABLE IF NOT EXISTS pricing_rate_display (
          price_id TEXT PRIMARY KEY NOT NULL REFERENCES pricing_content_cards_prices(id) ON DELETE CASCADE,
          position INTEGER NOT NULL,
          image_id TEXT UNIQUE,
          image BLOB
        );
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY,
          discord_id TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
        );
        CREATE TABLE IF NOT EXISTS admin_sessions (
          id INTEGER PRIMARY KEY,
          discord_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
        );
        CREATE TABLE IF NOT EXISTS gallery_publication (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          revision TEXT NOT NULL,
          image_order TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS gallery_images (
          id TEXT PRIMARY KEY NOT NULL,
          label TEXT NOT NULL,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          mime TEXT NOT NULL,
          image BLOB NOT NULL
        );
        CREATE TABLE IF NOT EXISTS gallery_image_previews (
          id TEXT PRIMARY KEY NOT NULL REFERENCES gallery_images(id) ON DELETE CASCADE,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          image BLOB NOT NULL
        );
        CREATE TABLE IF NOT EXISTS gallery_uploads (
          id TEXT PRIMARY KEY NOT NULL,
          owner TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          label TEXT NOT NULL,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          mime TEXT NOT NULL,
          image BLOB NOT NULL,
          preview_width INTEGER NOT NULL,
          preview_height INTEGER NOT NULL,
          preview BLOB NOT NULL
        );
        CREATE INDEX IF NOT EXISTS gallery_uploads_created_at ON gallery_uploads(created_at);
      `);
    }).immediate();
  } catch (error) {
    db.close();
    throw error;
  }

  database = db;
  return db;
}
