"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Lock, Sparkles, Ticket, Users, Zap } from "lucide-react";
import type { Giveaway } from "@/lib/types";
import { useStore } from "@/lib/store";
import { calculateMemberTickets } from "@/lib/tickets";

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
  const { currentUser, roles, entries, enterGiveaway } = useStore();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const giveawayEntries = entries.filter((e) => e.giveawayId === giveaway.id);
  const totalTicketsInPool = giveawayEntries.reduce((s, e) => s + e.snapshotTickets, 0);
  const userEntry = currentUser
    ? giveawayEntries.find((e) => e.memberId === currentUser.id)
    : undefined;

  const breakdown = currentUser
    ? calculateMemberTickets(currentUser, giveaway, roles)
    : null;

  const mandatoryRoleObjs = giveaway.mandatoryRoleIds
    .map((id) => roles.find((r) => r.id === id))
    .filter(Boolean);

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

  return (
    <article className="panel flex flex-col justify-between rounded-md p-5 transition-colors hover:border-cream/40">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-fg">
            // {giveaway.collectionTag}
          </span>
          <div className="flex items-center gap-1.5">
            {giveaway.allowAutoJoin && (
              <span className="inline-flex items-center gap-1 rounded border border-periwinkle/60 bg-periwinkle/15 px-2 py-0.5 text-[10px] uppercase text-cream">
                <Zap className="h-3 w-3 text-lime" /> Auto-Join
              </span>
            )}
            <span
              className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusStyles(
                giveaway.status
              )}`}
            >
              {giveaway.status}
            </span>
          </div>
        </div>

        <h3 className="font-serif text-xl font-semibold leading-snug text-cream">
          {giveaway.title}
        </h3>
        <div className="mt-1 text-xs text-terracotta">{giveaway.partner}</div>
        <p className="mt-3 text-xs leading-relaxed text-muted-fg">{giveaway.description}</p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded border border-border/80 bg-surface p-3 text-xs">
          <div>
            <div className="text-[10px] uppercase text-muted-fg">Prize / Spots</div>
            <div className="mt-0.5 font-semibold text-cream">{giveaway.prizeSummary}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-muted-fg">Entries / Pool</div>
            <div className="mt-0.5 flex items-center gap-1.5 font-semibold text-cream">
              <Users className="h-3.5 w-3.5 text-terracotta" />
              {giveawayEntries.length} ({totalTicketsInPool} tix)
            </div>
          </div>
          <div className="col-span-2 border-t border-border/60 pt-2 flex items-center justify-between text-[11px] text-muted-fg">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Ends {new Date(giveaway.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </span>
            <span>
              Required:{" "}
              {mandatoryRoleObjs.length > 0
                ? mandatoryRoleObjs.map((r) => r!.name).join(", ")
                : "Any member"}
            </span>
          </div>
        </div>

        {/* User stacked ticket breakdown */}
        {breakdown && (
          <div className="mt-3 rounded border border-border/80 bg-card p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-fg">
                <Ticket className="h-3.5 w-3.5 text-terracotta" /> Your Ticket Power
              </span>
              {breakdown.eligible ? (
                <span className="font-pixel text-sm text-lime">
                  {breakdown.totalTickets} TIX
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-alert">
                  <Lock className="h-3 w-3" /> Ineligible
                </span>
              )}
            </div>

            {breakdown.eligible ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] text-muted-fg">
                <span className="rounded bg-surface px-1.5 py-0.5">
                  Base +{breakdown.baseTickets}
                </span>
                {breakdown.roleBonuses.map(({ role, bonus }) => (
                  <span
                    key={role.id}
                    className="rounded border px-1.5 py-0.5 text-cream"
                    style={{ borderColor: role.color }}
                  >
                    {role.name} +{bonus}
                  </span>
                ))}
                {breakdown.capped && (
                  <span className="rounded bg-amber/20 px-1.5 py-0.5 text-amber">
                    Cap {giveaway.maxTicketsCap}
                  </span>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-[11px] text-alert">
                Missing mandatory role:{" "}
                {breakdown.missingMandatoryRoles.map((r) => r.name).join(", ")}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2">
        {feedback && (
          <div
            className={`rounded border px-3 py-2 text-[11px] ${
              feedback.ok
                ? "border-lime/50 bg-lime/10 text-lime"
                : "border-alert/50 bg-alert/10 text-alert"
            }`}
          >
            {feedback.msg}
          </div>
        )}

        <div className="flex items-center gap-2">
          {userEntry ? (
            <div className="flex flex-1 items-center justify-center gap-1.5 rounded border border-lime/50 bg-lime/10 px-3 py-2.5 text-xs font-semibold uppercase text-lime">
              <CheckCircle2 className="h-4 w-4" />
              {userEntry.source === "AUTO_JOIN" ? "Auto-Joined" : "Entered"} ({userEntry.snapshotTickets} tix)
            </div>
          ) : giveaway.status === "LIVE" ? (
            <button
              type="button"
              onClick={handleEnter}
              disabled={!currentUser || (breakdown !== null && !breakdown.eligible)}
              className="brutal-btn brutal-btn-primary flex-1"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Enter Giveaway
            </button>
          ) : giveaway.status === "UPCOMING" ? (
            <Link href="/auto-join" className="brutal-btn brutal-btn-ghost flex-1">
              Enable Auto-Join
            </Link>
          ) : (
            <Link href="/winners" className="brutal-btn brutal-btn-ghost flex-1">
              View Winners
            </Link>
          )}

          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            className="brutal-btn brutal-btn-ghost px-3"
          >
            {detailsOpen ? "Hide" : "Info"}
          </button>
        </div>

        {detailsOpen && (
          <div className="rounded border border-border bg-surface p-3 text-[11px] text-muted-fg space-y-1">
            <div>
              <strong className="text-cream">Starts:</strong>{" "}
              {new Date(giveaway.startsAt).toLocaleString()}
            </div>
            <div>
              <strong className="text-cream">Ends:</strong>{" "}
              {new Date(giveaway.endsAt).toLocaleString()}
            </div>
            <div>
              <strong className="text-cream">Duplicate Protection:</strong>{" "}
              {giveaway.preventDuplicateWinners ? "Enabled (1 win max per member)" : "Off"}
            </div>
            <div>
              <strong className="text-cream">Max Ticket Cap:</strong>{" "}
              {giveaway.maxTicketsCap ?? "Uncapped"}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
