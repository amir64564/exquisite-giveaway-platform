/** High-level giveaway operations shared by buttons, slash commands, HTTP and the job queue. */
import {
  ChannelType,
  type Client,
  type Guild,
  type GuildTextBasedChannel,
  PermissionFlagsBits,
} from "discord.js";
import { config } from "./config.js";
import { audit, pool, query, type GiveawayUpsertInput, upsertGiveaway } from "./db.js";
import { runGiveawayDraw, type DrawOutcome } from "./draw.js";
import { buildGiveawayButtons, buildGiveawayEmbed, buildWinnerEmbed } from "./embeds.js";
import {
  evaluateMember,
  fetchLiveMember,
  getGiveaway,
  isBlacklisted,
  loadTicketRules,
  memberRoleIds,
  type GiveawayRow,
  type TicketEvaluation,
} from "./roles.js";

export async function getGuild(client: Client): Promise<Guild> {
  return client.guilds.fetch(config.guildId);
}

async function resolveChannel(client: Client, channelId: string | null): Promise<GuildTextBasedChannel> {
  const id = channelId || config.defaultChannelId;
  if (!id) throw new Error("No Discord channel configured (set discord channel id or DISCORD_DEFAULT_GIVEAWAY_CHANNEL_ID).");
  const ch = await client.channels.fetch(id);
  if (!ch || !ch.isTextBased() || ch.type === ChannelType.DM) throw new Error(`Channel ${id} is not a guild text channel.`);
  const guildCh = ch as GuildTextBasedChannel;
  const me = guildCh.guild.members.me;
  if (me) {
    const perms = guildCh.permissionsFor(me);
    if (!perms?.has(PermissionFlagsBits.SendMessages) || !perms?.has(PermissionFlagsBits.EmbedLinks)) {
      throw new Error(`Bot lacks Send Messages / Embed Links permission in channel ${id}.`);
    }
  }
  return guildCh;
}

/** Post (or edit existing) Discord giveaway embed for a giveaway. */
export async function publishGiveaway(client: Client, giveawayId: string, channelId?: string | null) {
  const g = await getGiveaway(giveawayId);
  if (!g) throw new Error(`Giveaway not found: ${giveawayId}`);
  const channel = await resolveChannel(client, channelId ?? g.discord_channel_id);
  const payload = { embeds: [await buildGiveawayEmbed(g)], components: buildGiveawayButtons(g) };

  let messageId = g.discord_message_id;
  let edited = false;
  if (messageId && g.discord_channel_id === channel.id) {
    try {
      const msg = await channel.messages.fetch(messageId);
      await msg.edit(payload);
      edited = true;
    } catch {
      messageId = null;
    }
  }
  if (!edited) {
    const msg = await channel.send(payload);
    messageId = msg.id;
  }
  await pool.query(
    "UPDATE giveaways SET discord_channel_id = $2, discord_message_id = $3, updated_at = NOW() WHERE id = $1",
    [g.id, channel.id, messageId]
  );
  await audit("bot", edited ? "DISCORD_EMBED_UPDATED" : "DISCORD_EMBED_POSTED", g.title, `channel ${channel.id}, message ${messageId}`);
  return { giveawayId: g.id, channelId: channel.id, messageId, edited };
}

/** Refresh the live embed (entrant count, state). Silently ignores deleted messages. */
export async function refreshGiveawayMessage(client: Client, giveawayId: string) {
  const g = await getGiveaway(giveawayId);
  if (!g || !g.discord_channel_id || !g.discord_message_id) return false;
  try {
    const channel = await resolveChannel(client, g.discord_channel_id);
    const msg = await channel.messages.fetch(g.discord_message_id);
    await msg.edit({ embeds: [await buildGiveawayEmbed(g)], components: buildGiveawayButtons(g) });
    return true;
  } catch (err) {
    console.warn("[exquisite-bot] embed refresh skipped:", (err as Error).message);
    return false;
  }
}

export interface EntryCheck {
  giveaway: GiveawayRow;
  evaluation: TicketEvaluation;
  wallet: string | null;
  username: string;
}

