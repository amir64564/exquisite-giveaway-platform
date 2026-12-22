/** PostgreSQL pool + typed query helpers + giveaway upsert shared by HTTP + job queue. */
import pg from "pg";
import { config } from "./config.js";
import type { AdvancedOptions, Allocation, MultiplierMode, RequiredRoleMode, RoleMultiplier, RoleRef, XRequirements } from "./roles.js";

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

pool.on("error", (err) => console.error("[exquisite-bot] PG pool error:", err));

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const res = await pool.query<T>(text, params);
  return res.rows;
}

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export interface GiveawayUpsertInput {
  /** Website id (e.g. "gw-01") or DB uuid. */
  id?: string;
  externalId?: string;
  slug?: string;
  title: string;
  partner?: string;
  description?: string;
  prizeSummary?: string;
  spots?: number;
  spotType?: string;
  status?: "UPCOMING" | "LIVE" | "PAUSED" | "COMPLETED";
  startsAt?: string;
  endsAt?: string;
  baseTickets?: number;
  maxTickets?: number | null;
  allowAutoJoin?: boolean;
  discordChannelId?: string | null;
  requiredRoleMode?: RequiredRoleMode;
  multiplierMode?: MultiplierMode;
  autoDraw?: boolean;
  drawMode?: "AUTOMATIC" | "MANUAL";
  requiredRoles?: RoleRef[];
  roleMultipliers?: RoleMultiplier[];
  blockchain?: string;
  allocations?: Allocation[];
  xRequirements?: XRequirements;
  pingRoleId?: string | null;
  winnerChannelId?: string | null;
  advancedOptions?: AdvancedOptions;
  bannerUrl?: string | null;
  imageUrl?: string | null;
}

/** Wizard columns. Only the fields present on the input are written, so older payloads leave them untouched. */
async function saveExtras(id: string, input: GiveawayUpsertInput) {
  const columns: [keyof GiveawayUpsertInput, string][] = [
    ["blockchain", "blockchain"],
    ["allocations", "allocations"],
    ["xRequirements", "x_requirements"],
    ["pingRoleId", "ping_role_id"],
    ["winnerChannelId", "winner_channel_id"],
    ["advancedOptions", "advanced_options"],
    ["bannerUrl", "banner_url"],
    ["imageUrl", "image_url"],
  ];
  const set: string[] = [];
  const values: unknown[] = [id];
  for (const [key, column] of columns) {
    const value = input[key];
    if (value === undefined) continue;
    values.push(value !== null && typeof value === "object" ? JSON.stringify(value) : value);
    set.push(`${column} = $${values.length}`);
  }
  if (set.length) await pool.query(`UPDATE giveaways SET ${set.join(", ")} WHERE id = $1`, values);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "giveaway";
}

/**
 * Upsert a giveaway coming from the website. Matches by DB uuid, external_id or slug.
 * Returns the DB uuid.
 */
