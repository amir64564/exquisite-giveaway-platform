import { NextResponse } from "next/server";
import { dispatchToBot } from "@/lib/botBridge";

export const dynamic = "force-dynamic";

/** POST /api/bot/publish — post/refresh a giveaway embed on Discord (Tessera-style). */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }
  const giveaway = body.giveaway as Record<string, unknown> | undefined;
  if (!giveaway || typeof giveaway.title !== "string" || !giveaway.title.trim()) {
    return NextResponse.json({ ok: false, error: "giveaway.title is required" }, { status: 400 });
  }
  const action = body.action === "update" ? "update" : "publish";
  const result = await dispatchToBot(action, body);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
