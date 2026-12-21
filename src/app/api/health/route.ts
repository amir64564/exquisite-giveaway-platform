import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "exquisite-giveaway-platform",
    demoMode: process.env.NEXT_PUBLIC_DEMO_MODE !== "false",
    timestamp: new Date().toISOString(),
  });
}
