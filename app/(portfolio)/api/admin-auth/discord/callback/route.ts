import type { NextRequest } from "next/server";
import { getAdminSettings } from "@/server/admin-settings";
import { adminCookieName, adminCookieOptions, createAdminSession, SESSION_MAX_AGE } from "@/server/admin-session";
import {
  adminRedirect,
  clearDiscordFlow,
  discordSignInError,
  getDiscordProfile,
  redirectHeaders,
  stateCookie,
  verifierCookie,
} from "@/server/discord-oauth";

export async function GET(request: NextRequest) {
  const settings = getAdminSettings();
  if (!settings) return new Response(null, { status: 503, headers: redirectHeaders });

  const state = request.cookies.get(stateCookie(settings.secure))?.value;
  const verifier = request.cookies.get(verifierCookie(settings.secure))?.value;
  if (!state || !verifier) return discordSignInError(settings, "retry");

  let profile: Awaited<ReturnType<typeof getDiscordProfile>>;
  try {
    profile = await getDiscordProfile(settings, request.nextUrl.searchParams, state, verifier);
  } catch {
    return discordSignInError(settings, "retry");
  }
  if (!settings.adminIds.has(profile.discordId)) return discordSignInError(settings, "denied");

  try {
    const token = createAdminSession(profile.discordId, profile.displayName);
    const response = clearDiscordFlow(adminRedirect(settings), settings.secure);
    response.cookies.set(
      adminCookieName("admin-session", settings.secure),
      token,
      adminCookieOptions(settings.secure, SESSION_MAX_AGE),
    );
    return response;
  } catch (error) {
    console.error("Could not create an admin session", error);
    return discordSignInError(settings, "retry");
  }
}
