"use client";

import React, { useState } from "react";
import { Activity, ChevronDown, ChevronUp, Search } from "lucide-react";
import { useStore } from "@/lib/store";

export function ActivityTab() {
  const { members, roles } = useStore();
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const activeCount = members.filter((m) => m.isActive).length;
  const inactiveCount = members.length - activeCount;
  const avgScore = Math.round(
    members.reduce((sum, m) => sum + m.activityScore, 0) / Math.max(1, members.length)
  );

  const filtered = members
    .filter((m) => {
      if (filter === "ACTIVE" && !m.isActive) return false;
      if (filter === "INACTIVE" && m.isActive) return false;
      if (
        query.trim() &&
        !`${m.discordUsername} ${m.displayName}`.toLowerCase().includes(query.trim().toLowerCase())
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
        <h2 className="font-pixel text-lg uppercase text-cream">Member Activity Dashboard</h2>
        <p className="text-xs text-muted-fg">
          Track active vs inactive members, messages, task completion, and Discord roles to
          prioritize engaged contributors when spots are limited.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// ACTIVE MEMBERS</div>
          <div className="mt-1 font-pixel text-2xl text-lime">{activeCount}</div>
        </div>
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// INACTIVE MEMBERS</div>
          <div className="mt-1 font-pixel text-2xl text-alert">{inactiveCount}</div>
        </div>
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// AVG ACTIVITY SCORE</div>
          <div className="mt-1 font-pixel text-2xl text-amber">{avgScore}/100</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(["ALL", "ACTIVE", "INACTIVE"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded border px-3 py-1.5 text-xs uppercase ${
                filter === tab
                  ? "border-terracotta bg-terracotta text-bg font-bold"
                  : "border-border bg-card text-muted-fg"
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
            placeholder="Filter members..."
            className="w-full rounded border border-border bg-card py-2 pl-9 pr-3 text-xs text-cream"
          />
        </div>
      </div>

      <div className="panel overflow-x-auto rounded-md">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface text-[10px] uppercase text-muted-fg">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">30d Participation</th>
              <th className="px-4 py-3">Tasks</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.map((m) => {
              const expanded = expandedId === m.id;
              return (
                <React.Fragment key={m.id}>
                  <tr className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-cream">@{m.discordUsername}</div>
                      <div className="text-[10px] text-muted-fg">
                        Last active {new Date(m.lastActiveAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          m.isActive
                            ? "border-lime/50 bg-lime/15 text-lime"
                            : "border-alert/50 bg-alert/15 text-alert"
                        }`}
                      >
                        {m.isActive ? "ACTIVE" : "INACTIVE"}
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
                    <td className="px-4 py-3 text-muted-fg">
                      {m.messages30d} msgs · {m.reactions30d} rxn · {m.voiceHours30d}h vc
                    </td>
                    <td className="px-4 py-3 text-cream">
                      {m.tasksCompleted}/{m.totalTasks}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded bg-surface">
                          <div
                            className="h-full bg-terracotta"
                            style={{ width: `${m.activityScore}%` }}
                          />
                        </div>
                        <span className="font-bold text-cream">{m.activityScore}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : m.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-terracotta hover:underline"
                      >
                        <Activity className="h-3 w-3" />
                        {expanded ? "Hide" : "View"}
                        {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="bg-surface/80">
                      <td colSpan={7} className="px-6 py-4">
                        <div className="text-[11px] font-semibold uppercase text-muted-fg">
                          Recent Activity History — @{m.discordUsername}
                        </div>
                        <div className="mt-2 grid gap-2 sm:grid-cols-3">
                          {m.activityHistory.map((ev) => (
                            <div
                              key={ev.id}
                              className="rounded border border-border bg-card p-2.5 text-[11px]"
                            >
                              <div className="font-medium text-cream">{ev.label}</div>
                              <div className="mt-1 flex justify-between text-[10px] text-muted-fg">
                                <span>{new Date(ev.date).toLocaleDateString()}</span>
                                <span className="text-lime">+{ev.points} pts</span>
                              </div>
                            </div>
                          ))}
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
