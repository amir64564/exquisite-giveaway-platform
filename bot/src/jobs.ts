/** Website <-> Bot bridge: bot_jobs queue processing, auto-draw scheduler, periodic embed refresh. */
import type { Client } from "discord.js";
import { config } from "./config.js";
import { pool, query, upsertGiveaway, type GiveawayUpsertInput } from "./db.js";
import { getGiveaway } from "./roles.js";
import { handleDraw, handlePublish, publishGiveaway, refreshGiveawayMessage } from "./giveaways.js";
import { syncGuildRoles } from "./roles.js";
import { getGuild } from "./giveaways.js";

interface JobRow {
  id: string;
  job_type: "PUBLISH_GIVEAWAY" | "UPDATE_GIVEAWAY" | "DRAW_GIVEAWAY" | "REROLL_GIVEAWAY" | "SYNC_ROLES";
  giveaway_id: string | null;
  payload: Record<string, unknown>;
  attempts: number;
}

export async function executeJob(client: Client, job: Pick<JobRow, "job_type" | "giveaway_id" | "payload">): Promise<unknown> {
  const p = job.payload ?? {};
  switch (job.job_type) {
    case "PUBLISH_GIVEAWAY": {
      if (p.giveaway && typeof p.giveaway === "object") {
        return handlePublish(client, { ...(p.giveaway as GiveawayUpsertInput), channelId: (p.channelId as string) ?? undefined });
      }
      if (!job.giveaway_id) throw new Error("PUBLISH_GIVEAWAY needs giveaway payload or giveaway_id");
      return publishGiveaway(client, job.giveaway_id, (p.channelId as string) ?? null);
    }
    case "UPDATE_GIVEAWAY": {
      let id = job.giveaway_id;
      if (p.giveaway && typeof p.giveaway === "object") id = await upsertGiveaway(p.giveaway as GiveawayUpsertInput);
      if (!id) throw new Error("UPDATE_GIVEAWAY needs giveaway_id");
      return { refreshed: await refreshGiveawayMessage(client, id) };
    }
    case "DRAW_GIVEAWAY": {
      if (!job.giveaway_id) throw new Error("DRAW_GIVEAWAY needs giveaway_id");
      const mode = p.mode === "MANUAL" ? "MANUAL" : "AUTOMATIC";
      return handleDraw(client, job.giveaway_id, mode, (p.executedBy as string) ?? "website-job");
    }
    case "REROLL_GIVEAWAY": {
      if (!job.giveaway_id) throw new Error("REROLL_GIVEAWAY needs giveaway_id");
      return handleDraw(client, job.giveaway_id, "REROLL", (p.executedBy as string) ?? "website-job");
    }
    case "SYNC_ROLES": {
      const guild = await getGuild(client);
      return { roles: await syncGuildRoles(guild) };
    }
  }
}

let processing = false;

export async function processPendingJobs(client: Client) {
  if (processing) return;
  processing = true;
  try {
    for (let i = 0; i < 10; i++) {
      const claimed = await query<JobRow>(
        `UPDATE bot_jobs SET status = 'PROCESSING', attempts = attempts + 1
          WHERE id = (
            SELECT id FROM bot_jobs WHERE status = 'PENDING' ORDER BY created_at
            FOR UPDATE SKIP LOCKED LIMIT 1
          )
          RETURNING id, job_type, giveaway_id, payload, attempts`
      );
      const job = claimed[0];
      if (!job) break;
      try {
        const result = await executeJob(client, job);
        await pool.query("UPDATE bot_jobs SET status = 'DONE', result = $2::jsonb, processed_at = NOW() WHERE id = $1", [
          job.id,
          JSON.stringify(result ?? {}),
        ]);
        console.log(`[exquisite-bot] job ${job.job_type} ${job.id} done`);
      } catch (err) {
        const msg = (err as Error).message;
        const retry = job.attempts < 3;
        await pool.query("UPDATE bot_jobs SET status = $2, last_error = $3, processed_at = NOW() WHERE id = $1", [
          job.id,
          retry ? "PENDING" : "FAILED",
          msg,
        ]);
        console.error(`[exquisite-bot] job ${job.job_type} ${job.id} failed${retry ? " (will retry)" : ""}: ${msg}`);
      }
    }
  } finally {
    processing = false;
  }
}

/** Draw giveaways whose end time passed and that have auto_draw enabled. */
export async function runAutoDraws(client: Client) {
  const due = await query<{ id: string; title: string }>(
    `SELECT id, title FROM giveaways
      WHERE auto_draw = TRUE AND draw_mode = 'AUTOMATIC' AND drawn_at IS NULL
        AND ends_at <= NOW() AND status IN ('LIVE', 'PAUSED')
        AND discord_message_id IS NOT NULL
      ORDER BY ends_at LIMIT 5`
  );
  for (const g of due) {
    try {
      const outcome = await handleDraw(client, g.id, "AUTOMATIC", "scheduler");
      console.log(`[exquisite-bot] auto-draw ${g.title}: ${outcome.winners.length} winner(s)`);
    } catch (err) {
      console.error(`[exquisite-bot] auto-draw failed for ${g.title}:`, (err as Error).message);
      // Avoid endless retries on a broken giveaway
      await pool.query("UPDATE giveaways SET drawn_at = NOW() WHERE id = $1 AND drawn_at IS NULL", [g.id]);
    }
  }

  // Close embeds of giveaways that ended but are manual-draw (state -> ENDED on embed)
  const endedManual = await query<{ id: string }>(
    `SELECT id FROM giveaways WHERE discord_message_id IS NOT NULL AND ends_at <= NOW()
        AND status IN ('LIVE', 'PAUSED') AND (auto_draw = FALSE OR draw_mode = 'MANUAL')`
  );
  for (const g of endedManual) await refreshGiveawayMessage(client, g.id);
}

export async function refreshLiveEmbeds(client: Client) {
  const live = await query<{ id: string }>(
    "SELECT id FROM giveaways WHERE discord_message_id IS NOT NULL AND status = 'LIVE' AND ends_at > NOW()"
  );
  for (const g of live) await refreshGiveawayMessage(client, g.id);
  void getGiveaway;
}

export function startSchedulers(client: Client) {
  const safe = (fn: () => Promise<void>, label: string) => () =>
    fn().catch((err) => console.error(`[exquisite-bot] ${label} error:`, err));
  setInterval(safe(() => processPendingJobs(client), "job poll"), config.jobPollMs);
  setInterval(safe(() => runAutoDraws(client), "auto-draw"), config.autoDrawCheckMs);
  setInterval(safe(() => refreshLiveEmbeds(client), "embed refresh"), config.embedRefreshMs);
  console.log(
    `[exquisite-bot] Schedulers started: jobs every ${config.jobPollMs}ms, auto-draw every ${config.autoDrawCheckMs}ms, embed refresh every ${config.embedRefreshMs}ms`
  );
}