/** Live eligibility check for a Discord user against a giveaway. */
export async function checkEntry(client: Client, giveawayId: string, discordId: string, username: string): Promise<EntryCheck> {
  const g = await getGiveaway(giveawayId);
  if (!g) throw new Error("This giveaway no longer exists.");
  const rules = await loadTicketRules(g);
  const guild = await getGuild(client);
  const member = await fetchLiveMember(guild, discordId);
  const blacklisted = await isBlacklisted(discordId);
  const evaluation = evaluateMember(
    { inGuild: !!member, isBlacklisted: blacklisted, roleIds: member ? memberRoleIds(member) : [] },
    rules
  );
  const w = await query<{ public_wallet_address: string | null }>(
    "SELECT public_wallet_address FROM users WHERE discord_id = $1",
    [discordId]
  );
  return { giveaway: g, evaluation, wallet: w[0]?.public_wallet_address ?? null, username: member?.user.username ?? username };
}

export function giveawayOpenForEntry(g: GiveawayRow): string | null {
  if (g.status === "COMPLETED" || new Date(g.ends_at).getTime() <= Date.now()) return "This giveaway has ended.";
  if (g.status === "PAUSED") return "This giveaway is currently paused.";
  if (g.status === "UPCOMING" || new Date(g.starts_at).getTime() > Date.now()) return "This giveaway has not started yet.";
  return null;
}

export async function ensureUser(discordId: string, username: string) {
  await pool.query(
    `INSERT INTO users (discord_id, discord_username) VALUES ($1, $2)
     ON CONFLICT (discord_id) DO UPDATE SET discord_username = EXCLUDED.discord_username, updated_at = NOW()`,
    [discordId, username]
  );
}

/** Returns the discord_id of another user already using this wallet, if any. */
export async function walletOwnerOtherThan(wallet: string, discordId: string): Promise<string | null> {
  const rows = await query<{ discord_id: string }>(
    "SELECT discord_id FROM users WHERE LOWER(public_wallet_address) = LOWER($1) AND discord_id <> $2 LIMIT 1",
    [wallet, discordId]
  );
  return rows[0]?.discord_id ?? null;
}

export async function saveUserWallet(discordId: string, username: string, wallet: string, chain: string) {
  await ensureUser(discordId, username);
  await pool.query(
    "UPDATE users SET public_wallet_address = $2, wallet_chain = $3, wallet_saved_at = COALESCE(wallet_saved_at, NOW()), updated_at = NOW() WHERE discord_id = $1",
    [discordId, wallet, chain]
  );
}

/** Create or refresh an entry. Unique (giveaway_id, discord_id) prevents duplicates across Discord/Website/Auto-Join. */
export async function upsertEntry(
  g: GiveawayRow,
  discordId: string,
  username: string,
  wallet: string,
  ev: TicketEvaluation,
  source: "DISCORD" | "WEBSITE" | "AUTO_JOIN"
): Promise<{ created: boolean }> {
  const rows = await query<{ inserted: boolean }>(
    `INSERT INTO giveaway_entries
       (giveaway_id, discord_id, discord_username, wallet_address, base_tickets, bonus_tickets, total_tickets, matched_roles, entry_source, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, 'ELIGIBLE')
     ON CONFLICT (giveaway_id, discord_id) DO UPDATE SET
       discord_username = EXCLUDED.discord_username,
       wallet_address = EXCLUDED.wallet_address,
       base_tickets = EXCLUDED.base_tickets,
       bonus_tickets = EXCLUDED.bonus_tickets,
       total_tickets = EXCLUDED.total_tickets,
       matched_roles = EXCLUDED.matched_roles,
       status = 'ELIGIBLE',
       disqualification_reason = NULL,
       updated_at = NOW()
     RETURNING (xmax = 0) AS inserted`,
    [g.id, discordId, username, wallet, ev.baseTickets, ev.bonusTickets, ev.totalTickets, JSON.stringify(ev.matchedRoles), source]
  );
  return { created: rows[0]?.inserted === true };
}

