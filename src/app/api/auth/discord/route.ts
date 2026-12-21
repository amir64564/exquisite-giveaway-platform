import { NextResponse } from "next/server";

/**
 * Discord OAuth2 authorization entry point.
 * In production (when DISCORD_CLIENT_ID is configured), redirects to Discord OAuth2.
 * In Demo Mode (env unset), redirects back to /profile?demo=1 so testers can use instant Demo Login.
 */
export async function GET(request: Request) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI ||
    `${new URL(request.url).origin}/api/auth/discord/callback`;

  if (!clientId) {
    const url = new URL("/profile?demoAuth=1", request.url);
    return NextResponse.redirect(url);
  }

  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify guilds.members.read",
    state,
    prompt: "consent",
  });

  return NextResponse.redirect(`https://discord.com/api/oauth2/authorize?${params.toString()}`);
}
