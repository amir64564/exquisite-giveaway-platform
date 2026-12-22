/** Internal HTTP API for instant Website -> Bot dispatch (authenticated with x-bot-secret). */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { ChannelType, type Client } from "discord.js";
import { config } from "./config.js";
import { pool, upsertGiveaway, type GiveawayUpsertInput } from "./db.js";
import { getGiveaway } from "./roles.js";
import { handleDraw, handlePublish, refreshGiveawayMessage } from "./giveaways.js";

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function authorized(req: IncomingMessage): boolean {
  if (!config.internalSecret) return false; // refuse if no secret configured
  const got = String(req.headers["x-bot-secret"] ?? "");
  const a = Buffer.from(got);
  const b = Buffer.from(config.internalSecret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    // Uploaded banner and image travel as data URLs.
    if (size > 3_000_000) throw new Error("Payload too large");
    chunks.push(c as Buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

async function resolveGiveawayId(body: Record<string, unknown>): Promise<string | null> {
  const ref = (body.giveawayId ?? body.id) as string | undefined;
  if (ref) {
    const g = await getGiveaway(ref);
    if (g) return g.id;
  }
  if (body.giveaway && typeof body.giveaway === "object") {
    return upsertGiveaway(body.giveaway as GiveawayUpsertInput);
  }
  return null;
}

export function startInternalServer(client: Client) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://internal");
      if (req.method === "GET" && url.pathname === "/health") {
        let db = false;
        try {
          await pool.query("SELECT 1");
          db = true;
        } catch {
          db = false;
        }
        return send(res, 200, { ok: true, discordReady: client.isReady(), db, user: client.user?.tag ?? null });
      }
      if (!url.pathname.startsWith("/internal/")) return send(res, 404, { ok: false, error: "Not found" });
      if (!authorized(req)) return send(res, 401, { ok: false, error: "Unauthorized" });
      if (req.method !== "POST") return send(res, 405, { ok: false, error: "Method not allowed" });
      if (!client.isReady()) return send(res, 503, { ok: false, error: "Discord client not ready" });

      const body = await readJson(req);

      if (url.pathname === "/internal/guild-meta") {
        const guild = await client.guilds.fetch(config.guildId);
        const [channels, roles] = await Promise.all([guild.channels.fetch(), guild.roles.fetch()]);
        return send(res, 200, {
          ok: true,
          name: guild.name,
          channels: [...channels.values()].flatMap((c) =>
            c && (c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement) ? [{ id: c.id, name: c.name }] : []
          ),
          roles: [...roles.values()]
            .filter((r) => r.id !== guild.id)
            .sort((a, b) => b.position - a.position)
            .map((r) => ({ id: r.id, name: r.name })),
        });
      }

      if (url.pathname === "/internal/publish-giveaway") {
        const giveaway = (body.giveaway ?? body) as GiveawayUpsertInput & { channelId?: string };
        if (!giveaway.title && !(giveaway.id || body.giveawayId)) {
          return send(res, 400, { ok: false, error: "giveaway payload or giveawayId required" });
        }
        if (giveaway.title) {
          const result = await handlePublish(client, { ...giveaway, channelId: (body.channelId as string) ?? giveaway.channelId ?? giveaway.discordChannelId ?? null });
          return send(res, 200, { ok: true, ...result });
        }
        const id = await resolveGiveawayId(body);
        if (!id) return send(res, 404, { ok: false, error: "Giveaway not found" });
        const { publishGiveaway } = await import("./giveaways.js");
        const result = await publishGiveaway(client, id, (body.channelId as string) ?? null);
        return send(res, 200, { ok: true, ...result });
      }

      if (url.pathname === "/internal/update-giveaway") {
        const id = await resolveGiveawayId(body);
        if (!id) return send(res, 404, { ok: false, error: "Giveaway not found" });
        return send(res, 200, { ok: true, refreshed: await refreshGiveawayMessage(client, id) });
      }

      if (url.pathname === "/internal/draw-giveaway" || url.pathname === "/internal/reroll-giveaway") {
        const id = await resolveGiveawayId(body);
        if (!id) return send(res, 404, { ok: false, error: "Giveaway not found" });
        const mode = url.pathname.endsWith("reroll-giveaway") ? "REROLL" : body.mode === "MANUAL" ? "MANUAL" : "AUTOMATIC";
        const outcome = await handleDraw(client, id, mode, (body.executedBy as string) ?? "website", body.announce !== false);
        // Never return wallet addresses over this API response to the website UI by default
        return send(res, 200, {
          ok: true,
          ...outcome,
          winners: outcome.winners.map((w) => ({ discordId: w.discordId, discordUsername: w.discordUsername, tickets: w.tickets })),
        });
      }

      return send(res, 404, { ok: false, error: "Unknown internal endpoint" });
    } catch (err) {
      console.error("[exquisite-bot] internal API error:", err);
      return send(res, 500, { ok: false, error: (err as Error).message });
    }
  });
  server.listen(config.internalPort, "0.0.0.0", () => {
    console.log(`[exquisite-bot] Internal API listening on :${config.internalPort}`);
    if (!config.internalSecret) console.warn("[exquisite-bot] BOT_INTERNAL_SECRET not set: internal endpoints will reject all requests (DB job queue still works).");
  });
  return server;
}
