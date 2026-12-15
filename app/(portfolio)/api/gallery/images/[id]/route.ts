import type { NextRequest } from "next/server";
import { getAdminSession } from "@/server/admin-session";
import { getGalleryImage, getGalleryPreview, getStagedGalleryPreview } from "@/server/gallery";

export async function GET(request: NextRequest, { params }: RouteContext<"/api/gallery/images/[id]">) {
  const { id } = await params;
  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const published = preview ? await getGalleryPreview(id) : getGalleryImage(id);
  const session = preview && !published ? getAdminSession(request.cookies) : null;
  const image = published ?? (session && getStagedGalleryPreview(id, session.discordId));
  if (!image) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(image.image, {
    headers: {
      "Cache-Control": published ? "public, no-cache" : "private, no-store",
      "Content-Type": image.mime,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
