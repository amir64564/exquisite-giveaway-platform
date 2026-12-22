/**
 * Cryptographically fair weighted draw (CSPRNG, without replacement) + draw orchestration
 * with draw-time live Discord re-verification and SHA-256 audit hash.
 */
import { createHash, randomInt } from "node:crypto";
import type { Guild } from "discord.js";
import { config } from "./config.js";
import { audit, pool, query, withTransaction } from "./db.js";
import {
  evaluateMember,
  fetchLiveMember,
  getGiveaway,
  isBlacklisted,
  loadTicketRules,
  memberRoleIds,
  type GiveawayRow,
} from "./roles.js";

export interface WeightedCandidate {
  discordId: string;
  tickets: number;
}

/** Uniform CSPRNG integer in [0, maxExclusive) using Node crypto.randomInt (rejection-sampled internally). */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) throw new Error("maxExclusive must be a positive integer");
  return randomInt(maxExclusive);
}

/**
 * Weighted random selection without replacement: probability proportional to tickets,
 * and a user can never be picked twice.
 */
export function weightedDrawWithoutReplacement<T extends WeightedCandidate>(candidates: T[], winnerCount: number): T[] {
  const poolArr = candidates.filter((c) => c.tickets > 0).map((c) => ({ ...c }));
  const winners: T[] = [];
  const target = Math.min(Math.max(0, winnerCount), poolArr.length);
  for (let i = 0; i < target; i++) {
    const total = poolArr.reduce((s, c) => s + c.tickets, 0);
    if (total <= 0) break;
    let roll = secureRandomInt(total);
    let idx = poolArr.length - 1;
    for (let j = 0; j < poolArr.length; j++) {
      if (roll < poolArr[j].tickets) {
        idx = j;
        break;
      }
      roll -= poolArr[j].tickets;
    }
    winners.push(poolArr[idx]);
    poolArr.splice(idx, 1);
  }
  return winners;
}

/** SHA-256 over (giveawayId | sorted eligible pool & weights | timestamp | winnerIds). */
export function computeAuditHash(
  giveawayId: string,
  eligiblePool: WeightedCandidate[],
  timestampIso: string,
  winnerIds: string[]
): string {
  const poolStr = [...eligiblePool]
    .sort((a, b) => a.discordId.localeCompare(b.discordId))
    .map((c) => `${c.discordId}:${c.tickets}`)
    .join(",");
  const payload = `${giveawayId}|${poolStr}|${timestampIso}|${winnerIds.join(",")}`;
  return createHash("sha256").update(payload).digest("hex");
}

export interface DrawWinner {
  discordId: string;
  discordUsername: string | null;
  walletAddress: string | null;
  tickets: number;
  allocation?: string | null;
}

/**
 * Picks winners and labels them by allocation tier.
 * Without multiple allocations a user wins at most once across all tiers.
 */
export function drawByAllocation<T extends WeightedCandidate>(
  candidates: T[],
  spots: number,
  allocations: { label: string; spots: number }[],
  options: { everyoneWins?: boolean; multipleAllocations?: boolean } = {}
): (T & { allocation: string | null })[] {
  if (options.everyoneWins) {
    return weightedDrawWithoutReplacement(candidates, candidates.length).map((c) => ({ ...c, allocation: null }));
  }
  const tiers = allocations.filter((a) => a.spots > 0);
  if (!tiers.length) {
    return weightedDrawWithoutReplacement(candidates, spots).map((c) => ({ ...c, allocation: null }));
  }
  let pool = [...candidates];
  return tiers.flatMap((tier) => {
    const picked = weightedDrawWithoutReplacement(pool, tier.spots);
    if (!options.multipleAllocations) {
      const won = new Set(picked.map((p) => p.discordId));
      pool = pool.filter((c) => !won.has(c.discordId));
    }
    return picked.map((c) => ({ ...c, allocation: tier.label }));
  });
}

