"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Dices,
  Download,
  Search,
  ShieldAlert,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { calculateMemberTickets } from "@/lib/tickets";
import { downloadWinnersCsv, formatDiscordAnnouncement } from "@/lib/export";
import type { WinnerStatus } from "@/lib/types";

export function WinnerSelectionTab() {
  const {
    giveaways,
    members,
    roles,
    entries,
    winners,
    settings,
    executeAutomaticDraw,
    selectManualWinner,
    updateWinnerStatus,
  } = useStore();

  const [selectedGiveawayId, setSelectedGiveawayId] = useState(giveaways[0]?.id ?? "");
  const [drawCount, setDrawCount] = useState(1);
  const [drawNotes, setDrawNotes] = useState("");
  const [manualQuery, setManualQuery] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const giveaway = giveaways.find((g) => g.id === selectedGiveawayId) ?? giveaways[0];

  // Allocation tiers are only labelled when the draw fills every spot.
  const tierSpots = giveaway?.allocations?.length ? giveaway.spots : null;
  useEffect(() => {
    if (tierSpots) setDrawCount(tierSpots);
  }, [giveaway?.id, tierSpots]);

  const giveawayEntries = giveaway
    ? entries.filter((e) => e.giveawayId === giveaway.id)
    : [];

  // Preview draw-time anti-cheat audit before running draw
  const giveawayWinners = giveaway
    ? winners.filter((w) => w.giveawayId === giveaway.id)
    : [];
  const existingWinnerIds = new Set(giveawayWinners.map((w) => w.memberId));
  const recentWinnerIds = new Set(winners.map((w) => w.memberId));

  let verifiedEntrantsCount = 0;
  let atRiskCount = 0;
  let verifiedTicketPool = 0;
  if (giveaway) {
    for (const e of giveawayEntries) {
      const m = members.find((mem) => mem.id === e.memberId);
      if (!m) continue;
      const b = calculateMemberTickets(m, giveaway, roles);
      const ok =
        m.inServer &&
        !m.isBlacklisted &&
        (!settings.requireWalletBeforeEntry || Boolean(m.walletAddress)) &&
        (!giveaway.preventDuplicateWinners || !existingWinnerIds.has(m.id)) &&
        b.eligible &&
        b.totalTickets > 0;
      if (ok) {
        verifiedEntrantsCount++;
        verifiedTicketPool += b.totalTickets;
      } else {
        atRiskCount++;
      }
    }
  }

  const eligibleMembersForManual = giveaway
    ? members
        .map((m) => ({
          member: m,
          breakdown: calculateMemberTickets(m, giveaway, roles),
          entered: giveawayEntries.some((e) => e.memberId === m.id),
          alreadyWonThis: existingWinnerIds.has(m.id),
          recentWinner: recentWinnerIds.has(m.id),
        }))
        .filter((x) => x.breakdown.eligible && x.member.inServer && !x.member.isBlacklisted)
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
          .join(", ")} (Auto-disqualified ${res.disqualifiedCount ?? 0} ineligible entrant(s)).`,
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

  const handleCopyAnnouncement = async () => {
    if (!giveaway) return;
    const text = formatDiscordAnnouncement(giveawayWinners, giveaway.title);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-pixel text-lg uppercase text-cream">Winner Selection Engine</h2>
          <p className="text-xs text-muted-fg">
            Re-verifies Discord server membership, mandatory roles, wallets &amp; blacklist at draw
            time before selecting winners.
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
              : "border-alert/60 bg-alert/10 text-alert"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Automatic Weighted Draw */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="panel rounded-md p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Dices className="h-4 w-4 text-periwinkle" />
            <h3 className="font-pixel text-sm uppercase text-cream">
              Method 1: Automatic Weighted Draw
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded bg-surface p-3 text-xs">
            <div>
              <div className="text-[10px] text-muted-fg">Verified Pool</div>
              <div className="font-pixel text-base text-lime">{verifiedEntrantsCount}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted-fg">Total Tickets</div>
              <div className="font-pixel text-base text-cream">{verifiedTicketPool}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted-fg">Will Disqualify</div>
              <div className={`font-pixel text-base ${atRiskCount > 0 ? "text-alert" : "text-muted-fg"}`}>
                {atRiskCount}
              </div>
            </div>
          </div>

          {atRiskCount > 0 && (
            <div className="flex items-center gap-2 rounded border border-alert/50 bg-alert/10 px-3 py-2 text-[11px] text-alert">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Anti-cheat check will automatically exclude {atRiskCount} entrant(s) (left server,
              lost role, blacklisted, or duplicate) and log them in the Draw Audit.
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[10px] uppercase text-muted-fg">Winners to Draw</label>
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
              <label className="text-[10px] uppercase text-muted-fg">Audit Note (Optional)</label>
              <input
                type="text"
                value={drawNotes}
                onChange={(e) => setDrawNotes(e.target.value)}
                placeholder="Wave 1 draw..."
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleAutoDraw}
            disabled={!giveaway || verifiedEntrantsCount === 0}
            className="brutal-btn brutal-btn-primary w-full text-xs"
          >
            <Dices className="h-4 w-4" /> Run Verified Automatic Draw
          </button>
        </div>

        {/* Manual Selection */}
        <div className="panel rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-terracotta" />
              <h3 className="font-pixel text-sm uppercase text-cream">
                Method 2: Manual Selection
              </h3>
            </div>
            <span className="text-[10px] text-muted-fg">Sorted by activity score</span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-fg" />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Search verified eligible members..."
              className="w-full rounded border border-border bg-surface py-2 pl-8 pr-3 text-xs text-cream"
            />
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {eligibleMembersForManual.map(({ member, breakdown, alreadyWonThis, recentWinner }) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-2 rounded border border-border bg-surface p-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-semibold text-cream">
                    @{member.discordUsername}
                    <span className="rounded bg-amber/15 px-1.5 py-0.5 text-[10px] text-amber">
                      Score {member.activityScore}
                    </span>
                    <span className="rounded bg-lime/15 px-1.5 py-0.5 text-[10px] text-lime">
                      {breakdown.totalTickets} tix
                    </span>
                    {recentWinner && !alreadyWonThis && (
                      <span className="rounded border border-periwinkle/60 bg-periwinkle/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-cream">
                        Recent Winner
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-[10px] text-muted-fg">
                    {member.roleIds.map(roleName).join(" · ")}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={alreadyWonThis && giveaway?.preventDuplicateWinners}
                  onClick={() => handleManualPick(member.id)}
                  className="brutal-btn brutal-btn-ghost shrink-0 px-2.5 py-1 text-[10px]"
                >
                  {alreadyWonThis ? "Already Won" : "Pick Manual"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Winners for Selected Giveaway + Export / Copy */}
      <div className="panel rounded-md p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber" />
            <h3 className="font-pixel text-sm uppercase text-cream">
              Selected Winners ({giveawayWinners.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={giveawayWinners.length === 0}
              onClick={() =>
                downloadWinnersCsv(giveawayWinners, giveaway?.slug ?? "giveaway-winners")
              }
              className="brutal-btn brutal-btn-cream px-3 py-1.5 text-[11px]"
            >
              <Download className="h-3.5 w-3.5" /> Export Winners CSV
            </button>
            <button
              type="button"
              disabled={giveawayWinners.length === 0}
              onClick={handleCopyAnnouncement}
              className="brutal-btn brutal-btn-primary px-3 py-1.5 text-[11px]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied Announcement!" : "Copy Discord Announcement"}
            </button>
          </div>
        </div>

        {giveawayWinners.length === 0 ? (
          <p className="text-xs text-muted-fg">No winners selected for this giveaway yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface text-[10px] uppercase text-muted-fg">
                <tr>
                  <th className="px-3 py-2">Winner</th>
                  <th className="px-3 py-2">Wallet</th>
                  <th className="px-3 py-2">Tickets</th>
                  <th className="px-3 py-2">Method</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {giveawayWinners.map((w) => (
                  <tr key={w.id}>
                    <td className="px-3 py-2 font-semibold text-cream">@{w.discordUsername}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-fg">
                      {w.walletAddress}
                    </td>
                    <td className="px-3 py-2 font-bold text-lime">{w.totalTickets}</td>
                    <td className="px-3 py-2 text-[11px]">{w.selectionMethod}</td>
                    <td className="px-3 py-2">
                      <select
                        value={w.status}
                        onChange={(e) =>
                          updateWinnerStatus(w.id, e.target.value as WinnerStatus)
                        }
                        className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-cream"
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
        )}
      </div>
    </div>
  );
}
