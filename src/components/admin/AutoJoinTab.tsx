"use client";

import React, { useState } from "react";
import { RefreshCw, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { isMemberAutoJoinEligible } from "@/lib/tickets";

export function AutoJoinTab() {
  const { roles, members, entries, updateRole, runAutoJoinSweep } = useStore();
  const [sweepMsg, setSweepMsg] = useState<string | null>(null);

  const optedIn = members.filter((m) => m.autoJoinEnabled);
  const autoEntries = entries.filter((e) => e.source === "AUTO_JOIN");

  const handleSweep = () => {
    const added = runAutoJoinSweep();
    setSweepMsg(
      added > 0
        ? `Sweep complete: auto-enrolled ${added} new eligible entry(ies).`
        : "Sweep complete: all eligible opted-in members are already entered."
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-pixel text-lg uppercase text-cream">Auto-Join Control</h2>
          <p className="text-xs text-muted-fg">
            Assign which Discord roles unlock Auto-Join and run on-demand enrollment sweeps.
          </p>
        </div>
        <button type="button" onClick={handleSweep} className="brutal-btn brutal-btn-primary">
          <RefreshCw className="h-3.5 w-3.5" /> Run Auto-Join Sweep
        </button>
      </div>

      {sweepMsg && (
        <div className="rounded border border-lime/50 bg-lime/10 px-3 py-2 text-xs text-lime">
          {sweepMsg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// AUTO-JOIN ROLES</div>
          <div className="mt-1 font-pixel text-2xl text-lime">
            {roles.filter((r) => r.autoJoinEligible).length}
          </div>
        </div>
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// OPTED-IN MEMBERS</div>
          <div className="mt-1 font-pixel text-2xl text-cream">{optedIn.length}</div>
        </div>
        <div className="panel rounded-md p-4">
          <div className="text-[10px] uppercase text-muted-fg">// AUTO ENTRIES</div>
          <div className="mt-1 font-pixel text-2xl text-terracotta">{autoEntries.length}</div>
        </div>
      </div>

      <div className="panel rounded-md p-5">
        <div className="text-xs font-semibold uppercase text-cream">Toggle Auto-Join Roles</div>
        <div className="mt-3 flex flex-wrap gap-2">
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => updateRole(r.id, { autoJoinEligible: !r.autoJoinEligible })}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs ${
                r.autoJoinEligible
                  ? "border-lime/60 bg-lime/15 text-lime"
                  : "border-border bg-surface text-muted-fg"
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              {r.name} ({r.autoJoinEligible ? "Eligible" : "Off"})
            </button>
          ))}
        </div>
      </div>

      <div className="panel overflow-x-auto rounded-md">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface text-[10px] uppercase text-muted-fg">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Qualifying Roles</th>
              <th className="px-4 py-3">Consent Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {optedIn.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-medium text-cream">@{m.discordUsername}</td>
                <td className="px-4 py-3 text-muted-fg">
                  {isMemberAutoJoinEligible(m, roles)
                    .map((r) => r.name)
                    .join(", ") || "None"}
                </td>
                <td className="px-4 py-3 text-muted-fg">
                  {m.autoJoinConsentedAt ? new Date(m.autoJoinConsentedAt).toLocaleString() : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
