import type { NextRequest } from "next/server";
import { getAdminSession } from "@/server/admin-session";
import { isAdminOrigin } from "@/server/admin-settings";
import { savePriceSheet } from "@/server/pricing";

const headers = { "Cache-Control": "no-store" };

async function readEdits(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return { body: await request.json() as unknown };
  }
  const form = await request.formData();
  const sheet = form.get("sheet");
  if (typeof sheet !== "string") return;
  const files = new Map<string, File>();
  for (const [field, value] of form) {
    if (field === "sheet") continue;
    if (!(value instanceof File) || files.has(field)) return;
    files.set(field, value);
  }
  return { body: JSON.parse(sheet) as unknown, files };
}

export async function PUT(request: NextRequest) {
  if (!isAdminOrigin(request.headers) || !getAdminSession(request.cookies)) {
    return new Response(null, { status: 403, headers });
  }

  const edits = await readEdits(request).catch(() => undefined);
  if (!edits) return new Response(null, { status: 400, headers });
  const result = await savePriceSheet(edits.body, edits.files);
  if (result.status !== 200) return new Response(null, { status: result.status, headers });
  return Response.json(result.sheet, { headers });
}
