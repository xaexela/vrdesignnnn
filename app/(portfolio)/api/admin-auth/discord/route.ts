import { NextResponse } from "next/server";
import { getAdminSettings, isAdminOrigin } from "@/server/admin-settings";
import { beginDiscordSignIn, redirectHeaders } from "@/server/discord-oauth";

export async function POST(request: Request) {
  const settings = getAdminSettings();
  if (!settings) return NextResponse.redirect(new URL("/?discord=unavailable", request.url), { status: 303, headers: redirectHeaders });
  if (!isAdminOrigin(request.headers)) return new Response(null, { status: 403, headers: redirectHeaders });
  return beginDiscordSignIn(settings);
}
