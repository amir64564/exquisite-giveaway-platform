/**
 * Role gate + ticket multiplier math (pure, unit-testable) and live guild role sync.
 */
import type { Client, Guild, GuildMember, PartialGuildMember } from "discord.js";
import { Events } from "discord.js";
import { config } from "./config.js";
import { pool, query } from "./db.js";

export type RequiredRoleMode = "ALL" | "ANY";
export type MultiplierMode = "STACKING" | "HIGHEST_ONLY";

export interface RoleRef {
  roleId: string;
  name: string;
}

export interface RoleMultiplier extends RoleRef {
  bonus: number;
}

export interface TicketRules {
  baseTickets: number;
  requiredRoles: RoleRef[];
  requiredRoleMode: RequiredRoleMode;
  roleMultipliers: RoleMultiplier[];
  multiplierMode: MultiplierMode;
  maxTickets: number | null;
}

export interface MemberState {
  inGuild: boolean;
  isBlacklisted: boolean;
  roleIds: string[];
}

export interface TicketEvaluation {
  eligible: boolean;
  /** Human readable reasons when not eligible. */
  reasons: string[];
  missingRoles: RoleRef[];
  baseTickets: number;
  bonusTickets: number;
  totalTickets: number;
  uncappedTotal: number;
  capped: boolean;
  matchedRoles: RoleMultiplier[];
}

/**
 * Hard gate:
 *  - must be in the server, not blacklisted
 *  - required roles: ALL => every required role; ANY => at least one required role
 * Tickets:
 *  - STACKING: base + sum of bonuses of every matching role
 *  - HIGHEST_ONLY: base + the single highest matching role bonus
 *  - optional maxTickets cap
 */
export function evaluateMember(member: MemberState, rules: TicketRules): TicketEvaluation {
  const owned = new Set(member.roleIds);
  const required = rules.requiredRoles ?? [];
  const reasons: string[] = [];
  let missingRoles: RoleRef[] = [];

  if (!member.inGuild) reasons.push("You are not a member of the EXQUISITE Discord server.");
  if (member.isBlacklisted) reasons.push("Your account is blacklisted from EXQUISITE giveaways.");

  if (required.length > 0) {
    if (rules.requiredRoleMode === "ANY") {
      const hasAny = required.some((r) => owned.has(r.roleId));
      if (!hasAny) {
        missingRoles = required;
        reasons.push(`Requires at least ONE of these roles: ${required.map((r) => r.name).join(", ")}`);
      }
    } else {
      missingRoles = required.filter((r) => !owned.has(r.roleId));
      if (missingRoles.length > 0) {
        reasons.push(`Missing required role${missingRoles.length > 1 ? "s" : ""}: ${missingRoles.map((r) => r.name).join(", ")}`);
      }
    }
  }

  const matchedRoles = (rules.roleMultipliers ?? []).filter((m) => owned.has(m.roleId) && m.bonus > 0);
  const base = Math.max(1, Math.floor(rules.baseTickets || 1));
  let bonus = 0;
  let applied: RoleMultiplier[] = matchedRoles;
  if (rules.multiplierMode === "HIGHEST_ONLY") {
    const best = matchedRoles.reduce<RoleMultiplier | null>((acc, m) => (!acc || m.bonus > acc.bonus ? m : acc), null);
    bonus = best ? best.bonus : 0;
    applied = best ? [best] : [];
  } else {
    bonus = matchedRoles.reduce((sum, m) => sum + m.bonus, 0);
  }

  const uncappedTotal = base + bonus;
  const cap = rules.maxTickets && rules.maxTickets >= 1 ? rules.maxTickets : null;
  const capped = cap !== null && uncappedTotal > cap;
  const eligible = reasons.length === 0;
  const totalTickets = eligible ? (capped && cap !== null ? cap : uncappedTotal) : 0;

  return {
    eligible,
    reasons,
    missingRoles,
    baseTickets: base,
    bonusTickets: eligible ? Math.max(0, totalTickets - base) : bonus,
    totalTickets,
    uncappedTotal,
    capped,
    matchedRoles: applied,
  };
}

// ---------------------------------------------------------------------------
// DB-backed rule loading
// ---------------------------------------------------------------------------

