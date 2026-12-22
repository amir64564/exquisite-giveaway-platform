/** High-level giveaway operations shared by buttons, slash commands, HTTP and the job queue. */
import {
  ChannelType,
  type Client,
  type Guild,
  type GuildTextBasedChannel,
  AttachmentBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { config } from "./config.js";
import { audit, pool, query, type GiveawayUpsertInput, upsertGiveaway } from "./db.js";
import { runGiveawayDraw, type DrawOutcome } from "./draw.js";
import { buildGiveawayButtons, buildGiveawayEmbed, buildWinnerEmbed, embedFiles } from "./embeds.js";
import { chainFor, type WalletChain } from "./wallet.js";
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
  if (guildCh.guild.id !== config.guildId) throw new Error(`Channel ${id} is not in the configured server.`);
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
  const files = embedFiles(g).map((f) => new AttachmentBuilder(f.data, { name: f.name }));
  const ping = g.ping_role_id && /^\d{15,22}$/.test(g.ping_role_id) && g.ping_role_id !== config.guildId ? g.ping_role_id : null;

  let messageId = g.discord_message_id;
  let edited = false;
  if (messageId && g.discord_channel_id === channel.id) {
    try {
      const msg = await channel.messages.fetch(messageId);
      await msg.edit({ ...payload, files, attachments: [] });
      edited = true;
    } catch {
      messageId = null;
    }
  }
  if (!edited) {
    const msg = await channel.send({
      ...payload,
      files,
      content: ping ? `<@&${ping}>` : undefined,
      allowedMentions: { roles: ping ? [ping] : [] },
    });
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
  const wallet = await walletForChain(discordId, chainFor(g.blockchain));
  return { giveaway: g, evaluation, wallet, username: member?.user.username ?? username };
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
    `SELECT discord_id FROM users
      WHERE discord_id <> $2
        AND (LOWER(public_wallet_address) = LOWER($1)
             OR EXISTS (SELECT 1 FROM jsonb_each_text(extra_wallets) e WHERE LOWER(e.value) = LOWER($1)))
      LIMIT 1`,
    [wallet, discordId]
  );
  return rows[0]?.discord_id ?? null;
}

/** The saved public address of the given family (null = the primary wallet). */
export async function walletForChain(discordId: string, chain: WalletChain | null): Promise<string | null> {
  const rows = await query<{ public_wallet_address: string | null; extra_wallets: Record<string, string> | null }>(
    "SELECT public_wallet_address, extra_wallets FROM users WHERE discord_id = $1",
    [discordId]
  );
  const primary = rows[0]?.public_wallet_address ?? null;
  const extra = rows[0]?.extra_wallets ?? {};
  if (!chain) return primary;
  const primaryKind = primary ? (primary.startsWith("0x") ? "EVM" : "SOL") : null;
  return primaryKind === chain ? primary : extra[chain] ?? null;
}

