import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** GET /api/import-doc?url= — plain text of a link-shared Google Doc. Only docs.google.com is fetched. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  const id = /^https:\/\/docs\.google\.com\/document\/d\/([\w-]{20,})/.exec(url)?.[1];
  if (!id) return NextResponse.json({ ok: false, error: "That is not a Google Doc link" }, { status: 400 });
  try {
    const res = await fetch(`https://docs.google.com/document/d/${id}/export?format=txt`, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (res.ok && res.headers.get("content-type")?.startsWith("text/plain")) {
      return NextResponse.json({ ok: true, text: (await res.text()).slice(0, 20_000) });
    }
  } catch {
    // reported below
  }
  return NextResponse.json({ ok: false, error: "Could not read the doc. Share it as anyone with the link." }, { status: 502 });
}
