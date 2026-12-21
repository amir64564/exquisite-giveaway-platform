"use client";

import React, { useState } from "react";
import { Check, Copy, History, Search, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { shortAddress } from "@/lib/wallet";
import type { SelectionMethod } from "@/lib/types";

export default function WinnersPage() {
  const { winners, draws } = useStore();
  const [query, setQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState<"ALL" | SelectionMethod>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = winners.filter((w) => {
    if (methodFilter !== "ALL" && w.selectionMethod !== methodFilter) return false;
    if (
      query.trim() &&
      !`${w.giveawayTitle} ${w.discordUsername} ${w.walletAddress}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const copyWallet = async (id: string, addr: string) => {
    try {
      await navigator.clipboard.writeText(addr);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="section-eyebrow">§ WINNERS // PUBLIC VERIFICATION LEDGER</div>
          <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">Winners &amp; Draws</h1>
          <p className="mt-2 text-xs text-muted-fg">
            Every winner transparently displays total tickets, saved public wallet, selection method
            (Automatic weighted draw or Manual admin selection), date, and fulfillment status.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-fg" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search winner, giveaway, wallet..."
            className="w-full rounded border border-border bg-card py-2 pl-9 pr-3 text-xs text-cream placeholder:text-muted-fg focus:border-terracotta focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["ALL", "AUTOMATIC", "MANUAL"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMethodFilter(m)}
            className={`rounded border px-3 py-1.5 text-xs uppercase tracking-wider ${
              methodFilter === m
                ? "border-terracotta bg-terracotta text-bg font-bold"
                : "border-border bg-card text-muted-fg hover:text-cream"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Winners Table */}
      <div className="panel overflow-x-auto rounded-md">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface text-[10px] uppercase tracking-wider text-muted-fg">
            <tr>
              <th className="px-4 py-3">Giveaway</th>
              <th className="px-4 py-3">Discord Winner</th>
              <th className="px-4 py-3">Saved Wallet</th>
              <th className="px-4 py-3">Tickets</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Selection Date</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-fg">
                  No winners match this search.
                </td>
              </tr>
            ) : (
              filtered.map((w) => (
                <tr key={w.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium text-cream">{w.giveawayTitle}</td>
                  <td className="px-4 py-3 text-cream">@{w.discordUsername}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => copyWallet(w.id, w.walletAddress)}
                      className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2 py-1 text-[11px] text-muted-fg hover:border-cream hover:text-cream"
                      title={w.walletAddress}
                    >
                      {shortAddress(w.walletAddress)}
                      {copiedId === w.id ? (
                        <Check className="h-3 w-3 text-lime" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-pixel text-xs text-lime">{w.totalTickets}</td>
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
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        w.status === "DELIVERED"
                          ? "border-lime/50 bg-lime/15 text-lime"
                          : w.status === "CONFIRMED"
                          ? "border-amber/50 bg-amber/15 text-amber"
                          : "border-border bg-muted text-muted-fg"
                      }`}
                    >
                      <Trophy className="h-3 w-3" /> {w.status}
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
              <div className="mt-2 grid grid-cols-3 gap-2 rounded bg-surface p-2.5 text-[11px]">
                <div>
                  <div className="text-muted-fg">Winners</div>
                  <div className="font-bold text-lime">{d.winnersCount}</div>
                </div>
                <div>
                  <div className="text-muted-fg">Ticket Pool</div>
                  <div className="font-bold text-cream">{d.totalTicketPool}</div>
                </div>
                <div>
                  <div className="text-muted-fg">Audit Hash</div>
                  <div className="font-mono text-amber">{d.auditHash}</div>
                </div>
              </div>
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
