"use client";

import React, { useState } from "react";
import { Check, Copy, Download, History, ShieldAlert, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { shortAddress } from "@/lib/wallet";
import { downloadWinnersCsv, formatDiscordAnnouncement } from "@/lib/export";

export default function WinnersPage() {
  const { winners, draws, giveaways, currentUser, settings } = useStore();
  const [giveawayFilter, setGiveawayFilter] = useState<string>("ALL");
  const [methodFilter, setMethodFilter] = useState<"ALL" | "AUTOMATIC" | "MANUAL">("ALL");
  const [copiedAnnouncement, setCopiedAnnouncement] = useState(false);

  const isAdmin = currentUser?.accessRole === "ADMIN";
  const isCm = currentUser?.accessRole === "CM";
  const canSeeFullWallets = isAdmin || (isCm && settings.teamPermissions.cmCanExportWallets);

  const filteredWinners = winners.filter((w) => {
    if (giveawayFilter !== "ALL" && w.giveawayId !== giveawayFilter) return false;
    if (methodFilter !== "ALL" && w.selectionMethod !== methodFilter) return false;
    return true;
  });

  const handleCopyAnnouncement = async () => {
    const title =
      giveawayFilter === "ALL"
        ? "EXQUISITE Recent Drops"
        : giveaways.find((g) => g.id === giveawayFilter)?.title;
    const text = formatDiscordAnnouncement(filteredWinners, title);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAnnouncement(true);
      window.setTimeout(() => setCopiedAnnouncement(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div data-compas-section="WINNERS" className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="section-eyebrow">§ 04 // TRANSPARENT WINNER LEDGER</div>
          <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">Winners &amp; Draw History</h1>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-fg">
            Every winner is permanently tagged as <strong className="text-cream">AUTOMATIC</strong>{" "}
            (weighted RNG) or <strong className="text-terracotta">MANUAL</strong> (admin pick),
            with draw-time eligibility checks and cryptographic audit hashes.
          </p>
        </div>

        {/* Staff-only export & announcement tools */}
        {canSeeFullWallets && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadWinnersCsv(filteredWinners, "exquisite-winners")}
              disabled={filteredWinners.length === 0}
              className="brutal-btn brutal-btn-cream text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export Winners CSV ({filteredWinners.length})
            </button>
            <button
              type="button"
              onClick={handleCopyAnnouncement}
              disabled={filteredWinners.length === 0}
              className="brutal-btn brutal-btn-primary text-xs"
            >
              {copiedAnnouncement ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied Announcement!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Discord Announcement
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={giveawayFilter}
          onChange={(e) => setGiveawayFilter(e.target.value)}
          className="rounded border border-border bg-card px-3 py-2 text-xs text-cream"
        >
          <option value="ALL">All Giveaways</option>
          {giveaways.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>

        <div className="flex gap-1.5">
          {(["ALL", "AUTOMATIC", "MANUAL"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`rounded border px-3 py-1.5 text-xs uppercase ${
                methodFilter === m
                  ? "border-terracotta bg-terracotta font-bold text-bg"
                  : "border-border bg-card text-muted-fg hover:text-cream"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Winners Table */}
      <div className="panel overflow-x-auto rounded-md">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface text-[10px] uppercase text-muted-fg">
            <tr>
              <th className="px-4 py-3">Giveaway</th>
              <th className="px-4 py-3">Discord Winner</th>
              <th className="px-4 py-3">Saved Wallet</th>
              <th className="px-4 py-3">Tickets</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filteredWinners.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-fg">
                  No winners match this filter yet.
                </td>
              </tr>
            ) : (
              filteredWinners.map((w) => (
                <tr key={w.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-semibold text-cream">{w.giveawayTitle}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-cream">@{w.discordUsername}</div>
                    <div className="text-[10px] text-muted-fg">ID: {w.discordId}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-cream/90">
                    {canSeeFullWallets ? w.walletAddress : shortAddress(w.walletAddress)}
                  </td>
                  <td className="px-4 py-3 font-bold text-lime">{w.totalTickets}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        w.selectionMethod === "AUTOMATIC"
                          ? "border-periwinkle/60 bg-periwinkle/20 text-cream"
                          : "border-terracotta/60 bg-terracotta/20 text-terracotta"
                      }`}
                    >
                      {w.selectionMethod}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-fg">
                    {new Date(w.selectedAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        w.status === "DELIVERED"
                          ? "border-lime/50 bg-lime/15 text-lime"
                          : w.status === "CONFIRMED"
                          ? "border-amber/50 bg-amber/15 text-amber"
                          : "border-border bg-surface text-muted-fg"
                      }`}
                    >
                      {w.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Draw History */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-terracotta" />
          <h2 className="font-pixel text-lg uppercase text-cream">Complete Draw History</h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {draws.map((d) => (
            <div key={d.id} className="panel rounded-md p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-cream">{d.giveawayTitle}</span>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    d.method === "AUTOMATIC"
                      ? "border-periwinkle/60 bg-periwinkle/20 text-cream"
                      : "border-terracotta/60 bg-terracotta/20 text-terracotta"
                  }`}
                >
                  {d.method}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2 rounded bg-surface p-2.5 text-[11px]">
                <div>
                  <div className="text-muted-fg">Winners</div>
                  <div className="font-bold text-lime">{d.winnersCount}</div>
                </div>
                <div>
                  <div className="text-muted-fg">Pool</div>
                  <div className="font-bold text-cream">{d.totalTicketPool} tix</div>
                </div>
                <div>
                  <div className="text-muted-fg">Disqualified</div>
                  <div className={`font-bold ${d.disqualifiedCount > 0 ? "text-alert" : "text-muted-fg"}`}>
                    {d.disqualifiedCount}
                  </div>
                </div>
                <div>
                  <div className="text-muted-fg">Audit Hash</div>
                  <div className="font-mono text-amber">{d.auditHash.slice(0, 10)}</div>
                </div>
              </div>
              {d.disqualifiedReasons && d.disqualifiedReasons.length > 0 && (
                <div className="mt-2 rounded border border-alert/40 bg-alert/10 p-2 text-[10px] text-alert">
                  <div className="flex items-center gap-1 font-bold uppercase">
                    <ShieldAlert className="h-3 w-3" /> Auto-Disqualified at Draw Check:
                  </div>
                  <ul className="mt-1 list-disc pl-4">
                    {d.disqualifiedReasons.map((dq, idx) => (
                      <li key={idx}>
                        @{dq.discordUsername} — {dq.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between text-[10px] text-muted-fg">
                <span>By @{d.executedBy}</span>
                <span>{new Date(d.executedAt).toLocaleString()}</span>
              </div>
              {d.notes && <p className="mt-1.5 text-[11px] text-muted-fg">{d.notes}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