export interface DrawOutcome {
  giveawayId: string;
  giveawayTitle: string;
  mode: "AUTOMATIC" | "MANUAL" | "REROLL";
  winners: DrawWinner[];
  eligibleCount: number;
  totalTicketPool: number;
  disqualified: { discordId: string; discordUsername: string | null; reason: string }[];
  auditHash: string;
  drawnAt: string;
  spots: number;
}

interface EntryRow {
  discord_id: string;
  discord_username: string | null;
  wallet_address: string | null;
  total_tickets: number;
}

/**
 * Re-verify every entrant live against Discord and recompute tickets.
 * Returns verified eligible pool (with fresh ticket counts) and disqualifications.
 */
export async function reverifyEntrants(guild: Guild | null, g: GiveawayRow) {
  const rules = await loadTicketRules(g);
  const entries = await query<EntryRow>(
    "SELECT discord_id, discord_username, wallet_address, total_tickets FROM giveaway_entries WHERE giveaway_id = $1",
    [g.id]
  );
  const eligible: (WeightedCandidate & { username: string | null; wallet: string | null })[] = [];
  const disqualified: { discordId: string; discordUsername: string | null; reason: string }[] = [];

  for (const e of entries) {
    let reason: string | null = null;
    let tickets = e.total_tickets;
    let username = e.discord_username;

    if (await isBlacklisted(e.discord_id)) {
      reason = "Blacklisted";
    } else if (guild) {
      const member = await fetchLiveMember(guild, e.discord_id);
      if (!member) {
        reason = "Left the Discord server";
      } else {
        username = member.user.username;
        const ev = evaluateMember(
          { inGuild: true, isBlacklisted: false, roleIds: memberRoleIds(member) },
          rules
        );
        if (!ev.eligible) reason = ev.reasons.join("; ") || "Lost required roles";
        else tickets = ev.totalTickets;
      }
    } else {
      // No Discord connection (offline tooling): use the bot-synced membership + role tables.
      const gm = await query<{ in_guild: boolean }>("SELECT in_guild FROM guild_members WHERE discord_id = $1", [e.discord_id]);
      const inGuild = gm[0] ? gm[0].in_guild !== false : true;
      const roleRows = await query<{ role_id: string }>("SELECT role_id FROM member_roles WHERE discord_id = $1", [e.discord_id]);
      const ev = evaluateMember({ inGuild, isBlacklisted: false, roleIds: roleRows.map((r) => r.role_id) }, rules);
      if (!ev.eligible) reason = ev.reasons.join("; ") || "Lost required roles";
      else tickets = ev.totalTickets;
    }

    if (!e.wallet_address && !reason) reason = "No public wallet saved";

    if (reason) {
      disqualified.push({ discordId: e.discord_id, discordUsername: username, reason });
      await pool.query(
        "UPDATE giveaway_entries SET status = 'DISQUALIFIED', disqualification_reason = $3, updated_at = NOW() WHERE giveaway_id = $1 AND discord_id = $2",
        [g.id, e.discord_id, reason]
      );
    } else {
      eligible.push({ discordId: e.discord_id, tickets, username, wallet: e.wallet_address });
      await pool.query(
        "UPDATE giveaway_entries SET status = 'ELIGIBLE', disqualification_reason = NULL, total_tickets = $3, discord_username = COALESCE($4, discord_username), updated_at = NOW() WHERE giveaway_id = $1 AND discord_id = $2",
        [g.id, e.discord_id, tickets, username]
      );
    }
  }
  return { eligible, disqualified };
}

