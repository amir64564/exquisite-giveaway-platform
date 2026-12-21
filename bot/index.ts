/**
 * EXQUISITE Giveaway Platform — Persistent Discord Bot Worker Scaffold
 *
 * Intents used:
 * - Guilds
 * - GuildMembers (Privileged: enable "Server Members Intent" in Discord Developer Portal)
 * - GuildMessages (NO MessageContent intent required — only counts activity, never reads message text)
 * - GuildMessageReactions
 * - GuildVoiceStates
 */

import { Client, Events, GatewayIntentBits } from "discord.js";
import pg from "pg";

const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const DISCORD_GUILD_ID = process.env.DISCORD_GUILD_ID;
const DATABASE_URL = process.env.DATABASE_URL;

if (!DISCORD_BOT_TOKEN || !DISCORD_GUILD_ID || !DATABASE_URL) {
  console.error(
    "[exquisite-bot] Missing DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, or DATABASE_URL. Configure .env before starting worker."
  );
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: DATABASE_URL });

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

async function syncMemberRoles(discordId: string, username: string, roleIds: string[]) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query(
      `INSERT INTO guild_members (discord_id, guild_id, username, in_guild, last_synced_at)
       VALUES ($1, $2, $3, TRUE, NOW())
       ON CONFLICT (discord_id)
       DO UPDATE SET username = EXCLUDED.username, in_guild = TRUE, last_synced_at = NOW()`,
      [discordId, DISCORD_GUILD_ID, username]
    );
    await db.query("DELETE FROM member_roles WHERE discord_id = $1", [discordId]);
    for (const roleId of roleIds) {
      await db.query(
        `INSERT INTO member_roles (discord_id, role_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [discordId, roleId]
      );
    }
    await db.query("COMMIT");
  } catch (err) {
    await db.query("ROLLBACK");
    console.error("[exquisite-bot] Role sync error:", err);
  } finally {
    db.release();
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[exquisite-bot] Logged in as ${readyClient.user.tag}`);
  const guild = await readyClient.guilds.fetch(DISCORD_GUILD_ID);
  const roles = await guild.roles.fetch();

  for (const [, role] of roles) {
    if (role.id === guild.id) continue; // skip @everyone
    await pool.query(
      `INSERT INTO discord_roles (role_id, guild_id, name, color_hex, position, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (role_id)
       DO UPDATE SET name = EXCLUDED.name, color_hex = EXCLUDED.color_hex, position = EXCLUDED.position, updated_at = NOW()`,
      [role.id, guild.id, role.name, role.hexColor || "#9aa08e", role.position]
    );
  }
  console.log(`[exquisite-bot] Synced ${roles.size} roles for guild ${guild.name}.`);
});

// Real-time role updates
client.on(Events.GuildMemberUpdate, async (_oldMember, newMember) => {
  if (newMember.guild.id !== DISCORD_GUILD_ID) return;
  const roleIds = [...newMember.roles.cache.keys()].filter((id) => id !== newMember.guild.id);
  await syncMemberRoles(newMember.id, newMember.user.username, roleIds);
});

// Lightweight activity counter (no message content stored or read)
client.on(Events.MessageCreate, async (msg) => {
  if (msg.author.bot || msg.guildId !== DISCORD_GUILD_ID) return;
  await pool.query(
    `INSERT INTO activity_daily (discord_id, activity_date, messages_count)
     VALUES ($1, CURRENT_DATE, 1)
     ON CONFLICT (discord_id, activity_date)
     DO UPDATE SET messages_count = activity_daily.messages_count + 1`,
    [msg.author.id]
  );
});

client.on(Events.MessageReactionAdd, async (_reaction, user) => {
  if (user.bot) return;
  await pool.query(
    `INSERT INTO activity_daily (discord_id, activity_date, reactions_count)
     VALUES ($1, CURRENT_DATE, 1)
     ON CONFLICT (discord_id, activity_date)
     DO UPDATE SET reactions_count = activity_daily.reactions_count + 1`,
    [user.id]
  );
});

client.login(DISCORD_BOT_TOKEN);
