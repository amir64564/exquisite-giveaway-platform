"use client";

import React, { useState } from "react";
import { RefreshCw, ShieldAlert, ShieldCheck, Sliders, X } from "lucide-react";
import { useStore } from "@/lib/store";

/**
 * Interactive Demo Mode Role Verification Simulator.
 * Lets the tester toggle Discord roles on/off or simulate leaving the EXQUISITE server
 * and immediately watch eligibility gates, ticket totals, and Auto-Join update live.
 */
export function RoleSimulatorDrawer() {
  const { currentUser, roles, simulateMemberRoles, verifyMemberRoles } = useStore();
  const [open, setOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);

  if (!currentUser) return null;

  const toggleRole = (roleId: string) => {
    const has = currentUser.roleIds.includes(roleId);
    const next = has
      ? currentUser.roleIds.filter((r) => r !== roleId)
      : [...currentUser.roleIds, roleId];
    simulateMemberRoles(currentUser.id, next, true);
  };

  const toggleServer = () => {
    simulateMemberRoles(currentUser.id, currentUser.roleIds, !currentUser.inServer);
  };

  const handleLiveVerify = async () => {
    setVerifying(true);
    await verifyMemberRoles(currentUser.id);
    setVerifying(false);
  };

  return (
    <div className="fixed bottom-4 left-4 z-40">
      {open ? (
        <div className="panel w-72 rounded-md border-periwinkle/70 p-3.5 text-xs shadow-brutal sm:w-80">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <div className="flex items-center gap-1.5 font-bold uppercase text-cream">
              <Sliders className="h-3.5 w-3.5 text-periwinkle" />
              Role Verification Simulator
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-muted-fg hover:text-cream"
              aria-label="Close role simulator"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-muted-fg">
            Test live Discord role gating for{" "}
            <span className="font-semibold text-cream">@{currentUser.discordUsername}</span>.
            Toggle roles or server membership to see giveaway cards &amp; tickets react instantly.
          </p>

          <div className="mt-3 flex items-center justify-between rounded border border-border bg-surface px-2.5 py-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold">
              {currentUser.inServer ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-lime" />
                  <span className="text-lime">In EXQUISITE Discord</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5 text-alert" />
                  <span className="text-alert">Left Server (Blocked)</span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={toggleServer}
              className="rounded border border-border bg-card px-2 py-0.5 text-[10px] uppercase text-cream hover:border-cream/60"
            >
              {currentUser.inServer ? "Simulate Leave" : "Rejoin"}
            </button>
          </div>

          <div className="mt-3 space-y-1.5">
            {roles.map((r) => {
              const active = currentUser.inServer && currentUser.roleIds.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleRole(r.id)}
                  className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                    active
                      ? "border-lime/50 bg-lime/10 text-cream"
                      : "border-border bg-surface text-muted-fg hover:border-cream/40"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: r.color }}
                    />
                    {r.name}
                  </span>
                  <span className="font-mono text-[10px]">
                    {active ? `✓ +${r.ticketBonus}` : "OFF"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
            <span className="text-[10px] text-muted-fg">
              Verified {new Date(currentUser.lastRolesVerifiedAt).toLocaleTimeString()}
            </span>
            <button
              type="button"
              onClick={handleLiveVerify}
              disabled={verifying}
              className="inline-flex items-center gap-1 rounded border border-periwinkle bg-periwinkle/20 px-2.5 py-1 text-[10px] font-bold uppercase text-cream hover:bg-periwinkle/35"
            >
              <RefreshCw className={`h-3 w-3 ${verifying ? "animate-spin" : ""}`} />
              {verifying ? "Checking..." : "Re-verify API"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-md border border-periwinkle/70 bg-card/95 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-cream shadow-brutal hover:border-cream"
        >
          <Sliders className="h-3.5 w-3.5 text-periwinkle" />
          <span className="hidden sm:inline">Role Simulator</span>
          <span className="rounded bg-periwinkle/25 px-1.5 py-0.5 text-[10px] text-cream">
            {currentUser.inServer ? `${currentUser.roleIds.length} roles` : "OUT"}
          </span>
        </button>
      )}
    </div>
  );
}