export async function upsertGiveaway(input: GiveawayUpsertInput): Promise<string> {
  const ext = input.externalId ?? (input.id && !UUID_RE.test(input.id) ? input.id : null);
  const uuid = input.id && UUID_RE.test(input.id) ? input.id : null;
  const slug = input.slug || `${slugify(input.title)}-${(ext ?? uuid ?? Date.now().toString(36)).toString().slice(-8)}`;

  const existing = await query<{ id: string }>(
    `SELECT id FROM giveaways
      WHERE ($1::uuid IS NOT NULL AND id = $1::uuid)
         OR ($2::text IS NOT NULL AND external_id = $2::text)
         OR (slug = $3 AND (external_id IS NULL OR $2::text IS NULL))
      LIMIT 1`,
    [uuid, ext, slug]
  );
  const has = (k: keyof GiveawayUpsertInput) => Object.prototype.hasOwnProperty.call(input, k) && input[k] !== undefined;

  const requiredRoles = JSON.stringify(input.requiredRoles ?? []);
  const roleMultipliers = JSON.stringify(input.roleMultipliers ?? []);
  const status = input.status ?? "LIVE";
  const startsAt = input.startsAt ?? new Date().toISOString();
  const endsAt = input.endsAt ?? new Date(Date.now() + 3 * 86400_000).toISOString();

  if (existing[0]) {
    await pool.query(
      `UPDATE giveaways SET
          external_id = COALESCE($2, external_id),
          title = $3,
          partner = COALESCE($4, partner),
          description = COALESCE($5, description),
          prize_summary = COALESCE($6, prize_summary),
          spots = COALESCE($7, spots),
          spot_type = COALESCE($8, spot_type),
          status = $9,
          starts_at = $10,
          ends_at = $11,
          base_tickets = COALESCE($12, base_tickets),
          max_tickets = CASE WHEN $22::boolean THEN $13 ELSE max_tickets END,
          allow_auto_join = COALESCE($14, allow_auto_join),
          discord_channel_id = COALESCE($15, discord_channel_id),
          required_role_mode = COALESCE($16, required_role_mode),
          multiplier_mode = COALESCE($17, multiplier_mode),
          auto_draw = COALESCE($18, auto_draw),
          draw_mode = COALESCE($19, draw_mode),
          required_roles = CASE WHEN $20::jsonb = '[]'::jsonb THEN required_roles ELSE $20::jsonb END,
          role_multipliers = CASE WHEN $21::jsonb = '[]'::jsonb THEN role_multipliers ELSE $21::jsonb END,
          updated_at = NOW()
        WHERE id = $1`,
      [
        existing[0].id,
        ext,
        input.title,
        input.partner ?? null,
        input.description ?? null,
        input.prizeSummary ?? null,
        input.spots ?? null,
        input.spotType ?? null,
        status,
        startsAt,
        endsAt,
        input.baseTickets ?? null,
        input.maxTickets ?? null,
        input.allowAutoJoin ?? null,
        input.discordChannelId ?? null,
        input.requiredRoleMode ?? null,
        input.multiplierMode ?? null,
        input.autoDraw ?? null,
        input.drawMode ?? null,
        requiredRoles,
        roleMultipliers,
        has("maxTickets"),
      ]
    );
    await saveExtras(existing[0].id, input);
    return existing[0].id;
  }

  const taken = await query("SELECT 1 FROM giveaways WHERE slug = $1", [slug]);

  const rows = await query<{ id: string }>(
    `INSERT INTO giveaways
       (external_id, slug, title, partner, description, prize_summary, spots, spot_type, status, starts_at, ends_at,
        base_tickets, max_tickets, allow_auto_join, discord_channel_id, required_role_mode, multiplier_mode,
        auto_draw, draw_mode, required_roles, role_multipliers)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20::jsonb, $21::jsonb)
     RETURNING id`,
    [
      ext,
      taken.length ? `${slug}-${Date.now().toString(36)}` : slug,
      input.title,
      input.partner ?? "EXQUISITE",
      input.description ?? "",
      input.prizeSummary ?? `${input.spots ?? 1}x Spots`,
      Math.max(1, input.spots ?? 1),
      input.spotType ?? "GTD",
      status,
      startsAt,
      endsAt,
      Math.max(1, input.baseTickets ?? 1),
      input.maxTickets ?? null,
      input.allowAutoJoin ?? true,
      input.discordChannelId ?? (config.defaultChannelId || null),
      input.requiredRoleMode ?? "ALL",
      input.multiplierMode ?? "STACKING",
      input.autoDraw ?? true,
      input.drawMode ?? "AUTOMATIC",
      requiredRoles,
      roleMultipliers,
    ]
  );
  await saveExtras(rows[0].id, input);
  return rows[0].id;
}

export async function enqueueJob(
  jobType: "PUBLISH_GIVEAWAY" | "UPDATE_GIVEAWAY" | "DRAW_GIVEAWAY" | "REROLL_GIVEAWAY" | "SYNC_ROLES",
  giveawayId: string | null,
  payload: Record<string, unknown>,
  createdBy = "website"
): Promise<string> {
  const rows = await query<{ id: string }>(
    "INSERT INTO bot_jobs (job_type, giveaway_id, payload, created_by) VALUES ($1, $2, $3::jsonb, $4) RETURNING id",
    [jobType, giveawayId, JSON.stringify(payload), createdBy]
  );
  return rows[0].id;
}

export async function audit(actor: string, action: string, target: string, details: string) {
  try {
    await pool.query("INSERT INTO audit_logs (actor, action, target, details) VALUES ($1, $2, $3, $4)", [
      actor,
      action,
      target,
      details,
    ]);
  } catch (err) {
    console.error("[exquisite-bot] audit log failed:", err);
  }
}
