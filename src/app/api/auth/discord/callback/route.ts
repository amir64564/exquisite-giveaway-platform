import { NextResponse } from "next/server";

/**
 * Discord OAuth2 callback scaffold.
 * Exchanges the authorization code for an access token and fetches /users/@me.
 * Ready to wire to PostgreSQL session creation once DATABASE_URL and DISCORD_CLIENT_SECRET are set.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI ||
    `${new URL(request.url).origin}/api/auth/discord/callback`;

  if (!code || !clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/profile?demoAuth=1", request.url));
  }

  const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(new URL("/profile?authError=token_exchange_failed", request.url));
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return NextResponse.redirect(new URL("/profile?authError=missing_token", request.url));
  }

  const userRes = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    return NextResponse.redirect(new URL("/profile?authError=profile_fetch_failed", request.url));
  }

  // Production next step: upsert into PostgreSQL `users` + encrypted `oauth_tokens`, set HttpOnly session cookie.
  return NextResponse.redirect(new URL("/profile?connected=1", request.url));
}
