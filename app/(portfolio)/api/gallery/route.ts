import type { NextRequest } from "next/server";
import { getAdminSession } from "@/server/admin-session";
import { isAdminOrigin } from "@/server/admin-settings";
import { saveGallery } from "@/server/gallery";

const headers = { "Cache-Control": "no-store" };

export async function PUT(request: NextRequest) {
  const session = isAdminOrigin(request.headers) && getAdminSession(request.cookies);
  if (!session) return new Response(null, { status: 403, headers });
  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400, headers });

  const result = await saveGallery(form, session.discordId);
  if (result.status !== 200) return new Response(null, { status: result.status, headers });
  return Response.json(result.state, { headers });
}
