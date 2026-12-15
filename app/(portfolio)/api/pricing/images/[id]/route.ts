import type { NextRequest } from "next/server";
import { getPricingImage } from "@/server/pricing";

export async function GET(_request: NextRequest, { params }: RouteContext<"/api/pricing/images/[id]">) {
  const image = getPricingImage((await params).id);
  if (!image) return new Response(null, { status: 404 });
  return new Response(image.image, { headers: {
    "Cache-Control": "public, no-cache",
    "Content-Type": "image/webp",
    "X-Content-Type-Options": "nosniff",
  } });
}
