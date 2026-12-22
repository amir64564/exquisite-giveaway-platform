import { NextResponse } from "next/server";
import { fetchGuildMeta } from "@/lib/botBridge";

export const dynamic = "force-dynamic";

/** GET /api/bot/guild — channel and role names for the create wizard. */
export async function GET() {
  const meta = await fetchGuildMeta();
  return NextResponse.json(meta ? { ...meta, ok: true } : { ok: false });
}
