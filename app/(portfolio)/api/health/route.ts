import { connection } from "next/server";
import { getDatabase } from "@/server/database";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  await connection();
  try {
    getDatabase().query("SELECT 1").get();
    return new Response("ok", { headers });
  } catch (error) {
    console.error("SQLite health check failed", error);
    return new Response("unavailable", { status: 503, headers });
  }
}
