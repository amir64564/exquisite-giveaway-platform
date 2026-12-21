"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Bot, Dices, RefreshCw, Repeat, Send } from "lucide-react";
import { useStore } from "@/lib/store";

type RequiredRoleMode = "ALL" | "ANY";
type MultiplierMode = "STACKING" | "HIGHEST_ONLY";
type SpotType = "GTD" | "FCFS" | "WL";

interface DiscordSettings {
  channelId: string;
  requiredRoleMode: RequiredRoleMode;
  multiplierMode: MultiplierMode;
  maxTickets: string;
  autoDraw: boolean;
  spotType: SpotType;
}

const SETTINGS_KEY = "exquisite_discord_bot_settings_v1";

const DEFAULTS: DiscordSettings = {
  channelId: "",
  requiredRoleMode: "ALL",
  multiplierMode: "STACKING",
  maxTickets: "",
  autoDraw: true,
  spotType: "GTD",
};

interface BridgeResponse {
  ok: boolean;
  mode?: "bot" | "queued" | "demo";
  message?: string;
  error?: string;
  result?: { winners?: { discordId: string; discordUsername: string | null; tickets: number }[]; auditHash?: string };
}

interface LogLine {
  at: string;
  text: string;
  tone: "ok" | "warn" | "err";
}

/**
 * Tessera-style Discord bot controls for CM / Admin:
 * per-giveaway Discord channel, required role mode, multiplier mode, max ticket cap,
 * auto-draw toggle, and Post to Discord / Draw / Reroll actions.
 */