export interface GiveawayRow {
  id: string;
  external_id: string | null;
  slug: string;
  title: string;
  partner: string;
  description: string;
  prize_summary: string;
  spots: number;
  status: "UPCOMING" | "LIVE" | "PAUSED" | "COMPLETED";
  starts_at: Date;
  ends_at: Date;
  base_tickets: number;
  max_tickets_cap: number | null;
  max_tickets: number | null;
  allow_auto_join: boolean;
  discord_channel_id: string | null;
  discord_message_id: string | null;
  required_role_mode: RequiredRoleMode;
  multiplier_mode: MultiplierMode;
  auto_draw: boolean;
  draw_mode: "AUTOMATIC" | "MANUAL";
  audit_hash: string | null;
  spot_type: string;
  required_roles: RoleRef[];
  role_multipliers: RoleMultiplier[];
  drawn_at: Date | null;
  blockchain: string | null;
  allocations: Allocation[] | null;
  x_requirements: XRequirements | null;
  ping_role_id: string | null;
  winner_channel_id: string | null;
  advanced_options: AdvancedOptions | null;
  banner_url: string | null;
  image_url: string | null;
}

export interface Allocation {
  label: string;
  spots: number;
}

export interface XRequirements {
  followHandles?: string[];
  tweetUrl?: string;
  likeTweet?: boolean;
  repostTweet?: boolean;
  requireXAccount?: boolean;
  blueVerified?: boolean;
  minFollowers?: number;
}

export interface AdvancedOptions {
  serverName?: string;
  everyoneWins?: boolean;
  multipleAllocations?: boolean;
  excludeTeam?: boolean;
  winnerRoleId?: string;
  discordTasksOptional?: boolean;
  cmNote?: string;
  sendWinnerSheet?: boolean;
  cmDiscordId?: string;
  privateWinnerInfo?: string;
  publicNote?: string;
  privateEntryList?: boolean;
}

export async function getGiveaway(idOrExternal: string): Promise<GiveawayRow | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrExternal);
  const rows = await query<GiveawayRow>(
    isUuid
      ? "SELECT * FROM giveaways WHERE id::text = $1 OR external_id = $1 OR slug = $1 LIMIT 1"
      : "SELECT * FROM giveaways WHERE external_id = $1 OR slug = $1 LIMIT 1",
    [idOrExternal]
  );
  return rows[0] ?? null;
}

/** Build effective ticket rules for a giveaway (JSONB snapshot first, then relational rule tables). */
export async function loadTicketRules(g: GiveawayRow): Promise<TicketRules> {
  let required: RoleRef[] = Array.isArray(g.required_roles) ? g.required_roles : [];
  if (required.length === 0) {
    required = await query<RoleRef>(
      `SELECT grr.role_id AS "roleId", COALESCE(dr.name, grr.role_id) AS name
         FROM giveaway_role_rules grr LEFT JOIN discord_roles dr ON dr.role_id = grr.role_id
        WHERE grr.giveaway_id = $1 AND grr.is_mandatory = TRUE`,
      [g.id]
    );
  }

  let multipliers: RoleMultiplier[] = Array.isArray(g.role_multipliers) ? g.role_multipliers : [];
  if (multipliers.length === 0) {
    multipliers = await query<RoleMultiplier>(
      `SELECT rtr.role_id AS "roleId", COALESCE(dr.name, rtr.role_id) AS name,
              COALESCE(grr.ticket_bonus_override, rtr.ticket_bonus) AS bonus
         FROM role_ticket_rules rtr
         LEFT JOIN discord_roles dr ON dr.role_id = rtr.role_id
         LEFT JOIN giveaway_role_rules grr ON grr.role_id = rtr.role_id AND grr.giveaway_id = $1
        WHERE COALESCE(grr.ticket_bonus_override, rtr.ticket_bonus) > 0`,
      [g.id]
    );
  }
  multipliers = multipliers.map((m) => ({ ...m, bonus: Number(m.bonus) || 0 }));

  // Website demo role ids (e.g. "role-verified") are mapped to real Discord snowflake ids by role name.
  const unresolved = [...required, ...multipliers].filter((r) => !/^\d{15,22}$/.test(r.roleId));
  if (unresolved.length > 0) {
    const names = [...new Set(unresolved.map((r) => r.name.toLowerCase()))];
    const found = await query<{ role_id: string; name: string }>(
      "SELECT role_id, name FROM discord_roles WHERE LOWER(name) = ANY($1::text[])",
      [names]
    );
    const byName = new Map(found.map((f) => [f.name.toLowerCase(), f.role_id]));
    const resolve = <T extends RoleRef>(r: T): T =>
      /^\d{15,22}$/.test(r.roleId) ? r : { ...r, roleId: byName.get(r.name.toLowerCase()) ?? r.roleId };
    required = required.map(resolve);
    multipliers = multipliers.map(resolve);
  }

  return {
    baseTickets: g.base_tickets ?? 1,
    requiredRoles: required,
    requiredRoleMode: g.required_role_mode === "ANY" ? "ANY" : "ALL",
    roleMultipliers: multipliers,
    multiplierMode: g.multiplier_mode === "HIGHEST_ONLY" ? "HIGHEST_ONLY" : "STACKING",
    maxTickets: g.max_tickets ?? g.max_tickets_cap ?? null,
  };
}

