import type { NextRequest } from "next/server";
import { getAdminSettings, isAdminOrigin } from "@/server/admin-settings";
import { adminCookieName, adminCookieOptions, revokeAdminSession } from "@/server/admin-session";
import { adminRedirect, redirectHeaders } from "@/server/discord-oauth";

export async function POST(request: NextRequest) {
  const settings = getAdminSettings();
  if (!settings) return new Response(null, { status: 503, headers: redirectHeaders });
  if (!isAdminOrigin(request.headers)) return new Response(null, { status: 403, headers: redirectHeaders });

  revokeAdminSession(request.cookies, settings.secure);

  const response = adminRedirect(settings);
  response.cookies.set(adminCookieName("admin-session", settings.secure), "", adminCookieOptions(settings.secure, 0));
  return response;
}
