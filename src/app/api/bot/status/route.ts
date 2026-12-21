import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** GET /api/bot/status — is the Discord bot reachable? (no secrets exposed) */
export async function GET() {
  const base = process.env.BOT_INTERNAL_URL;
  if (!base) {
    return NextResponse.json({
      configured: false,
      reachable: false,
      dbQueue: Boolean(process.env.DATABASE_URL),
      mode: "demo",
    });
  }
  try {
    const res = await fetch(`${base.replace(/\/+$/, "")}/health`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ configured: true, reachable: res.ok, dbQueue: Boolean(process.env.DATABASE_URL), ...json });
  } catch {
    return NextResponse.json({ configured: true, reachable: false, dbQueue: Boolean(process.env.DATABASE_URL) });
  }
}
