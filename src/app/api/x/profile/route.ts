import { NextResponse } from "next/server";
import { cleanHandle } from "@/lib/giveawayConfig";

export const dynamic = "force-dynamic";

/**
 * GET /api/x/profile?handle= — public name, avatar and banner without an X API key.
 * Uses api.fxtwitter.com; when it is unavailable only the unavatar.io avatar is returned.
 */
export async function GET(req: Request) {
  const handle = cleanHandle(new URL(req.url).searchParams.get("handle") ?? "");
  if (!handle) {
    return NextResponse.json({ ok: false, error: "Enter a valid X handle or x.com link" }, { status: 400 });
  }
  // The free lookup sometimes fails for a real account, so it gets a second try and never blocks the handle.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`https://api.fxtwitter.com/${handle}`, {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
        headers: { "User-Agent": "exquisite-giveaways" },
      });
      const user = res.ok ? (await res.json()).user : null;
      if (!user?.screen_name) continue;
      return NextResponse.json({
        ok: true,
        verified: true,
        handle: user.screen_name,
        name: user.name || user.screen_name,
        avatarUrl: user.avatar_url?.replace("_normal", "_400x400") ?? `https://unavatar.io/x/${handle}`,
        bannerUrl: user.banner_url ? `${user.banner_url}/1500x500` : null,
      });
    } catch {
      // retry, then fall through to the avatar-only answer
    }
  }
  return NextResponse.json({
    ok: true,
    verified: false,
    handle,
    name: handle,
    avatarUrl: `https://unavatar.io/x/${handle}`,
    bannerUrl: null,
  });
}
