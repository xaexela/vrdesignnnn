export const DISCORD_START_PATH = "/api/admin-auth/discord";
export const DISCORD_CALLBACK_PATH = "/api/admin-auth/discord/callback";

const discordIdPattern = /^[1-9][0-9]{16,19}$/;

export function isDiscordId(value: unknown): value is string {
  return typeof value === "string" && discordIdPattern.test(value);
}

export function getAdminSettings() {
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const clientSecret = process.env.DISCORD_CLIENT_SECRET?.trim();
  const adminIds = process.env.DISCORD_ADMIN_IDS?.split(",").map((id) => id.trim());
  const adminUrl = process.env.ADMIN_URL?.trim();

  if (
    !isDiscordId(clientId) ||
    !clientSecret ||
    !adminIds?.length ||
    !adminIds.every(isDiscordId) ||
    !adminUrl
  ) {
    return null;
  }

  try {
    const url = new URL(adminUrl);
    const secure = url.protocol === "https:";
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (!secure && !(local && url.protocol === "http:")) ||
      url.pathname !== "/" || url.search || url.hash || url.username || url.password
    ) {
      return null;
    }

    return { clientId, clientSecret, adminIds: new Set(adminIds), origin: url.origin, secure };
  } catch {
    return null;
  }
}

export function isAdminOrigin(headers: Headers) {
  const settings = getAdminSettings();
  return settings !== null && headers.get("origin") === settings.origin;
}
