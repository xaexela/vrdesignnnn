import { createHash, randomBytes } from "node:crypto";
import { getAdminSettings } from "./admin-settings";
import { getDatabase } from "./database";

export const SESSION_MAX_AGE = 8 * 60 * 60;

export function adminCookieName(name: string, secure: boolean) {
  return `${secure ? "__Host-" : ""}vrdesign-${name}`;
}

export function adminCookieOptions(secure: boolean, maxAge: number) {
  return { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge } as const;
}

type Cookies = { get(name: string): { value: string } | undefined };

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function sessionHash(cookies: Cookies, secure: boolean) {
  const token = cookies.get(adminCookieName("admin-session", secure))?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? hashToken(token) : null;
}

export function createAdminSession(discordId: string, displayName: string) {
  const db = getDatabase();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_MAX_AGE * 1000).toISOString();
  const token = randomBytes(32).toString("base64url");

  db.transaction(() => {
    db.query(`
      INSERT INTO users (discord_id, display_name) VALUES (?, ?)
      ON CONFLICT(discord_id) DO UPDATE SET display_name = excluded.display_name, updated_at = ?
    `).run(discordId, displayName, now.toISOString());
    db.query("DELETE FROM admin_sessions WHERE expires_at <= ?").run(now.toISOString());
    db.query("INSERT INTO admin_sessions (discord_id, token_hash, expires_at) VALUES (?, ?, ?)")
      .run(discordId, hashToken(token), expires);
  }).immediate();

  return token;
}

export function getAdminSession(cookies: Cookies) {
  const settings = getAdminSettings();
  if (!settings) return null;
  const tokenHash = sessionHash(cookies, settings.secure);
  if (!tokenHash) return null;

  const session = getDatabase().query<{ discordId: string }, [string, string]>(`
    SELECT users.discord_id AS discordId
    FROM admin_sessions JOIN users USING (discord_id)
    WHERE token_hash = ? AND expires_at > ?
  `).get(tokenHash, new Date().toISOString());

  return session && settings.adminIds.has(session.discordId) ? session : null;
}

export function revokeAdminSession(cookies: Cookies, secure: boolean) {
  const tokenHash = sessionHash(cookies, secure);
  if (tokenHash) getDatabase().query("DELETE FROM admin_sessions WHERE token_hash = ?").run(tokenHash);
}
