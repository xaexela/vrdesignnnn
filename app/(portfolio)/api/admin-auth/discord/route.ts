import { getAdminSettings, isAdminOrigin } from "@/server/admin-settings";
import { beginDiscordSignIn, redirectHeaders } from "@/server/discord-oauth";

export async function POST(request: Request) {
  const settings = getAdminSettings();
  if (!settings) {
    return new Response(null, {
      status: 303,
      headers: { ...redirectHeaders, Location: "/?discord=unavailable" },
    });
  }
  if (!isAdminOrigin(request.headers)) return new Response(null, { status: 403, headers: redirectHeaders });
  return beginDiscordSignIn(settings);
}