/** The first EVM/Solana wallet stays primary; other chains are kept alongside it. */
export async function saveUserWallet(discordId: string, username: string, wallet: string, chain: WalletChain) {
  await ensureUser(discordId, username);
  const current = await query<{ public_wallet_address: string | null }>(
    "SELECT public_wallet_address FROM users WHERE discord_id = $1",
    [discordId]
  );
  const primary = current[0]?.public_wallet_address ?? null;
  const asPrimary = chain !== "BTC" && (!primary || (primary.startsWith("0x") ? "EVM" : "SOL") === chain);
  if (asPrimary) {
    await pool.query(
      "UPDATE users SET public_wallet_address = $2, wallet_chain = $3, wallet_saved_at = COALESCE(wallet_saved_at, NOW()), updated_at = NOW() WHERE discord_id = $1",
      [discordId, wallet, chain]
    );
  } else {
    await pool.query(
      "UPDATE users SET extra_wallets = extra_wallets || jsonb_build_object($2::text, $3::text), updated_at = NOW() WHERE discord_id = $1",
      [discordId, chain, wallet]
    );
  }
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
  const candidates = await query<{ discord_id: string; discord_username: string }>(
    `SELECT u.discord_id, u.discord_username
       FROM users u
      WHERE u.auto_join_enabled = TRUE AND u.is_blacklisted = FALSE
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
    const wallet = await walletForChain(c.discord_id, chainFor(g.blockchain));
    if (!wallet) continue;
    const res = await upsertEntry(g, c.discord_id, member.user.username, wallet, ev, "AUTO_JOIN");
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
  return { ...posted, autoJoined, warnings: await unresolvedRoleWarnings(id) };
}

/** Required roles that don't match a role in the server would lock everyone out. */
async function unresolvedRoleWarnings(giveawayId: string): Promise<string[]> {
  const g = await getGiveaway(giveawayId);
  if (!g) return [];
  const rules = await loadTicketRules(g);
  return rules.requiredRoles
    .filter((r) => !/^\d{15,22}$/.test(r.roleId))
    .map((r) => `Required role "${r.name}" was not found in the server, so nobody can meet it.`);
}

export async function announceOutcome(client: Client, outcome: DrawOutcome) {
  const g = await getGiveaway(outcome.giveawayId);
  if (!g) return;
  await refreshGiveawayMessage(client, g.id);
  await runWinnerActions(client, g, outcome);
  const channelId = g.winner_channel_id || g.discord_channel_id;
  if (!channelId) return;
  try {
    const channel = await resolveChannel(client, channelId);
    const ids = [...new Set(outcome.winners.map((w) => w.discordId))];
    // Discord caps a message at 2000 characters and 100 explicit mentions, so large draws are split.
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += 70) chunks.push(ids.slice(i, i + 70));
    const mention = (list: string[]) => list.map((id) => `<@${id}>`).join(" ");
    await channel.send({
      content: chunks[0] ? `🏆 Congratulations ${mention(chunks[0])}` : undefined,
      embeds: [buildWinnerEmbed(g, outcome)],
      allowedMentions: { users: chunks[0] ?? [] },
    });
    for (const chunk of chunks.slice(1)) {
      await channel.send({ content: mention(chunk), allowedMentions: { users: chunk } });
    }
    await pool.query("UPDATE giveaway_winners SET announced_at = NOW() WHERE giveaway_id = $1 AND is_active = TRUE", [g.id]);
  } catch (err) {
    console.error("[exquisite-bot] winner announcement failed:", err);
  }
}

/** Advanced options that act on winners. A failure here never undoes the draw. */
async function runWinnerActions(client: Client, g: GiveawayRow, outcome: DrawOutcome) {
  const options = g.advanced_options ?? {};
  const ids = [...new Set(outcome.winners.map((w) => w.discordId))];
  const skip = (what: string) => (err: unknown) => console.warn(`[exquisite-bot] ${what} skipped:`, (err as Error).message);

  if (options.winnerRoleId && ids.length) {
    try {
      const guild = await getGuild(client);
      const role = await guild.roles.fetch(options.winnerRoleId);
      const powerful = [
        PermissionFlagsBits.Administrator,
        PermissionFlagsBits.ManageGuild,
        PermissionFlagsBits.ManageRoles,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.BanMembers,
        PermissionFlagsBits.KickMembers,
      ];
      if (!role || !role.editable || powerful.some((p) => role.permissions.has(p))) {
        throw new Error("role missing, above the bot, or has moderator permissions");
      }
      for (const id of ids) {
        const member = await fetchLiveMember(guild, id);
        await member?.roles.add(role).catch(skip(`winner role for ${id}`));
      }
    } catch (err) {
      skip("winner role")(err);
    }
  }

  if (options.privateWinnerInfo) {
    for (const id of ids) {
      await client.users
        .send(id, { content: `You won **${g.title}**.\n${options.privateWinnerInfo}`.slice(0, 2000), allowedMentions: { parse: [] } })
        .catch(skip(`private info for ${id}`));
    }
  }

  if (options.sendWinnerSheet && options.cmDiscordId) {
    try {
      // The sheet holds wallet addresses, so it only ever goes to a team account.
      const team = await query(
        "SELECT 1 FROM users WHERE discord_id = $1 AND access_role IN ('CM', 'ADMIN')",
        [options.cmDiscordId]
      );
      if (!config.adminDiscordIds.includes(options.cmDiscordId) && !team.length) {
        throw new Error("recipient is not a CM or Admin");
      }
      const cell = (v: unknown) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const rows = outcome.winners.map((w) =>
        [w.discordUsername, w.discordId, w.walletAddress, w.allocation, w.tickets].map(cell).join(",")
      );
      const csv = ["Discord Username,Discord ID,Wallet,Allocation,Tickets", ...rows].join("\n");
      await client.users.send(options.cmDiscordId, {
        content: `Winner sheet for **${g.title}**`,
        files: [new AttachmentBuilder(Buffer.from(csv), { name: "winners.csv" })],
      });
    } catch (err) {
      skip("winner sheet")(err);
    }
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
