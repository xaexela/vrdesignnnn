import type { NextRequest } from "next/server";
import { getAdminSession } from "@/server/admin-session";
import { isAdminOrigin } from "@/server/admin-settings";
import { discardGalleryUpload, stageGalleryUpload } from "@/server/gallery";

const headers = { "Cache-Control": "no-store" };

export async function PUT(request: NextRequest, { params }: RouteContext<"/api/gallery/uploads/[id]">) {
  const session = isAdminOrigin(request.headers) && getAdminSession(request.cookies);
  if (!session) return new Response(null, { status: 403, headers });

  const { id } = await params;
  const name = request.nextUrl.searchParams.get("name") ?? "";
  const body = await request.arrayBuffer().catch(() => null);
  if (!body) return new Response(null, { status: 400, headers });
  const result = await stageGalleryUpload(id, name, body, session.discordId, request.signal);
  if (result.status !== 201) return new Response(null, { status: result.status, headers });
  return Response.json(result.image, { status: result.status, headers });
}

export async function DELETE(request: NextRequest, { params }: RouteContext<"/api/gallery/uploads/[id]">) {
  const session = isAdminOrigin(request.headers) && getAdminSession(request.cookies);
  if (!session) return new Response(null, { status: 403, headers });
  const { id } = await params;
  discardGalleryUpload(id, session.discordId);
  return new Response(null, { status: 204, headers });
}
