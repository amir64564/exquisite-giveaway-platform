"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { isMemberAutoJoinEligible } from "@/lib/tickets";

export default function AutoJoinPage() {
  const { currentUser, roles, giveaways, entries, toggleAutoJoin } = useStore();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const eligibleRoles = roles.filter((r) => r.autoJoinEligible);
  const userQualifyingRoles = currentUser ? isMemberAutoJoinEligible(currentUser, roles) : [];
  const autoEntries = currentUser
    ? entries.filter((e) => e.memberId === currentUser.id && e.source === "AUTO_JOIN")
    : [];

  const handleToggle = () => {
    if (!currentUser) return;
    const next = !currentUser.autoJoinEnabled;
    const res = toggleAutoJoin(currentUser.id, next);
    if (res.ok) {
      setNotice({
        ok: true,
        text: next
          ? `Auto-Join turned ON. ${res.autoEnteredCount} new live giveaway(s) auto-entered.`
          : "Auto-Join turned OFF.",
      });
    } else {
      setNotice({ ok: false, text: res.error || "Unable to toggle Auto-Join." });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="section-eyebrow">§ AUTO-JOIN // DISCORD ROLE AUTOMATION</div>
        <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">Auto-Join Hub</h1>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-fg">
          Enable Auto-Join once with your permission. Whenever EXQUISITE launches a giveaway that
          matches your synced Discord roles, our platform enters you automatically with your full
          stacked ticket multiplier.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="panel rounded-md p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase text-cream">
                Your Auto-Join Permission
              </div>
              <div className="mt-1 text-xs text-muted-fg">
                {currentUser
                  ? `Signed in as @${currentUser.discordUsername} · ${userQualifyingRoles.length} qualifying role(s)`
                  : "Connect Discord in the top bar to manage Auto-Join."}
              </div>
            </div>

            {currentUser ? (
              <button
                type="button"
                onClick={handleToggle}
                className={`brutal-btn ${
                  currentUser.autoJoinEnabled ? "brutal-btn-cream" : "brutal-btn-primary"
                }`}
              >
                <Zap className="h-4 w-4" />
                {currentUser.autoJoinEnabled ? "Disable Auto-Join" : "Enable Auto-Join"}
              </button>
            ) : (
              <Link href="/profile" className="brutal-btn brutal-btn-primary">
                Connect Discord
              </Link>
            )}
          </div>

          {notice && (
            <div
              className={`mt-4 rounded border px-3 py-2 text-xs ${
                notice.ok
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-alert/50 bg-alert/10 text-alert"
              }`}
            >
              {notice.text}
            </div>
          )}

          <div className="mt-6 border-t border-border pt-5">
            <div className="text-xs font-semibold uppercase text-cream">
              Admin-Approved Auto-Join Roles ({eligibleRoles.length})
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {eligibleRoles.map((role) => {
                const hasRole = currentUser?.roleIds.includes(role.id) ?? false;
                return (
                  <div
                    key={role.id}
                    className="flex items-center justify-between rounded border border-border bg-surface p-3 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: role.color }}
                      />
                      <div>
                        <div className="font-semibold text-cream">{role.name}</div>
                        <div className="text-[10px] text-muted-fg">+{role.ticketBonus} bonus tickets</div>
                      </div>
                    </div>
                    {hasRole ? (
                      <CheckCircle2 className="h-4 w-4 text-lime" />
                    ) : (
                      <span className="text-[10px] text-muted-fg">Not held</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="panel rounded-md p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-cream">
            <ShieldCheck className="h-4 w-4 text-lime" />
            Your Auto-Joined Giveaways ({autoEntries.length})
          </div>
          <div className="mt-4 space-y-2.5">
            {autoEntries.length === 0 ? (
              <p className="text-xs text-muted-fg">
                No auto-joined giveaways yet. Enable Auto-Join to enter live eligible drops
                automatically.
              </p>
            ) : (
              autoEntries.map((ent) => {
                const g = giveaways.find((x) => x.id === ent.giveawayId);
                return (
                  <div
                    key={ent.id}
                    className="rounded border border-border bg-surface p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-cream">{g?.title ?? ent.giveawayId}</span>
                      <span className="font-pixel text-xs text-lime">{ent.snapshotTickets} TIX</span>
                    </div>
                    <div className="mt-1 text-[10px] text-muted-fg">
                      Auto-entered {new Date(ent.enteredAt).toLocaleString()}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
