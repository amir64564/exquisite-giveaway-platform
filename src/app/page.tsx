"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Shield, Sparkles, Ticket, Trophy, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { GiveawayCard } from "@/components/GiveawayCard";
import { shortAddress } from "@/lib/wallet";

export default function HomePage() {
  const { giveaways, roles, winners, entries, members, currentUser } = useStore();
  const [filter, setFilter] = useState<"ALL" | "LIVE" | "UPCOMING" | "COMPLETED">("ALL");

  const filteredGiveaways = giveaways.filter((g) => {
    if (filter === "ALL") return true;
    return g.status === filter;
  });

  const liveCount = giveaways.filter((g) => g.status === "LIVE").length;
  const activeMembersCount = members.filter((m) => m.isActive).length;

  return (
    <div className="space-y-16">
      {/* § 01 HERO */}
      <section
        data-compas-section="HERO"
        className="panel relative overflow-hidden rounded-md p-6 sm:p-10"
      >
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <div className="section-eyebrow">§ 01 // EXQUISITE × COMPAS BY HARTO</div>
            <h1 className="mt-3 font-pixel text-3xl uppercase leading-tight tracking-tight text-cream sm:text-5xl">
              EXQUISITE GIVEAWAYS.
              <span className="block text-terracotta">ROLES STACK TICKETS.</span>
            </h1>
            <p className="mt-4 max-w-2xl font-serif text-base leading-relaxed text-cream/85 sm:text-lg">
              Connect Discord once, paste your public wallet address once — no WalletConnect
              popups, ever. Stack Discord role multipliers, opt into Auto-Join, and verify every
              automatic or manual winner transparently.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/giveaways" className="brutal-btn brutal-btn-primary">
                <Sparkles className="h-4 w-4" />
                Explore Live Giveaways ({liveCount})
              </Link>
              <Link href="/profile" className="brutal-btn brutal-btn-cream">
                Setup One-Time Profile
              </Link>
              <Link href="/admin" className="brutal-btn brutal-btn-ghost">
                Open Admin Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded border border-border bg-surface p-4">
                <div className="text-[10px] uppercase text-muted-fg">// LIVE DROPS</div>
                <div className="mt-1 font-pixel text-2xl text-lime">{liveCount}</div>
              </div>
              <div className="rounded border border-border bg-surface p-4">
                <div className="text-[10px] uppercase text-muted-fg">// ENTRIES</div>
                <div className="mt-1 font-pixel text-2xl text-cream">{entries.length}</div>
              </div>
              <div className="rounded border border-border bg-surface p-4">
                <div className="text-[10px] uppercase text-muted-fg">// WINNERS</div>
                <div className="mt-1 font-pixel text-2xl text-amber">{winners.length}</div>
              </div>
              <div className="rounded border border-border bg-surface p-4">
                <div className="text-[10px] uppercase text-muted-fg">// ACTIVE HIVE</div>
                <div className="mt-1 font-pixel text-2xl text-terracotta">
                  {activeMembersCount}/{members.length}
                </div>
              </div>
            </div>

            {currentUser && (
              <div className="mt-3 rounded border border-border bg-card p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-fg">Signed in as</span>
                  <span className="font-semibold text-cream">@{currentUser.discordUsername}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-muted-fg">Saved wallet</span>
                  <span className="text-cream">{shortAddress(currentUser.walletAddress)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-muted-fg">Auto-Join</span>
                  <span className={currentUser.autoJoinEnabled ? "text-lime" : "text-muted-fg"}>
                    {currentUser.autoJoinEnabled ? "ACTIVE" : "OFF"}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* § 02 GIVEAWAYS */}
      <section data-compas-section="GIVEAWAYS" className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="section-eyebrow">§ 02 // ACTIVE & UPCOMING RAFFLES</div>
            <h2 className="mt-1 font-pixel text-2xl uppercase text-cream">Giveaway Board</h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "LIVE", "UPCOMING", "COMPLETED"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded border px-3 py-1.5 text-xs uppercase tracking-wider transition-colors ${
                  filter === tab
                    ? "border-terracotta bg-terracotta text-bg font-bold"
                    : "border-border bg-card text-muted-fg hover:text-cream"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {filteredGiveaways.map((g) => (
            <GiveawayCard key={g.id} giveaway={g} />
          ))}
        </div>
      </section>

      {/* § 03 AUTO-JOIN & ROLE TICKET STACKING */}
      <section data-compas-section="AUTOJOIN" className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="section-eyebrow">§ 03 // ROLE MULTIPLIERS & AUTO-JOIN</div>
            <h2 className="mt-1 font-pixel text-2xl uppercase text-cream">
              Stack Discord Roles, Enter Automatically
            </h2>
          </div>
          <Link href="/auto-join" className="text-xs uppercase text-terracotta hover:underline">
            Manage Auto-Join →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {roles.map((role) => (
            <div key={role.id} className="panel flex flex-col justify-between rounded-md p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: role.color }}
                  />
                  {role.autoJoinEligible ? (
                    <span className="inline-flex items-center gap-1 rounded bg-lime/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-lime">
                      <Zap className="h-2.5 w-2.5" /> Auto-Join
                    </span>
                  ) : (
                    <span className="text-[9px] uppercase text-muted-fg">Manual Only</span>
                  )}
                </div>
                <h3 className="mt-2 font-semibold text-sm text-cream">{role.name}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-fg">{role.description}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-xs">
                <span className="inline-flex items-center gap-1 text-terracotta font-bold">
                  <Ticket className="h-3.5 w-3.5" /> +{role.ticketBonus} TIX
                </span>
                <span className="text-[10px] text-muted-fg">{role.memberCount} members</span>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="panel rounded-md p-4 text-xs">
            <Shield className="h-5 w-5 text-terracotta" />
            <h3 className="mt-2 font-semibold text-cream">Zero Private Keys, No WalletConnect</h3>
            <p className="mt-1 text-muted-fg leading-relaxed">
              Members connect Discord via OAuth2 and paste their public 0x address once. Our
              validator actively blocks accidental private key or seed phrase pastes.
            </p>
          </div>
          <div className="panel rounded-md p-4 text-xs">
            <Zap className="h-5 w-5 text-lime" />
            <h3 className="mt-2 font-semibold text-cream">Consent-First Auto-Join</h3>
            <p className="mt-1 text-muted-fg leading-relaxed">
              Eligible role holders grant one-time Auto-Join consent and are entered automatically
              whenever matching giveaways launch — with instant opt-out anytime.
            </p>
          </div>
          <div className="panel rounded-md p-4 text-xs">
            <CheckCircle2 className="h-5 w-5 text-amber" />
            <h3 className="mt-2 font-semibold text-cream">Automatic + Manual Selection</h3>
            <p className="mt-1 text-muted-fg leading-relaxed">
              Run cryptographically unbiased weighted draws or manually pick active community
              contributors for limited spots — every winner is tagged &amp; auditable.
            </p>
          </div>
        </div>
      </section>

      {/* § 04 RECENT WINNERS */}
      <section data-compas-section="WINNERS" className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="section-eyebrow">§ 04 // VERIFIED OUTCOMES</div>
            <h2 className="mt-1 font-pixel text-2xl uppercase text-cream">Recent Winners</h2>
          </div>
          <Link href="/winners" className="text-xs uppercase text-terracotta hover:underline">
            Full Winners &amp; Draw History →
          </Link>
        </div>

        <div className="panel overflow-x-auto rounded-md">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface text-[10px] uppercase tracking-wider text-muted-fg">
              <tr>
                <th className="px-4 py-3">Giveaway</th>
                <th className="px-4 py-3">Winner</th>
                <th className="px-4 py-3">Wallet</th>
                <th className="px-4 py-3">Tickets</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {winners.slice(0, 5).map((w) => (
                <tr key={w.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium text-cream">{w.giveawayTitle}</td>
                  <td className="px-4 py-3 text-cream">@{w.discordUsername}</td>
                  <td className="px-4 py-3 text-muted-fg">{shortAddress(w.walletAddress)}</td>
                  <td className="px-4 py-3 font-bold text-lime">{w.totalTickets}</td>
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
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-[11px] text-amber">
                      <Trophy className="h-3 w-3" /> {w.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
