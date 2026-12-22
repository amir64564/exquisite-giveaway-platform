/**
 * Server-side Website -> Discord Bot bridge.
 * 1. Tries the bot's internal HTTP API (instant dispatch, authenticated with BOT_INTERNAL_SECRET).
 * 2. Falls back to inserting a row into bot_jobs (bot polls every 5s) when DATABASE_URL is set.
 * 3. Otherwise returns a graceful DEMO response (local demo mode without bot/DB).
 * Never exposes BOT_INTERNAL_SECRET to the browser.
 */

export type BotAction = "publish" | "update" | "draw" | "reroll";

const ENDPOINTS: Record<BotAction, string> = {
  publish: "/internal/publish-giveaway",
  update: "/internal/update-giveaway",
  draw: "/internal/draw-giveaway",
  reroll: "/internal/reroll-giveaway",
};

const JOB_TYPES: Record<BotAction, string> = {
  publish: "PUBLISH_GIVEAWAY",
  update: "UPDATE_GIVEAWAY",
  draw: "DRAW_GIVEAWAY",
  reroll: "REROLL_GIVEAWAY",
};

export interface BridgeResult {
  ok: boolean;
  mode: "bot" | "queued" | "demo";
  action: BotAction;
  message: string;
  result?: unknown;
}

async function callBot(action: BotAction, body: unknown): Promise<BridgeResult | null> {
  const base = process.env.BOT_INTERNAL_URL;
  const secret = process.env.BOT_INTERNAL_SECRET;
  if (!base || !secret) return null;
  try {
    const res = await fetch(`${base.replace(/\/+$/, "")}${ENDPOINTS[action]}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-bot-secret": secret },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.ok && json.ok !== false) {
      const warnings = Array.isArray(json.warnings) ? json.warnings.join(" ") : "";
      const message = `Dispatched to Discord bot instantly.${warnings ? ` Warning: ${warnings}` : ""}`;
      return { ok: true, mode: "bot", action, message, result: json };
    }
    return {
      ok: false,
      mode: "bot",
      action,
      message: `Bot responded ${res.status}: ${String(json.error ?? "unknown error")}`,
      result: json,
    };
  } catch (err) {
    console.warn("[bot-bridge] bot HTTP unreachable, falling back:", (err as Error).message);
    return null;
  }
}

async function enqueue(action: BotAction, body: Record<string, unknown>): Promise<BridgeResult | null> {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  try {
    const pg = await import("pg");
    const client = new pg.default.Client({ connectionString: url });
    await client.connect();
    try {
      const giveaway = (body.giveaway ?? {}) as Record<string, unknown>;
      let giveawayId: string | null = null;
      const ref = (body.giveawayId ?? giveaway.id) as string | undefined;
      if (ref) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
        const found = await client.query<{ id: string }>(
          isUuid
            ? "SELECT id FROM giveaways WHERE id = $1::uuid OR external_id = $1 LIMIT 1"
            : "SELECT id FROM giveaways WHERE external_id = $1 OR slug = $1 LIMIT 1",
          [ref]
        );
        giveawayId = found.rows[0]?.id ?? null;
      }
      const job = await client.query<{ id: string }>(
        "INSERT INTO bot_jobs (job_type, giveaway_id, payload, created_by) VALUES ($1, $2, $3::jsonb, $4) RETURNING id",
        [JOB_TYPES[action], giveawayId, JSON.stringify(body), "website"]
      );
      return {
        ok: true,
        mode: "queued",
        action,
        message: "Queued for the Discord bot (picked up within ~5 seconds).",
        result: { jobId: job.rows[0]?.id },
      };
    } finally {
      await client.end();
    }
  } catch (err) {
    console.warn("[bot-bridge] DB queue unavailable:", (err as Error).message);
    return null;
  }
}

export interface GuildMeta {
  name: string;
  channels: { id: string; name: string }[];
  roles: { id: string; name: string }[];
}

/** Channels and roles of the configured server, or null when the bot can't be reached. */
export async function fetchGuildMeta(): Promise<GuildMeta | null> {
  const base = process.env.BOT_INTERNAL_URL;
  const secret = process.env.BOT_INTERNAL_SECRET;
  if (!base || !secret) return null;
  try {
    const res = await fetch(`${base.replace(/\/+$/, "")}/internal/guild-meta`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-bot-secret": secret },
      body: "{}",
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    return res.ok ? ((await res.json()) as GuildMeta) : null;
  } catch {
    return null;
  }
}

export async function dispatchToBot(action: BotAction, body: Record<string, unknown>): Promise<BridgeResult> {
  const direct = await callBot(action, body);
  if (direct?.ok) return direct;
  const queued = await enqueue(action, body);
  if (queued) return queued;
  if (direct) return direct;
  return {
    ok: true,
    mode: "demo",
    action,
    message:
      "Demo mode: Discord bot is not connected (BOT_INTERNAL_URL / BOT_INTERNAL_SECRET or DATABASE_URL not set). Settings saved locally; live Discord posting will run once the bot is configured.",
  };
}
