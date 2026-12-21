import { NextResponse } from "next/server";
import { dispatchToBot } from "@/lib/botBridge";

export const dynamic = "force-dynamic";

/** POST /api/bot/draw — trigger live Discord weighted draw + winner announcement (or reroll). */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }
  const giveaway = body.giveaway as Record<string, unknown> | undefined;
  if (!body.giveawayId && !(giveaway && giveaway.id)) {
    return NextResponse.json({ ok: false, error: "giveawayId is required" }, { status: 400 });
  }
  const action = body.action === "reroll" ? "reroll" : "draw";
  const result = await dispatchToBot(action, body);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
