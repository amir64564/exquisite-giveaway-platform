"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  Lock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Ticket,
  Users,
  Wallet,
  XCircle,
  Zap,
} from "lucide-react";
import type { Giveaway } from "@/lib/types";
import { useStore } from "@/lib/store";
import { needsDiscordEntry, winnersLabel } from "@/lib/giveawayConfig";
import { calculateMemberTickets } from "@/lib/tickets";
import { CountdownTimer } from "./CountdownTimer";
import { GiveawayDetailModal } from "./GiveawayDetailModal";

function statusStyles(status: Giveaway["status"]): string {
  switch (status) {
    case "LIVE":
      return "border-lime/50 bg-lime/15 text-lime";
    case "UPCOMING":
      return "border-amber/50 bg-amber/15 text-amber";
    case "PAUSED":
      return "border-alert/50 bg-alert/15 text-alert";
    case "COMPLETED":
      return "border-border bg-muted text-muted-fg";
  }
}

export function GiveawayCard({ giveaway }: { giveaway: Giveaway }) {
  const { currentUser, roles, entries, enterGiveaway, verifyMemberRoles } = useStore();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // "Copy URL" links open the matching giveaway.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("g") === giveaway.slug) setModalOpen(true);
  }, [giveaway.slug]);

  const hideEntries = giveaway.advancedOptions?.privateEntryList && currentUser?.accessRole !== "CM" && currentUser?.accessRole !== "ADMIN";

  const giveawayEntries = entries.filter((e) => e.giveawayId === giveaway.id);
  const totalTicketsInPool = giveawayEntries.reduce((s, e) => s + e.snapshotTickets, 0);
  const userEntry = currentUser
    ? giveawayEntries.find((e) => e.memberId === currentUser.id)
    : undefined;

  const breakdown = currentUser
    ? calculateMemberTickets(currentUser, giveaway, roles)
    : null;

  const mandatoryRoleObjs = giveaway.mandatoryRoleIds.map(
    (id) => roles.find((r) => r.id === id) ?? { id, name: giveaway.roleNames?.[id] ?? id }
  );

  const missingRoleIds = new Set(breakdown?.missingMandatoryRoles.map((r) => r.id) ?? []);

  let blockReason: string | null = null;
  if (currentUser) {
    if (currentUser.isBlacklisted) blockReason = "Account is blacklisted";
    else if (needsDiscordEntry(giveaway)) blockReason = "Enter in Discord";
    else if (!currentUser.inServer && !giveaway.advancedOptions?.discordTasksOptional) blockReason = "Not in EXQUISITE Discord server";
    else if (!currentUser.walletAddress) blockReason = "Add public wallet in Profile";
    else if (breakdown && !breakdown.eligible)
      blockReason = `Missing role: ${breakdown.missingMandatoryRoles.map((r) => r.name).join(", ")}`;
  }

  const handleEnter = () => {
    if (!currentUser) {
      setFeedback({ ok: false, msg: "Connect Discord first (top right)." });
      return;
    }
    const res = enterGiveaway(giveaway.id, currentUser.id);
    if (res.ok) {
      setFeedback({ ok: true, msg: "Entered! Your stacked tickets are locked in." });
    } else {
      setFeedback({ ok: false, msg: res.error || "Could not enter." });
    }
  };

  const handleReverify = async () => {
    if (!currentUser) return;
    setVerifying(true);
    const res = await verifyMemberRoles(currentUser.id);
    setVerifying(false);
    setFeedback(
      res.ok
        ? { ok: true, msg: "Discord roles re-verified live." }
        : { ok: false, msg: res.error || "Verification failed." }
    );
  };

  return (
    <>
      <article className="panel flex flex-col justify-between rounded-md p-5 transition-colors hover:border-cream/40">
        <div>
          {/* Top badges */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-fg">
              // {giveaway.collectionTag}
            </span>
            <div className="flex items-center gap-1.5">
              {giveaway.allowAutoJoin && (
                <span className="inline-flex items-center gap-1 rounded border border-periwinkle/60 bg-periwinkle/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-cream">
                  <Zap className="h-3 w-3 text-periwinkle" />
                  Auto-Join
                </span>
              )}
              <span
                className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${statusStyles(
                  giveaway.status
                )}`}
              >
                {giveaway.status}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="text-left group"
          >
            <h3 className="font-pixel text-base uppercase leading-snug text-cream group-hover:text-terracotta transition-colors">
              {giveaway.title}
            </h3>
          </button>
          <p className="mt-1 text-xs font-medium text-terracotta">{giveaway.prizeSummary}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-fg">{giveaway.description}</p>

          {/* Live Countdown + Metrics */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-border/70 py-2.5 text-[11px] text-muted-fg">
            <span className="inline-flex items-center gap-1 text-cream">
              <Users className="h-3.5 w-3.5 text-terracotta" />
              {hideEntries ? "Private entry list" : `${giveawayEntries.length} entrants · ${totalTicketsInPool} tix`}
            </span>
            {giveaway.status === "LIVE" && (
              <CountdownTimer targetIso={giveaway.endsAt} labelPrefix="Ends" />
            )}
            {giveaway.status === "UPCOMING" && (
              <CountdownTimer targetIso={giveaway.startsAt} labelPrefix="Opens" />
            )}
            {(giveaway.status === "COMPLETED" || giveaway.status === "PAUSED") && (
              <span className="font-mono text-[11px]">Winners: {winnersLabel(giveaway)}</span>
            )}
          </div>

          {/* Live Discord Role Verification Pills */}
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-fg">
              <span>Live Role &amp; Gate Checks</span>
              {currentUser && (
                <button
                  type="button"
                  onClick={handleReverify}
                  disabled={verifying}
                  className="inline-flex items-center gap-1 text-periwinkle hover:text-cream"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${verifying ? "animate-spin" : ""}`} />
                  {verifying ? "Checking..." : "Re-verify"}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {currentUser ? (
                <>
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-semibold ${
                      currentUser.inServer
                        ? "border-lime/50 bg-lime/10 text-lime"
                        : "border-alert/60 bg-alert/15 text-alert"
                    }`}
                  >
                    {currentUser.inServer ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> In EXQUISITE Discord
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3 w-3" /> Not in Server
                      </>
                    )}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-semibold ${
                      currentUser.walletAddress
                        ? "border-lime/50 bg-lime/10 text-lime"
                        : "border-alert/60 bg-alert/15 text-alert"
                    }`}
                  >
                    <Wallet className="h-3 w-3" />
                    {currentUser.walletAddress ? "Wallet Saved" : "Add Wallet in Profile"}
                  </span>

                  {mandatoryRoleObjs.map((role) => {
                    const ok = currentUser.inServer && !missingRoleIds.has(role.id);
                    return (
                      <span
                        key={role.id}
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-semibold ${
                          ok
                            ? "border-lime/50 bg-lime/10 text-lime"
                            : "border-alert/60 bg-alert/15 text-alert"
                        }`}
                      >
                        {ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {ok ? `✓ ${role.name}` : `✗ Missing ${role.name}`}
                      </span>
                    );
                  })}

                  {currentUser.isBlacklisted && (
                    <span className="inline-flex items-center gap-1 rounded border border-alert bg-alert/20 px-1.5 py-0.5 font-bold text-alert">
                      <ShieldAlert className="h-3 w-3" /> Blacklisted
                    </span>
                  )}
                </>
              ) : (
                mandatoryRoleObjs.map((role) => (
                  <span
                    key={role.id}
                    className="rounded border border-border bg-surface px-1.5 py-0.5 text-muted-fg"
                  >
                    Requires: {role.name}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Your stacked tickets summary */}
          {currentUser && breakdown && (
            <div className="mt-3 flex items-center justify-between rounded border border-border/80 bg-surface px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-muted-fg">
                <Ticket className="h-3.5 w-3.5 text-terracotta" />
                Your tickets:
              </span>
              <span className="font-pixel text-sm text-lime">
                {blockReason ? 0 : breakdown.totalTickets}
              </span>
            </div>
          )}

          {feedback && (
            <div
              className={`mt-3 rounded border px-2.5 py-1.5 text-[11px] ${
                feedback.ok
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-alert/60 bg-alert/10 text-alert"
              }`}
            >
              {feedback.msg}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-4 flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="brutal-btn brutal-btn-ghost px-3 py-1.5 text-[11px]"
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </button>

          {userEntry ? (
            <span className="inline-flex items-center gap-1.5 rounded border border-lime/50 bg-lime/15 px-3 py-1.5 text-[11px] font-bold uppercase text-lime">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {userEntry.source === "AUTO_JOIN" ? "Auto-Joined" : "Entered"} ({userEntry.snapshotTickets})
            </span>
          ) : giveaway.status === "LIVE" ? (
            blockReason ? (
              <div className="flex items-center gap-1.5">
                {!currentUser?.walletAddress && currentUser?.inServer && !currentUser.isBlacklisted ? (
                  <Link href="/profile" className="brutal-btn brutal-btn-cream px-3 py-1.5 text-[11px]">
                    Add Wallet
                  </Link>
                ) : needsDiscordEntry(giveaway) ? (
                  <span className="rounded border border-amber/60 px-3 py-1.5 text-[11px] text-amber">Enter in Discord</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleReverify}
                    disabled={verifying}
                    title={blockReason}
                    className="brutal-btn brutal-btn-ghost border-alert/60 px-3 py-1.5 text-[11px] text-alert"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Blocked · Re-verify
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleEnter}
                className="brutal-btn brutal-btn-primary px-3 py-1.5 text-[11px]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Enter Now
              </button>
            )
          ) : (
            <span className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2.5 py-1.5 text-[10px] uppercase text-muted-fg">
              <Lock className="h-3 w-3" /> {giveaway.status}
            </span>
          )}
        </div>
      </article>

      {modalOpen && (
        <GiveawayDetailModal giveaway={giveaway} onClose={() => setModalOpen(false)} />
      )}
    </>
  );
}
