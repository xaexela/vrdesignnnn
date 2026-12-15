import type { NextRequest } from "next/server";
import { getAdminSession } from "@/server/admin-session";

export function GET(request: NextRequest) {
  return new Response(null, {
    status: getAdminSession(request.cookies) ? 204 : 401,
    headers: { "Cache-Control": "no-store" },
  });
}
