import { NextRequest, NextResponse } from "next/server";

/**
 * Live Discord Role Verification Endpoint
 * - Production: Calls Discord Guild Member REST API using DISCORD_BOT_TOKEN & DISCORD_GUILD_ID
 *   to verify live server membership and exact current role IDs.
 * - Demo Mode: Returns verified payload with server timestamp so UI & Role Simulator stay live.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const discordId = searchParams.get("discordId") ?? "";
  const rolesParam = searchParams.get("roles") ?? "";
  const inServerParam = searchParams.get("inServer");

  const botToken = process.env.DISCORD_BOT_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID;

  if (botToken && guildId && discordId) {
    try {
      const res = await fetch(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordId)}`,
        {
          headers: {
            Authorization: `Bot ${botToken}`,
          },
          cache: "no-store",
        }
      );

      if (res.status === 404) {
        return NextResponse.json({
          mode: "LIVE_DISCORD",
          verified: true,
          discordId,
          guildId,
          inServer: false,
          roleIds: [],
          verifiedAt: new Date().toISOString(),
        });
      }

      if (!res.ok) {
        return NextResponse.json(
          {
            mode: "LIVE_DISCORD",
            verified: false,
            error: `Discord API returned HTTP ${res.status}`,
          },
          { status: 502 }
        );
      }

      const data = (await res.json()) as {
        roles?: string[];
        joined_at?: string;
        user?: { username?: string };
      };

      return NextResponse.json({
        mode: "LIVE_DISCORD",
        verified: true,
        discordId,
        guildId,
        inServer: true,
        roleIds: Array.isArray(data.roles) ? data.roles : [],
        joinedAt: data.joined_at ?? null,
        username: data.user?.username ?? null,
        verifiedAt: new Date().toISOString(),
      });
    } catch (err) {
      return NextResponse.json(
        {
          mode: "LIVE_DISCORD",
          verified: false,
          error: err instanceof Error ? err.message : "Failed to reach Discord API",
        },
        { status: 502 }
      );
    }
  }

  // Demo Mode live verification response
  const roleIds = rolesParam
    ? rolesParam
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean)
    : [];
  const inServer = inServerParam === null ? true : inServerParam !== "false";

  return NextResponse.json({
    mode: "DEMO_SIMULATOR",
    verified: true,
    discordId: discordId || "demo-member",
    guildId: guildId || "1052988856737210478",
    inServer,
    roleIds: inServer ? roleIds : [],
    verifiedAt: new Date().toISOString(),
  });
}
