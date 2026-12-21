/** Environment configuration for the Exquisite Tessera-style Discord bot. */

function intEnv(name: string, fallback: number): number {
  const v = process.env[name];
  const n = v ? Number.parseInt(v, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const config = {
  token: process.env.DISCORD_BOT_TOKEN ?? "",
  clientId: process.env.DISCORD_CLIENT_ID ?? "",
  guildId: process.env.DISCORD_GUILD_ID ?? "",
  defaultChannelId: process.env.DISCORD_DEFAULT_GIVEAWAY_CHANNEL_ID ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  internalSecret: process.env.BOT_INTERNAL_SECRET ?? "",
  internalPort: intEnv("BOT_INTERNAL_PORT", 3001),
  publicAppUrl: (process.env.PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  /** Comma-separated Discord user IDs always treated as Admin. */
  adminDiscordIds: (process.env.ADMIN_DISCORD_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  jobPollMs: intEnv("BOT_JOB_POLL_MS", 5000),
  autoDrawCheckMs: intEnv("BOT_AUTODRAW_CHECK_MS", 15000),
  embedRefreshMs: intEnv("BOT_EMBED_REFRESH_MS", 60000),
};

export function missingRequiredEnv(): string[] {
  const missing: string[] = [];
  if (!config.token) missing.push("DISCORD_BOT_TOKEN");
  if (!config.guildId) missing.push("DISCORD_GUILD_ID");
  if (!config.databaseUrl) missing.push("DATABASE_URL");
  return missing;
}
