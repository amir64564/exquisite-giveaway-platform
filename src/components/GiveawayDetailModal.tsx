"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Wallet,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import type { Giveaway } from "@/lib/types";
import { useStore } from "@/lib/store";
import { needsDiscordEntry, winnersLabel } from "@/lib/giveawayConfig";
import { calculateMemberTickets } from "@/lib/tickets";
import { shortAddress } from "@/lib/wallet";
import { CountdownTimer } from "./CountdownTimer";

export function GiveawayDetailModal({
  giveaway,
  onClose,
}: {
  giveaway: Giveaway;
  onClose: () => void;
}) {
  const { currentUser, roles, members, entries, enterGiveaway, verifyMemberRoles } = useStore();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const isStaff = currentUser?.accessRole === "ADMIN" || currentUser?.accessRole === "CM";
  const giveawayEntries = entries.filter((e) => e.giveawayId === giveaway.id);
  const hideEntries = giveaway.advancedOptions?.privateEntryList && !isStaff;
  const totalTicketsInPool = giveawayEntries.reduce((s, e) => s + e.snapshotTickets, 0);
  const userEntry = currentUser
    ? giveawayEntries.find((e) => e.memberId === currentUser.id)
    : undefined;

  const breakdown = currentUser
    ? calculateMemberTickets(currentUser, giveaway, roles)
    : null;

  const mandatoryRoleObjs = giveaway.mandatoryRoleIds.map(
    (id) => roles.find((r) => r.id === id) ?? { id, name: giveaway.roleNames?.[id] ?? id, color: "#9aa08e" }
  );

  const missingRoleIds = new Set(breakdown?.missingMandatoryRoles.map((r) => r.id) ?? []);

  const canEnter =
    Boolean(currentUser) &&
    giveaway.status === "LIVE" &&
    !userEntry &&
    Boolean(currentUser?.inServer || giveaway.advancedOptions?.discordTasksOptional) &&
    !needsDiscordEntry(giveaway) &&
    !currentUser?.isBlacklisted &&
    Boolean(currentUser?.walletAddress) &&
    Boolean(breakdown?.eligible);

  const handleReverify = async () => {
    if (!currentUser) return;
    setVerifying(true);
    const res = await verifyMemberRoles(currentUser.id);
    setVerifying(false);
    setFeedback(
      res.ok
        ? { ok: true, msg: "Discord roles & server membership re-verified live." }
        : { ok: false, msg: res.error || "Verification failed." }
    );
  };

  const handleEnter = () => {
    if (!currentUser) {
      setFeedback({ ok: false, msg: "Connect Discord first (top right)." });
      return;
    }
    const res = enterGiveaway(giveaway.id, currentUser.id);
    setFeedback(
      res.ok
        ? { ok: true, msg: "Entered! Your stacked tickets are locked in." }
        : { ok: false, msg: res.error || "Could not enter." }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="panel max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-md p-6 shadow-brutal-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-widest text-muted-fg">
              <span>// {giveaway.collectionTag}</span>
              <span>·</span>
              <span className="text-cream">{giveaway.partner}</span>
              <span className="rounded border border-border bg-surface px-2 py-0.5 font-bold text-terracotta">
                {giveaway.status}
              </span>
            </div>
            <h2 className="mt-1.5 font-pixel text-xl uppercase text-cream">{giveaway.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
              <span className="font-semibold text-terracotta">{giveaway.prizeSummary}</span>
              {giveaway.status === "LIVE" && (
                <CountdownTimer targetIso={giveaway.endsAt} labelPrefix="Ends in" />
              )}
              {giveaway.status === "UPCOMING" && (
                <CountdownTimer targetIso={giveaway.startsAt} labelPrefix="Starts in" />
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-border bg-surface p-1.5 text-muted-fg hover:border-cream/50 hover:text-cream"
            aria-label="Close giveaway details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-cream/85">{giveaway.description}</p>

        {needsDiscordEntry(giveaway) && (
          <p className="mt-3 text-xs text-amber">Enter this one in Discord, where you can save the wallet it needs.</p>
        )}

        {/* Stats Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded border border-border bg-surface p-3">
            <div className="text-[10px] uppercase text-muted-fg">Winner Spots</div>
            <div className={`mt-0.5 font-pixel text-cream ${giveaway.allocations?.length ? "text-xs" : "text-lg"}`}>{winnersLabel(giveaway)}</div>
          </div>
          <div className="rounded border border-border bg-surface p-3">
            <div className="text-[10px] uppercase text-muted-fg">Entrants</div>
            <div className="mt-0.5 font-pixel text-lg text-cream">{hideEntries ? "Private" : giveawayEntries.length}</div>
          </div>
          <div className="rounded border border-border bg-surface p-3">
            <div className="text-[10px] uppercase text-muted-fg">Ticket Pool</div>
            <div className="mt-0.5 font-pixel text-lg text-amber">{totalTicketsInPool}</div>
          </div>
          <div className="rounded border border-border bg-surface p-3">
            <div className="text-[10px] uppercase text-muted-fg">Auto-Join</div>
            <div className="mt-0.5 font-pixel text-lg text-periwinkle">
              {giveaway.allowAutoJoin ? "ON" : "OFF"}
            </div>
          </div>
        </div>

        {/* Live Discord Role Verification & Eligibility Checklist */}
        <div className="mt-5 rounded border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-cream">
              <ShieldCheck className="h-4 w-4 text-lime" />
              Live Discord Verification &amp; Eligibility Checklist
            </div>
            {currentUser && (
              <button
                type="button"
                onClick={handleReverify}
                disabled={verifying}
                className="inline-flex items-center gap-1.5 rounded border border-periwinkle bg-periwinkle/20 px-2.5 py-1 text-[10px] font-bold uppercase text-cream hover:bg-periwinkle/35"
              >
                <RefreshCw className={`h-3 w-3 ${verifying ? "animate-spin" : ""}`} />
                {verifying ? "Verifying..." : "Re-verify Discord Roles"}
              </button>
            )}
          </div>

          {!currentUser ? (
            <p className="mt-2 text-xs text-muted-fg">
              Connect your Discord account (top right) to check your live roles and stacked tickets.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-2 text-[11px]">
                {/* Server membership */}
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold ${
                    currentUser.inServer
                      ? "border-lime/50 bg-lime/15 text-lime"
                      : "border-alert/60 bg-alert/15 text-alert"
                  }`}
                >
                  {currentUser.inServer ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> In EXQUISITE Discord
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" /> Not in Server
                    </>
                  )}
                </span>

                {/* Saved Wallet */}
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold ${
                    currentUser.walletAddress
                      ? "border-lime/50 bg-lime/15 text-lime"
                      : "border-alert/60 bg-alert/15 text-alert"
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5" />
                  {currentUser.walletAddress ? (
                    <>Wallet Saved ({shortAddress(currentUser.walletAddress)})</>
                  ) : (
                    <>
                      Add Wallet in{" "}
                      <Link href="/profile" onClick={onClose} className="underline">
                        Profile
                      </Link>
                    </>
                  )}
                </span>

                {/* Blacklist check */}
                {currentUser.isBlacklisted && (
                  <span className="inline-flex items-center gap-1 rounded border border-alert bg-alert/20 px-2 py-1 font-bold text-alert">
                    <ShieldAlert className="h-3.5 w-3.5" /> Blacklisted ({currentUser.blacklistReason ?? "Blocked"})
                  </span>
                )}

                {/* Mandatory roles */}
                {mandatoryRoleObjs.map((role) => {
                  const hasRole = currentUser.inServer && !missingRoleIds.has(role.id);
                  return (
                    <span
                      key={role.id}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold ${
                        hasRole
                          ? "border-lime/50 bg-lime/15 text-lime"
                          : "border-alert/60 bg-alert/15 text-alert"
                      }`}
                    >
                      {hasRole ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {hasRole ? `Role Verified: ${role.name}` : `Missing Role: ${role.name}`}
                    </span>
                  );
                })}
              </div>

              {/* Ticket Breakdown */}
              {breakdown && (
                <div className="rounded border border-border/80 bg-card p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-cream">
                      <Ticket className="h-3.5 w-3.5 text-terracotta" />
                      Your Stacked Ticket Breakdown
                    </span>
                    <span className="font-pixel text-base text-lime">
                      {currentUser.inServer && !currentUser.isBlacklisted ? breakdown.totalTickets : 0} TICKETS
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded border border-border bg-surface px-2 py-0.5 text-cream">
                      Base: +{breakdown.baseTickets}
                    </span>
                    {breakdown.roleBonuses.map((rb) => (
                      <span
                        key={rb.role.id}
                        className="rounded border px-2 py-0.5 text-cream"
                        style={{ borderColor: rb.role.color, backgroundColor: `${rb.role.color}20` }}
                      >
                        {rb.role.name}: +{rb.bonus}
                      </span>
                    ))}
                    {breakdown.capped && giveaway.maxTicketsCap && (
                      <span className="rounded border border-amber/60 bg-amber/15 px-2 py-0.5 text-amber">
                        Capped at {giveaway.maxTicketsCap}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Role Bonus Rules Table */}
        <div className="mt-4 rounded border border-border bg-surface p-4 text-xs">
          <div className="font-bold uppercase text-cream">Role Multipliers &amp; Overrides</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {[
              ...roles,
              ...Object.keys(giveaway.roleBonusOverrides)
                .filter((id) => !roles.some((r) => r.id === id))
                .map((id) => ({ id, name: giveaway.roleNames?.[id] ?? id, color: "#9aa08e", ticketBonus: 0 })),
            ]
              .filter((r) => (giveaway.roleBonusOverrides[r.id] ?? r.ticketBonus) > 0 || giveaway.mandatoryRoleIds.includes(r.id))
              .map((r) => {
              const override = giveaway.roleBonusOverrides[r.id];
              const effectiveBonus = override !== undefined ? override : r.ticketBonus;
              const isMandatory = giveaway.mandatoryRoleIds.includes(r.id);
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded border border-border/70 bg-card px-2.5 py-1.5"
                >
                  <span className="flex items-center gap-1.5 text-cream">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
                    {r.name}
                    {isMandatory && (
                      <span className="rounded bg-alert/20 px-1 py-0.5 text-[9px] font-bold text-alert">
                        REQ
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[11px] text-lime">
                    +{effectiveBonus} {override !== undefined ? "(override)" : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Entrants List (Wallets ONLY shown to CM / ADMIN) */}
        <div className="mt-4 rounded border border-border bg-surface p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-bold uppercase text-cream">
              <Users className="h-3.5 w-3.5 text-periwinkle" />
              Current Entrants {hideEntries ? "(private)" : `(${giveawayEntries.length})`}
            </span>
            <span className="text-[10px] text-muted-fg">
              {isStaff ? "CM/Admin View: Wallets visible" : "Public View: Wallets private"}
            </span>
          </div>
          {hideEntries ? (
            <p className="mt-2 text-muted-fg">The entry list for this giveaway is private.</p>
          ) : giveawayEntries.length === 0 ? (
            <p className="mt-2 text-muted-fg">No entries yet.</p>
          ) : (
            <div className="mt-2 max-h-44 overflow-y-auto divide-y divide-border/50">
              {giveawayEntries.map((entry) => {
                const mem = members.find((m) => m.id === entry.memberId);
                if (!mem) return null;
                return (
                  <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-cream">@{mem.discordUsername}</span>
                      <span className="rounded border border-border bg-card px-1.5 py-0.5 text-[9px] uppercase text-muted-fg">
                        {entry.source === "AUTO_JOIN" ? "Auto-Join" : "Manual"}
                      </span>
                      {!mem.inServer && (
                        <span className="rounded border border-alert/60 bg-alert/15 px-1.5 py-0.5 text-[9px] font-bold text-alert">
                          LEFT SERVER
                        </span>
                      )}
                      {mem.isBlacklisted && (
                        <span className="rounded border border-alert bg-alert/20 px-1.5 py-0.5 text-[9px] font-bold text-alert">
                          BLACKLISTED
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      {isStaff && (
                        <span className="text-muted-fg">
                          {mem.walletAddress ? shortAddress(mem.walletAddress) : "No wallet"}
                        </span>
                      )}
                      <span className="font-bold text-lime">{entry.snapshotTickets} tix</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Bar */}
        {feedback && (
          <div
            className={`mt-4 rounded border px-3 py-2 text-xs ${
              feedback.ok
                ? "border-lime/50 bg-lime/10 text-lime"
                : "border-alert/60 bg-alert/10 text-alert"
            }`}
          >
            {feedback.msg}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex items-center gap-2 text-[11px] text-muted-fg">
            <Zap className="h-3.5 w-3.5 text-periwinkle" />
            {giveaway.allowAutoJoin ? (
              <span>
                Auto-Join supported —{" "}
                <Link href="/auto-join" onClick={onClose} className="text-cream underline">
                  manage opt-in
                </Link>
              </span>
            ) : (
              <span>Manual entry only</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="brutal-btn brutal-btn-ghost">
              Close
            </button>
            {userEntry ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-lime/50 bg-lime/15 px-3 py-2 text-xs font-bold uppercase text-lime">
                <CheckCircle2 className="h-4 w-4" />
                Entered ({userEntry.snapshotTickets} tix)
              </span>
            ) : giveaway.status === "LIVE" ? (
              <button
                type="button"
                onClick={handleEnter}
                disabled={!canEnter}
                className="brutal-btn brutal-btn-primary"
              >
                {canEnter ? (
                  <>
                    <Sparkles className="h-4 w-4" /> Enter Giveaway
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4" /> Entry Blocked
                  </>
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-2 text-xs uppercase text-muted-fg">
                <Lock className="h-3.5 w-3.5" /> {giveaway.status}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