export function DiscordBotPanel() {
  const { giveaways, roles } = useStore();
  const [selectedId, setSelectedId] = useState<string>(giveaways[0]?.id ?? "");
  const [all, setAll] = useState<Record<string, DiscordSettings>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [botStatus, setBotStatus] = useState<string>("Checking bot…");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (raw) setAll(JSON.parse(raw) as Record<string, DiscordSettings>);
    } catch {
      /* ignore */
    }
    fetch("/api/bot/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((s: { reachable?: boolean; configured?: boolean; dbQueue?: boolean; discordReady?: boolean }) => {
        if (s.reachable && s.discordReady !== false) setBotStatus("Discord bot online");
        else if (s.configured) setBotStatus(s.dbQueue ? "Bot offline — jobs will queue in DB" : "Bot configured but unreachable");
        else setBotStatus(s.dbQueue ? "Bot not linked — jobs will queue in DB" : "Demo mode (bot not connected)");
      })
      .catch(() => setBotStatus("Status unavailable"));
  }, []);

  const giveaway = useMemo(
    () => giveaways.find((g) => g.id === selectedId) ?? giveaways[0],
    [giveaways, selectedId]
  );
  const settings: DiscordSettings = {
    ...DEFAULTS,
    ...(giveaway ? all[giveaway.id] ?? {} : {}),
    ...(giveaway && !(all[giveaway.id]?.maxTickets) && giveaway.maxTicketsCap !== null && !all[giveaway.id]
      ? { maxTickets: String(giveaway.maxTicketsCap) }
      : {}),
  };

  const update = (patch: Partial<DiscordSettings>) => {
    if (!giveaway) return;
    const next = { ...all, [giveaway.id]: { ...settings, ...patch } };
    setAll(next);
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const pushLog = (text: string, tone: LogLine["tone"]) =>
    setLog((l) => [{ at: new Date().toLocaleTimeString(), text, tone }, ...l].slice(0, 8));

  const buildPayload = () => {
    if (!giveaway) return null;
    const roleMap = new Map(roles.map((r) => [r.id, r]));
    const cap = settings.maxTickets.trim() === "" ? null : Math.max(1, Number(settings.maxTickets));
    return {
      id: giveaway.id,
      slug: giveaway.slug,
      title: giveaway.title,
      partner: giveaway.partner,
      description: giveaway.description,
      prizeSummary: giveaway.prizeSummary,
      spots: giveaway.spots,
      spotType: settings.spotType,
      status: giveaway.status,
      startsAt: giveaway.startsAt,
      endsAt: giveaway.endsAt,
      baseTickets: giveaway.baseTickets,
      maxTickets: cap,
      allowAutoJoin: giveaway.allowAutoJoin,
      discordChannelId: settings.channelId.trim() || null,
      requiredRoleMode: settings.requiredRoleMode,
      multiplierMode: settings.multiplierMode,
      autoDraw: settings.autoDraw,
      drawMode: settings.autoDraw ? "AUTOMATIC" : "MANUAL",
      requiredRoles: giveaway.mandatoryRoleIds.map((id) => ({ roleId: id, name: roleMap.get(id)?.name ?? id })),
      roleMultipliers: roles
        .map((r) => ({
          roleId: r.id,
          name: r.name,
          bonus: giveaway.roleBonusOverrides[r.id] !== undefined ? giveaway.roleBonusOverrides[r.id] : r.ticketBonus,
        }))
        .filter((m) => m.bonus > 0),
    };
  };

  const call = async (kind: "publish" | "update" | "draw" | "reroll") => {
    const payload = buildPayload();
    if (!payload || !giveaway) return;
    setBusy(kind);
    try {
      const url = kind === "publish" || kind === "update" ? "/api/bot/publish" : "/api/bot/draw";
      const body =
        kind === "publish" || kind === "update"
          ? { action: kind, channelId: settings.channelId.trim() || null, giveaway: payload }
          : { action: kind, giveawayId: giveaway.id, mode: "MANUAL", giveaway: payload };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as BridgeResponse;
      const label = kind === "publish" ? "Post to Discord" : kind === "update" ? "Refresh embed" : kind === "draw" ? "Discord draw" : "Reroll";
      const winners = json.result?.winners?.length;
      pushLog(
        `${label} · ${giveaway.title}: ${json.message ?? json.error ?? (json.ok ? "OK" : "Failed")}${
          winners !== undefined ? ` (${winners} winner${winners === 1 ? "" : "s"})` : ""
        }`,
        !json.ok ? "err" : json.mode === "demo" ? "warn" : "ok"
      );
    } catch (err) {
      pushLog(`Request failed: ${(err as Error).message}`, "err");
    } finally {
      setBusy(null);
    }
  };

  if (!giveaway) return null;

  return (
    <div className="panel rounded-md border-terracotta/40 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2 font-pixel text-sm uppercase text-terracotta">
            <Bot className="h-4 w-4" /> Discord Bot // Tessera-Style Live Post
          </div>
          <p className="mt-1 text-[11px] text-muted-fg">
            Post a live giveaway embed to Discord with Enter / My Entries buttons. Members join right inside Discord.
          </p>
        </div>
        <span className="rounded border border-border bg-surface px-2 py-1 text-[10px] uppercase text-muted-fg">{botStatus}</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-[11px] uppercase text-muted-fg">Giveaway</label>
          <select
            value={giveaway.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-xs text-cream"
          >
            {giveaways.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title} ({g.status})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] uppercase text-muted-fg">Discord Channel ID</label>
          <input
            value={settings.channelId}
            onChange={(e) => update({ channelId: e.target.value.replace(/[^0-9]/g, "") })}
            placeholder="Leave blank for default channel"
            inputMode="numeric"
            className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
          />
        </div>
        <div>
          <label className="block text-[11px] uppercase text-muted-fg">Spot Type</label>
          <select
            value={settings.spotType}
            onChange={(e) => update({ spotType: e.target.value as SpotType })}
            className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-xs text-cream"
          >
            <option value="GTD">GTD</option>
            <option value="FCFS">FCFS</option>
            <option value="WL">WL</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] uppercase text-muted-fg">Required Role Mode</label>
          <select
            value={settings.requiredRoleMode}
            onChange={(e) => update({ requiredRoleMode: e.target.value as RequiredRoleMode })}
            className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-xs text-cream"
          >
            <option value="ALL">ALL — must have every required role</option>
            <option value="ANY">ANY — any one required role</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] uppercase text-muted-fg">Multiplier Mode</label>
          <select
            value={settings.multiplierMode}
            onChange={(e) => update({ multiplierMode: e.target.value as MultiplierMode })}
            className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-xs text-cream"
          >
            <option value="STACKING">STACKING — all role bonuses add up</option>
            <option value="HIGHEST_ONLY">HIGHEST ONLY — biggest role bonus only</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] uppercase text-muted-fg">Max Tickets Cap</label>
          <input
            type="number"
            min={1}
            placeholder="None"
            value={settings.maxTickets}
            onChange={(e) => update({ maxTickets: e.target.value })}
            className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="inline-flex items-center gap-2 text-cream">
          <input type="checkbox" checked={settings.autoDraw} onChange={(e) => update({ autoDraw: e.target.checked })} />
          Auto-draw winners when the countdown ends
        </label>
        <span className="text-[11px] text-muted-fg">
          Required roles:{" "}
          {giveaway.mandatoryRoleIds.length === 0
            ? "none"
            : giveaway.mandatoryRoleIds.map((id) => roles.find((r) => r.id === id)?.name ?? id).join(", ")}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy !== null} onClick={() => call("publish")} className="brutal-btn brutal-btn-primary text-xs">
          <Send className="h-3.5 w-3.5" /> {busy === "publish" ? "Posting…" : "Post to Discord"}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => call("update")} className="brutal-btn brutal-btn-ghost text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Embed
        </button>
        <button type="button" disabled={busy !== null} onClick={() => call("draw")} className="brutal-btn brutal-btn-cream text-xs">
          <Dices className="h-3.5 w-3.5" /> Run Discord Draw
        </button>
        <button type="button" disabled={busy !== null} onClick={() => call("reroll")} className="brutal-btn brutal-btn-ghost text-xs">
          <Repeat className="h-3.5 w-3.5" /> Reroll
        </button>
      </div>

      {log.length > 0 && (
        <ul className="space-y-1 border-t border-border pt-3 text-[11px]">
          {log.map((l, i) => (
            <li key={i} className={l.tone === "err" ? "text-alert" : l.tone === "warn" ? "text-amber" : "text-lime"}>
              <span className="text-muted-fg">{l.at}</span> · {l.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