export async function runGiveawayDraw(
  guild: Guild | null,
  giveawayIdOrExternal: string,
  opts: { mode: "AUTOMATIC" | "MANUAL" | "REROLL"; executedBy?: string; winnerCount?: number }
): Promise<DrawOutcome> {
  const g = await getGiveaway(giveawayIdOrExternal);
  if (!g) throw new Error(`Giveaway not found: ${giveawayIdOrExternal}`);

  const { eligible, disqualified } = await reverifyEntrants(guild, g);

  // Previous winners: excluded from rerolls; kept if mode is not reroll and already drawn -> refuse double draw.
  const previous = await query<{ discord_id: string }>(
    "SELECT discord_id FROM giveaway_winners WHERE giveaway_id = $1",
    [g.id]
  );
  const previousIds = new Set(previous.map((p) => p.discord_id));
  const activePrev = await query<{ c: string }>(
    "SELECT COUNT(*)::text AS c FROM giveaway_winners WHERE giveaway_id = $1 AND is_active = TRUE",
    [g.id]
  );
  if (opts.mode !== "REROLL" && Number(activePrev[0]?.c ?? 0) > 0) {
    throw new Error("This giveaway already has winners. Use reroll to replace them.");
  }

  const options = g.advanced_options ?? {};
  const teamIds = new Set<string>();
  if (options.excludeTeam) {
    const team = await query<{ discord_id: string }>("SELECT discord_id FROM users WHERE access_role IN ('CM', 'ADMIN')");
    for (const id of [...team.map((t) => t.discord_id), ...config.adminDiscordIds]) teamIds.add(id);
  }
  const candidates = eligible.filter((c) => !previousIds.has(c.discordId) && !teamIds.has(c.discordId));
  const count = Math.max(1, opts.winnerCount ?? g.spots);
  const picked = drawByAllocation(candidates, count, opts.winnerCount ? [] : g.allocations ?? [], options);
  const drawnAt = new Date().toISOString();
  const auditHash = computeAuditHash(g.id, candidates, drawnAt, picked.map((p) => p.discordId));

  await withTransaction(async (client) => {
    if (opts.mode === "REROLL") {
      await client.query("UPDATE giveaway_winners SET is_active = FALSE WHERE giveaway_id = $1 AND is_active = TRUE", [g.id]);
    }
    const draw = await client.query<{ id: string }>(
      `INSERT INTO giveaway_draws (giveaway_id, selection_mode, executed_by, eligible_count, disqualified_count,
          disqualified_reasons, pool_snapshot, total_ticket_pool, winners_count, audit_hash, drawn_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11) RETURNING id`,
      [
        g.id,
        opts.mode,
        opts.executedBy ?? "system",
        candidates.length,
        disqualified.length,
        JSON.stringify(disqualified),
        JSON.stringify(candidates.map((c) => ({ discordId: c.discordId, tickets: c.tickets }))),
        candidates.reduce((s, c) => s + c.tickets, 0),
        picked.length,
        auditHash,
        drawnAt,
      ]
    );
    for (const w of picked) {
      await client.query(
        `INSERT INTO giveaway_winners (giveaway_id, draw_id, discord_id, discord_username, wallet_address, tickets_at_draw, selection_mode, audit_hash, allocation)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [g.id, draw.rows[0].id, w.discordId, w.username, w.wallet, w.tickets, opts.mode, auditHash, w.allocation]
      );
    }
    await client.query(
      "UPDATE giveaways SET status = 'COMPLETED', audit_hash = $2, draw_mode = $3, drawn_at = $4, updated_at = NOW() WHERE id = $1",
      [g.id, auditHash, opts.mode === "MANUAL" ? "MANUAL" : "AUTOMATIC", drawnAt]
    );
  });

  await audit(opts.executedBy ?? "system", `DISCORD_DRAW_${opts.mode}`, g.title, `${picked.length} winner(s), ${candidates.length} eligible, ${disqualified.length} disqualified, audit ${auditHash.slice(0, 12)}`);

  return {
    giveawayId: g.id,
    giveawayTitle: g.title,
    mode: opts.mode,
    winners: picked.map((p) => ({ discordId: p.discordId, discordUsername: p.username, walletAddress: p.wallet, tickets: p.tickets, allocation: p.allocation })),
    eligibleCount: candidates.length,
    totalTicketPool: candidates.reduce((s, c) => s + c.tickets, 0),
    disqualified,
    auditHash,
    drawnAt,
    spots: g.spots,
  };
}