/** Recalculate tickets for a member across all open giveaways after a role change. */
export async function recalcMemberEntries(client: Client, discordId: string) {
  const open = await query<{ giveaway_id: string }>(
    `SELECT ge.giveaway_id FROM giveaway_entries ge JOIN giveaways g ON g.id = ge.giveaway_id
      WHERE ge.discord_id = $1 AND g.status IN ('LIVE', 'PAUSED', 'UPCOMING')`,
    [discordId]
  );
  if (open.length === 0) return;
  const guild = await getGuild(client);
  const member = await fetchLiveMember(guild, discordId);
  const blacklisted = await isBlacklisted(discordId);
  for (const { giveaway_id } of open) {
    const g = await getGiveaway(giveaway_id);
    if (!g) continue;
    const rules = await loadTicketRules(g);
    const ev = evaluateMember(
      { inGuild: !!member, isBlacklisted: blacklisted, roleIds: member ? memberRoleIds(member) : [] },
      rules
    );
    if (ev.eligible) {
      await pool.query(
        `UPDATE giveaway_entries SET status = 'ELIGIBLE', disqualification_reason = NULL, base_tickets = $3, bonus_tickets = $4,
           total_tickets = $5, matched_roles = $6::jsonb, updated_at = NOW() WHERE giveaway_id = $1 AND discord_id = $2`,
        [g.id, discordId, ev.baseTickets, ev.bonusTickets, ev.totalTickets, JSON.stringify(ev.matchedRoles)]
      );
    } else {
      await pool.query(
        "UPDATE giveaway_entries SET status = 'DISQUALIFIED', disqualification_reason = $3, updated_at = NOW() WHERE giveaway_id = $1 AND discord_id = $2",
        [g.id, discordId, ev.reasons.join("; ")]
      );
    }
  }
}

/** Auto-Join sweep: enroll eligible opted-in members that have a saved public wallet. */
export async function autoJoinSweep(client: Client, giveawayId: string): Promise<number> {
  const g = await getGiveaway(giveawayId);
  if (!g || !g.allow_auto_join || giveawayOpenForEntry(g)) return 0;
  const rules = await loadTicketRules(g);
  const candidates = await query<{ discord_id: string; discord_username: string; public_wallet_address: string }>(
    `SELECT u.discord_id, u.discord_username, u.public_wallet_address
       FROM users u
      WHERE u.auto_join_enabled = TRUE AND u.is_blacklisted = FALSE AND u.public_wallet_address IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM giveaway_entries ge WHERE ge.giveaway_id = $1 AND ge.discord_id = u.discord_id)`,
    [g.id]
  );
  if (candidates.length === 0) return 0;
  const guild = await getGuild(client);
  let added = 0;
  for (const c of candidates) {
    const member = await fetchLiveMember(guild, c.discord_id);
    if (!member) continue;
    const ev = evaluateMember({ inGuild: true, isBlacklisted: false, roleIds: memberRoleIds(member) }, rules);
    if (!ev.eligible) continue;
    const res = await upsertEntry(g, c.discord_id, member.user.username, c.public_wallet_address, ev, "AUTO_JOIN");
    if (res.created) added++;
  }
  if (added > 0) await audit("bot", "AUTO_JOIN_SWEEP", g.title, `${added} member(s) auto-enrolled`);
  return added;
}

/** Publish flow used by website / jobs: upsert -> post embed -> auto-join sweep -> refresh count. */
export async function handlePublish(client: Client, input: GiveawayUpsertInput & { channelId?: string | null }) {
  const id = await upsertGiveaway({ ...input, discordChannelId: input.channelId ?? input.discordChannelId ?? null });
  const posted = await publishGiveaway(client, id, input.channelId ?? input.discordChannelId ?? null);
  const autoJoined = await autoJoinSweep(client, id);
  if (autoJoined > 0) await refreshGiveawayMessage(client, id);
  return { ...posted, autoJoined };
}

export async function announceOutcome(client: Client, outcome: DrawOutcome) {
  const g = await getGiveaway(outcome.giveawayId);
  if (!g) return;
  await refreshGiveawayMessage(client, g.id);
  if (!g.discord_channel_id) return;
  try {
    const channel = await resolveChannel(client, g.discord_channel_id);
    const mentions = outcome.winners.map((w) => `<@${w.discordId}>`).join(" ");
    await channel.send({
      content: mentions ? `🏆 Congratulations ${mentions}!` : undefined,
      embeds: [buildWinnerEmbed(g, outcome)],
      allowedMentions: { users: outcome.winners.map((w) => w.discordId) },
    });
    await pool.query("UPDATE giveaway_winners SET announced_at = NOW() WHERE giveaway_id = $1 AND is_active = TRUE", [g.id]);
  } catch (err) {
    console.error("[exquisite-bot] winner announcement failed:", err);
  }
}

export async function handleDraw(
  client: Client | null,
  giveawayId: string,
  mode: "AUTOMATIC" | "MANUAL" | "REROLL",
  executedBy = "system",
  announce = true
) {
  const guild = client ? await getGuild(client) : null;
  const outcome = await runGiveawayDraw(guild, giveawayId, { mode, executedBy });
  if (client && announce) await announceOutcome(client, outcome);
  return outcome;
}
