"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { shortAddress } from "@/lib/wallet";

export function ActivityTab() {
  const { members, roles, toggleMemberBlacklist } = useStore();
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE" | "BLACKLISTED">("ALL");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const activeCount = members.filter((m) => m.isActive).length;
  const inactiveCount = members.length - activeCount;
  const blacklistedCount = members.filter((m) => m.isBlacklisted).length;
  const avgScore = Math.round(
    members.reduce((sum, m) => sum + m.activityScore, 0) / Math.max(1, members.length)
  );

  // Sybil / Duplicate Wallet Detection
  const duplicateWallets = useMemo(() => {
    const counts = new Map<string, string[]>();
    for (const m of members) {
      if (!m.walletAddress) continue;
      const key = m.walletAddress.toLowerCase();
      const arr = counts.get(key) ?? [];
      arr.push(m.discordUsername);
      counts.set(key, arr);
    }
    const dups = new Map<string, string[]>();
    for (const [wallet, users] of counts.entries()) {
      if (users.length > 1) dups.set(wallet, users);
    }
    return dups;
  }, [members]);

  const filtered = members
    .filter((m) => {
      if (filter === "ACTIVE" && !m.isActive) return false;
      if (filter === "INACTIVE" && m.isActive) return false;
      if (filter === "BLACKLISTED" && !m.isBlacklisted) return false;
      if (
        query.trim() &&
        !`${m.discordUsername} ${m.displayName} ${m.walletAddress ?? ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.activityScore - a.activityScore);

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-pixel text-lg uppercase text-cream">
          Member Activity, Sybil Guard &amp; Blacklist
        </h2>
        <p className="text-xs text-muted-fg">
          Track active vs inactive members, detect duplicate wallets, verify Discord server status,
          and blacklist abusive accounts from entries &amp; draws.
        </p>
      </div>

      {/* Sybil / Duplicate Wallet Alert */}
      {duplicateWallets.size > 0 && (
        <div className="rounded-md border border-alert bg-alert/15 p-4 text-xs text-alert">
          <div className="flex items-center gap-2 font-bold uppercase">
            <AlertTriangle className="h-4 w-4" />
            Sybil Alert: {duplicateWallets.size} Duplicate Wallet Address(es) Detected
          </div>
          <ul className="mt-1.5 list-disc pl-5 text-[11px]">
            {Array.from(duplicateWallets.entries()).map(([wallet, users]) => (
              <li key={wallet}>
                <span className="font-mono">{shortAddress(wallet)}</span> shared by{" "}
                {users.map((u) => "@" + u).join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// ACTIVE MEMBERS</div>
          <div className="mt-1 font-pixel text-2xl text-lime">{activeCount}</div>
        </div>
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// INACTIVE MEMBERS</div>
          <div className="mt-1 font-pixel text-2xl text-amber">{inactiveCount}</div>
        </div>
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// BLACKLISTED</div>
          <div className="mt-1 font-pixel text-2xl text-alert">{blacklistedCount}</div>
        </div>
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// AVG ACTIVITY SCORE</div>
          <div className="mt-1 font-pixel text-2xl text-cream">{avgScore}/100</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "ACTIVE", "INACTIVE", "BLACKLISTED"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded border px-3 py-1.5 text-xs uppercase ${
                filter === tab
                  ? "border-terracotta bg-terracotta font-bold text-bg"
                  : "border-border bg-card text-muted-fg hover:text-cream"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-fg" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by user or wallet..."
            className="w-full rounded border border-border bg-card py-2 pl-9 pr-3 text-xs text-cream"
          />
        </div>
      </div>

      <div className="panel overflow-x-auto rounded-md">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface text-[10px] uppercase text-muted-fg">
            <tr>
              <th className="px-4 py-3">Member &amp; Wallet</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">30d Stats</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Blacklist</th>
              <th className="px-4 py-3">History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.map((m) => {
              const expanded = expandedId === m.id;
              const isDupWallet =
                Boolean(m.walletAddress) &&
                duplicateWallets.has(m.walletAddress!.toLowerCase());
              return (
                <React.Fragment key={m.id}>
                  <tr className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-semibold text-cream">
                        @{m.discordUsername}
                        {!m.inServer && (
                          <span className="rounded border border-alert/60 bg-alert/15 px-1.5 py-0.5 text-[9px] font-bold text-alert">
                            LEFT SERVER
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-muted-fg">
                        {shortAddress(m.walletAddress)}
                        {isDupWallet && (
                          <span className="ml-1.5 rounded bg-alert/20 px-1 text-[9px] font-bold text-alert">
                            SYBIL DUP
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          m.isBlacklisted
                            ? "border-alert bg-alert/20 text-alert"
                            : m.isActive
                            ? "border-lime/50 bg-lime/15 text-lime"
                            : "border-amber/50 bg-amber/15 text-amber"
                        }`}
                      >
                        {m.isBlacklisted ? "BLACKLISTED" : m.isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {m.roleIds.map((rid) => (
                          <span
                            key={rid}
                            className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] text-cream"
                          >
                            {roleName(rid)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-muted-fg">
                      {m.messages30d} msgs · {m.tasksCompleted}/{m.totalTasks} tasks
                    </td>
                    <td className="px-4 py-3 font-pixel text-sm text-amber">{m.activityScore}</td>
                    <td className="px-4 py-3">
                      {m.accessRole === "ADMIN" ? (
                        <span className="text-[10px] text-muted-fg">Protected</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            toggleMemberBlacklist(
                              m.id,
                              !m.isBlacklisted,
                              "Manual admin moderation"
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold uppercase ${
                            m.isBlacklisted
                              ? "border-lime/60 bg-lime/10 text-lime hover:bg-lime/20"
                              : "border-alert/60 bg-alert/10 text-alert hover:bg-alert/20"
                          }`}
                        >
                          {m.isBlacklisted ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> Unban
                            </>
                          ) : (
                            <>
                              <Ban className="h-3 w-3" /> Blacklist
                            </>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : m.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-cream hover:text-terracotta"
                      >
                        {expanded ? (
                          <>
                            Hide <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            Log <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="bg-surface/80">
                      <td colSpan={7} className="px-4 py-3">
                        <div className="space-y-1.5 text-[11px]">
                          <div className="font-bold uppercase text-muted-fg">
                            Recent Activity History for @{m.discordUsername}
                          </div>
                          {m.activityHistory.map((ev) => (
                            <div
                              key={ev.id}
                              className="flex items-center justify-between rounded border border-border/60 bg-card px-3 py-1.5"
                            >
                              <span className="text-cream">{ev.label}</span>
                              <span className="font-mono text-lime">+{ev.points} pts</span>
                            </div>
                          ))}
                          {m.isBlacklisted && (
                            <div className="flex items-center gap-1.5 text-alert">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Blacklist reason: {m.blacklistReason ?? "Admin block"}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