export async function isBlacklisted(discordId: string): Promise<boolean> {
  const rows = await query<{ is_blacklisted: boolean }>("SELECT is_blacklisted FROM users WHERE discord_id = $1", [discordId]);
  return rows[0]?.is_blacklisted === true;
}

// ---------------------------------------------------------------------------
// Guild sync
// ---------------------------------------------------------------------------

export async function syncGuildRoles(guild: Guild): Promise<number> {
  const roles = await guild.roles.fetch();
  let n = 0;
  for (const [, role] of roles) {
    if (role.id === guild.id) continue;
    await pool.query(
      `INSERT INTO discord_roles (role_id, guild_id, name, color_hex, position, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (role_id)
       DO UPDATE SET name = EXCLUDED.name, color_hex = EXCLUDED.color_hex, position = EXCLUDED.position, updated_at = NOW()`,
      [role.id, guild.id, role.name, role.hexColor || "#9aa08e", role.position]
    );
    n++;
  }
  return n;
}

export async function syncMemberRoles(discordId: string, username: string, roleIds: string[], nickname?: string | null) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query(
      `INSERT INTO guild_members (discord_id, guild_id, username, nickname, in_guild, last_synced_at)
       VALUES ($1, $2, $3, $4, TRUE, NOW())
       ON CONFLICT (discord_id)
       DO UPDATE SET username = EXCLUDED.username, nickname = EXCLUDED.nickname, in_guild = TRUE, last_synced_at = NOW()`,
      [discordId, config.guildId, username, nickname ?? null]
    );
    // Ensure referenced roles exist (role may have been created after startup sync)
    if (roleIds.length > 0) {
      await db.query(
        `INSERT INTO discord_roles (role_id, guild_id, name)
         SELECT unnest($1::text[]), $2, 'Unknown role'
         ON CONFLICT (role_id) DO NOTHING`,
        [roleIds, config.guildId]
      );
    }
    await db.query("DELETE FROM member_roles WHERE discord_id = $1", [discordId]);
    for (const roleId of roleIds) {
      await db.query("INSERT INTO member_roles (discord_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [discordId, roleId]);
    }
    await db.query("COMMIT");
  } catch (err) {
    await db.query("ROLLBACK");
    console.error("[exquisite-bot] Role sync error:", err);
  } finally {
    db.release();
  }
}

export async function markMemberLeft(discordId: string) {
  await pool.query("UPDATE guild_members SET in_guild = FALSE, last_synced_at = NOW() WHERE discord_id = $1", [discordId]);
  await pool.query(
    `UPDATE giveaway_entries ge
        SET status = 'DISQUALIFIED', disqualification_reason = 'Left the Discord server', updated_at = NOW()
       FROM giveaways g
      WHERE ge.giveaway_id = g.id AND ge.discord_id = $1 AND ge.status = 'ELIGIBLE'
        AND g.status IN ('LIVE', 'PAUSED', 'UPCOMING')`,
    [discordId]
  );
}

/** Live-fetch a member from Discord; returns null when the user is not in the guild. */
export async function fetchLiveMember(guild: Guild, discordId: string): Promise<GuildMember | null> {
  try {
    return await guild.members.fetch({ user: discordId, force: true });
  } catch {
    return null;
  }
}

export function memberRoleIds(member: GuildMember | PartialGuildMember): string[] {
  return [...member.roles.cache.keys()].filter((id) => id !== member.guild.id);
}

export type MemberChangeHandler = (discordId: string) => Promise<void>;

export function registerRoleSyncListeners(client: Client, onMemberChanged?: MemberChangeHandler) {
  client.on(Events.GuildMemberAdd, async (member) => {
    if (member.guild.id !== config.guildId || member.user.bot) return;
    await syncMemberRoles(member.id, member.user.username, memberRoleIds(member), member.nickname);
  });

  client.on(Events.GuildMemberUpdate, async (_oldMember, newMember) => {
    if (newMember.guild.id !== config.guildId || newMember.user.bot) return;
    await syncMemberRoles(newMember.id, newMember.user.username, memberRoleIds(newMember), newMember.nickname);
    if (onMemberChanged) await onMemberChanged(newMember.id).catch((e) => console.error("[exquisite-bot] recalc error", e));
  });

  client.on(Events.GuildMemberRemove, async (member) => {
    if (member.guild.id !== config.guildId) return;
    await markMemberLeft(member.id);
  });

  client.on(Events.GuildRoleUpdate, async (_o, role) => {
    if (role.guild.id === config.guildId) await syncGuildRoles(role.guild);
  });
  client.on(Events.GuildRoleCreate, async (role) => {
    if (role.guild.id === config.guildId) await syncGuildRoles(role.guild);
  });
}
