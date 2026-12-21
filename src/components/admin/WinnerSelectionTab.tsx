"use client";

import React, { useState } from "react";
import { Dices, Search, Trophy, UserCheck } from "lucide-react";
import { useStore } from "@/lib/store";
import { calculateMemberTickets } from "@/lib/tickets";
import type { WinnerStatus } from "@/lib/types";

export function WinnerSelectionTab() {
  const {
    giveaways,
    members,
    roles,
    entries,
    winners,
    executeAutomaticDraw,
    selectManualWinner,
    updateWinnerStatus,
  } = useStore();

  const [selectedGiveawayId, setSelectedGiveawayId] = useState(giveaways[0]?.id ?? "");
  const [drawCount, setDrawCount] = useState(1);
  const [drawNotes, setDrawNotes] = useState("");
  const [manualQuery, setManualQuery] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const giveaway = giveaways.find((g) => g.id === selectedGiveawayId) ?? giveaways[0];

  const giveawayEntries = giveaway
    ? entries.filter((e) => e.giveawayId === giveaway.id)
    : [];
  const totalTickets = giveawayEntries.reduce((s, e) => s + e.snapshotTickets, 0);

  const eligibleMembersForManual = giveaway
    ? members
        .map((m) => ({
          member: m,
          breakdown: calculateMemberTickets(m, giveaway, roles),
          entered: giveawayEntries.some((e) => e.memberId === m.id),
          alreadyWon: winners.some((w) => w.giveawayId === giveaway.id && w.memberId === m.id),
        }))
        .filter((x) => x.breakdown.eligible)
        .filter((x) => {
          if (!manualQuery.trim()) return true;
          return `${x.member.discordUsername} ${x.member.displayName}`
            .toLowerCase()
            .includes(manualQuery.trim().toLowerCase());
        })
        .sort((a, b) => b.member.activityScore - a.member.activityScore)
    : [];

  const handleAutoDraw = async () => {
    if (!giveaway) return;
    const res = await executeAutomaticDraw(giveaway.id, drawCount, drawNotes);
    if (res.ok && res.winners) {
      setFeedback({
        ok: true,
        text: `Automatic draw complete! Selected: ${res.winners
          .map((w) => "@" + w.discordUsername)
          .join(", ")}`,
      });
      setDrawNotes("");
    } else {
      setFeedback({ ok: false, text: res.error || "Draw failed." });
    }
  };

  const handleManualPick = async (memberId: string) => {
    if (!giveaway) return;
    const res = await selectManualWinner(giveaway.id, memberId);
    if (res.ok && res.winner) {
      setFeedback({
        ok: true,
        text: `Manually selected @${res.winner.discordUsername} as winner (tagged MANUAL).`,
      });
    } else {
      setFeedback({ ok: false, text: res.error || "Manual selection failed." });
    }
  };

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-pixel text-lg uppercase text-cream">Winner Selection</h2>
          <p className="text-xs text-muted-fg">
            Two separate transparent methods: Cryptographic Weighted Automatic Draw &amp; Manual
            Admin Selection.
          </p>
        </div>

        <select
          value={giveaway?.id ?? ""}
          onChange={(e) => {
            setSelectedGiveawayId(e.target.value);
            setFeedback(null);
          }}
          className="rounded border border-border bg-card px-3 py-2 text-xs text-cream"
        >
          {giveaways.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title} ({g.status})
            </option>
          ))}
        </select>
      </div>

      {feedback && (
        <div
          className={`rounded border px-3 py-2 text-xs ${
            feedback.ok
              ? "border-lime/50 bg-lime/10 text-lime"
              : "border-alert/50 bg-alert/10 text-alert"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Method 1: Automatic Weighted Draw */}
        <div className="panel rounded-md p-5 space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-cream">
            <Dices className="h-4 w-4 text-periwinkle" />
            Method 1: Automatic Weighted Draw
          </div>
          <p className="text-xs text-muted-fg">
            Uses unbiased Web Crypto RNG weighted by each member&apos;s freshly verified stacked
            tickets. Duplicate protection:{" "}
            <strong className="text-cream">
              {giveaway?.preventDuplicateWinners ? "ON" : "OFF"}
            </strong>
            .
          </p>

          <div className="grid grid-cols-2 gap-3 rounded bg-surface p-3 text-xs">
            <div>
              <div className="text-[10px] uppercase text-muted-fg">Entries</div>
              <div className="font-pixel text-lg text-cream">{giveawayEntries.length}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-muted-fg">Total Ticket Pool</div>
              <div className="font-pixel text-lg text-lime">{totalTickets}</div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] uppercase text-muted-fg">
                Winners to Draw
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={drawCount}
                onChange={(e) => setDrawCount(Math.max(1, Number(e.target.value)))}
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase text-muted-fg">Draw Note (optional)</label>
              <input
                type="text"
                value={drawNotes}
                onChange={(e) => setDrawNotes(e.target.value)}
                placeholder="Wave 1 weighted draw"
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
            <button
              type="button"
              onClick={handleAutoDraw}
              className="brutal-btn brutal-btn-primary w-full"
            >
              <Dices className="h-4 w-4" /> Execute Weighted Draw
            </button>
          </div>
        </div>

        {/* Method 2: Manual Selection */}
        <div className="panel rounded-md p-5 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-cream">
              <UserCheck className="h-4 w-4 text-terracotta" />
              Method 2: Manual Member Selection
            </div>
            <div className="relative w-52">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-fg" />
              <input
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder="Search eligible member..."
                className="w-full rounded border border-border bg-surface py-1.5 pl-8 pr-2.5 text-xs text-cream"
              />
            </div>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {eligibleMembersForManual.map(({ member, breakdown, alreadyWon }) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-surface p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-cream">@{member.discordUsername}</span>
                    <span className="text-[10px] text-lime">{breakdown.totalTickets} tix</span>
                    <span className="text-[10px] text-amber">
                      Activity {member.activityScore}/100
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {member.roleIds.map((rid) => (
                      <span
                        key={rid}
                        className="rounded bg-card px-1.5 py-0.5 text-[10px] text-muted-fg"
                      >
                        {roleName(rid)}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={alreadyWon && giveaway?.preventDuplicateWinners}
                  onClick={() => handleManualPick(member.id)}
                  className="brutal-btn brutal-btn-ghost py-1.5 px-3 text-[11px]"
                >
                  {alreadyWon ? "Already Selected" : "Select Manually"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Manage Recorded Winners Status */}
      <div className="panel rounded-md p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase text-cream">
          <Trophy className="h-4 w-4 text-amber" />
          Manage Winner Status ({winners.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-[10px] uppercase text-muted-fg">
              <tr>
                <th className="py-2 pr-4">Giveaway</th>
                <th className="py-2 pr-4">Winner</th>
                <th className="py-2 pr-4">Method</th>
                <th className="py-2 pr-4">Tickets</th>
                <th className="py-2">Fulfillment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {winners.map((w) => (
                <tr key={w.id}>
                  <td className="py-2.5 pr-4 text-cream">{w.giveawayTitle}</td>
                  <td className="py-2.5 pr-4 text-cream">@{w.discordUsername}</td>
                  <td className="py-2.5 pr-4 text-muted-fg">{w.selectionMethod}</td>
                  <td className="py-2.5 pr-4 text-lime">{w.totalTickets}</td>
                  <td className="py-2.5">
                    <select
                      value={w.status}
                      onChange={(e) => updateWinnerStatus(w.id, e.target.value as WinnerStatus)}
                      className="rounded border border-border bg-surface px-2 py-1 text-xs text-cream"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="CONFIRMED">CONFIRMED</option>
                      <option value="DELIVERED">DELIVERED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
