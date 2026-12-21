"use client";

import React from "react";
import { Ticket, Zap } from "lucide-react";
import { useStore } from "@/lib/store";

export function RolesTicketsTab() {
  const { roles, updateRole } = useStore();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-pixel text-lg uppercase text-cream">Discord Roles &amp; Ticket Multipliers</h2>
        <p className="text-xs text-muted-fg">
          Configure stackable bonus tickets per Discord role. Changes recalculate live giveaway
          entries immediately.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {roles.map((role) => (
          <div key={role.id} className="panel rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: role.color }} />
                <span className="font-semibold text-sm text-cream">{role.name}</span>
              </div>
              <span className="text-[11px] text-muted-fg">{role.memberCount} members</span>
            </div>

            <p className="text-xs text-muted-fg">{role.description}</p>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
              <label className="inline-flex items-center gap-2 text-cream">
                <Ticket className="h-3.5 w-3.5 text-terracotta" />
                Bonus Tickets:
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={role.ticketBonus}
                  onChange={(e) =>
                    updateRole(role.id, { ticketBonus: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-16 rounded border border-border bg-surface px-2 py-1 text-center text-xs text-lime font-bold"
                />
              </label>

              <button
                type="button"
                onClick={() => updateRole(role.id, { autoJoinEligible: !role.autoJoinEligible })}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] uppercase ${
                  role.autoJoinEligible
                    ? "border-lime/60 bg-lime/15 text-lime"
                    : "border-border bg-surface text-muted-fg"
                }`}
              >
                <Zap className="h-3 w-3" />
                Auto-Join: {role.autoJoinEligible ? "ON" : "OFF"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
