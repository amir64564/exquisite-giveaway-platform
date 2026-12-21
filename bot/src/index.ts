/**
 * EXQUISITE Giveaway Platform — Tessera-style Discord Bot
 *
 * Intents: Guilds, GuildMembers (privileged: enable "Server Members Intent"),
 * GuildMessages, GuildMessageReactions, GuildVoiceStates. No MessageContent needed.
 */
import { Client, Events, GatewayIntentBits } from "discord.js";
import { config, missingRequiredEnv } from "./config.js";
import { pool } from "./db.js";
import { recalcMemberEntries } from "./giveaways.js";
import { registerInteractionHandlers, registerSlashCommands } from "./interactions.js";
import { startSchedulers } from "./jobs.js";
import { registerRoleSyncListeners, syncGuildRoles } from "./roles.js";
import { startInternalServer } from "./server.js";

const missing = missingRequiredEnv();
if (missing.length > 0) {
  console.error(`[exquisite-bot] Missing required env: ${missing.join(", ")}. See .env.example.`);
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.once(Events.ClientReady, async (ready) => {
  console.log(`[exquisite-bot] Logged in as ${ready.user.tag}`);
  try {
    const guild = await ready.guilds.fetch(config.guildId);
    const full = await guild.fetch();
    const n = await syncGuildRoles(full);
    console.log(`[exquisite-bot] Synced ${n} roles for guild ${full.name}.`);
    await registerSlashCommands(client);
  } catch (err) {
    console.error("[exquisite-bot] startup sync failed:", err);
  }
  startSchedulers(client);
});

registerRoleSyncListeners(client, (discordId) => recalcMemberEntries(client, discordId));
registerInteractionHandlers(client);

// Lightweight activity counters (message text is never read or stored)
client.on(Events.MessageCreate, async (msg) => {
  if (msg.author.bot || msg.guildId !== config.guildId) return;
  await pool
    .query(
      `INSERT INTO activity_daily (discord_id, activity_date, messages_count)
       SELECT $1, CURRENT_DATE, 1 WHERE EXISTS (SELECT 1 FROM guild_members WHERE discord_id = $1)
       ON CONFLICT (discord_id, activity_date)
       DO UPDATE SET messages_count = activity_daily.messages_count + 1`,
      [msg.author.id]
    )
    .catch((e) => console.error("[exquisite-bot] activity error", e));
});

client.on(Events.MessageReactionAdd, async (_reaction, user) => {
  if (user.bot) return;
  await pool
    .query(
      `INSERT INTO activity_daily (discord_id, activity_date, reactions_count)
       SELECT $1, CURRENT_DATE, 1 WHERE EXISTS (SELECT 1 FROM guild_members WHERE discord_id = $1)
       ON CONFLICT (discord_id, activity_date)
       DO UPDATE SET reactions_count = activity_daily.reactions_count + 1`,
      [user.id]
    )
    .catch((e) => console.error("[exquisite-bot] activity error", e));
});

startInternalServer(client);

async function shutdown(signal: string) {
  console.log(`[exquisite-bot] ${signal} received, shutting down.`);
  await client.destroy().catch(() => undefined);
  await pool.end().catch(() => undefined);
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

client.login(config.token).catch((err) => {
  console.error("[exquisite-bot] Discord login failed:", err);
  process.exit(1);
});
