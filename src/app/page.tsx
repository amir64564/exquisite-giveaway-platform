"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Shield, Sparkles, Ticket, Trophy, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { GiveawayCard } from "@/components/GiveawayCard";
import { CompasHeroStage } from "@/components/CompasSquad";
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
      {/* § 01 HERO + INTERACTIVE COMPAS SQUAD STAGE */}
      <section
        data-compas-section="HERO"
        className="panel relative overflow-hidden rounded-md p-6 sm:p-8 lg:p-10"
      >
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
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
              <Link href="/auto-join" className="brutal-btn brutal-btn-ghost">
                <Zap className="h-4 w-4 text-periwinkle" />
                Auto-Join
              </Link>
            </div>

            {/* Compact Live Stats Strip */}
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded border border-border bg-surface p-3">
                <div className="text-[10px] uppercase text-muted-fg">// LIVE DROPS</div>
                <div className="mt-0.5 font-pixel text-xl text-lime">{liveCount}</div>
              </div>
              <div className="rounded border border-border bg-surface p-3">
                <div className="text-[10px] uppercase text-muted-fg">// ENTRIES</div>
                <div className="mt-0.5 font-pixel text-xl text-cream">{entries.length}</div>
              </div>
              <div className="rounded border border-border bg-surface p-3">
                <div className="text-[10px] uppercase text-muted-fg">// WINNERS</div>
                <div className="mt-0.5 font-pixel text-xl text-amber">{winners.length}</div>
              </div>
              <div className="rounded border border-border bg-surface p-3">
                <div className="text-[10px] uppercase text-muted-fg">// ACTIVE HIVE</div>
                <div className="mt-0.5 font-pixel text-xl text-terracotta">{activeMembersCount}</div>
              </div>
            </div>
          </div>

          {/* Framed Interactive 4-Character Compas Companion Stage */}
          <div className="lg:col-span-5">
            <CompasHeroStage />
          </div>
        </div>
      </section>

      {/* § 02 GIVEAWAYS */}
      <section data-compas-section="GIVEAWAYS" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="section-eyebrow">§ 02 // LIVE &amp; UPCOMING DROPS</div>
            <h2 className="mt-1 font-pixel text-2xl uppercase text-cream">Community Giveaways</h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "LIVE", "UPCOMING", "COMPLETED"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded border px-3 py-1.5 text-xs uppercase transition-colors ${
                  filter === tab
                    ? "border-terracotta bg-terracotta font-bold text-bg"
                    : "border-border bg-card text-muted-fg hover:text-cream"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredGiveaways.map((g) => (
            <GiveawayCard key={g.id} giveaway={g} />
          ))}
        </div>
      </section>

      {/* § 03 ROLE MULTIPLIERS & AUTO-JOIN */}
      <section data-compas-section="AUTOJOIN" className="grid gap-6 lg:grid-cols-12">
        <div className="panel rounded-md p-6 lg:col-span-7">
          <div className="section-eyebrow">§ 03 // STACKABLE DISCORD ROLES</div>
          <h2 className="mt-1 font-pixel text-xl uppercase text-cream">Role-Based Ticket Matrix</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted-fg">
            Hold multiple EXQUISITE Discord roles? Your bonuses stack automatically on top of base
            tickets and are re-verified live at draw time.
          </p>

          <div className="mt-4 space-y-2.5">
            {roles.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-surface px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: r.color }}
                  />
                  <div>
                    <div className="font-semibold text-cream">{r.name}</div>
                    <div className="text-[11px] text-muted-fg">{r.description}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {r.autoJoinEligible && (
                    <span className="rounded border border-periwinkle/60 bg-periwinkle/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-cream">
                      Auto-Join
                    </span>
                  )}
                  <span className="rounded border border-lime/50 bg-lime/15 px-2.5 py-0.5 font-mono font-bold text-lime">
                    +{r.ticketBonus} tix
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel flex flex-col justify-between rounded-md p-6 lg:col-span-5">
          <div>
            <div className="section-eyebrow">§ 04 // ZERO WALLETCONNECT</div>
            <h2 className="mt-1 font-pixel text-xl uppercase text-cream">Safe One-Time Setup</h2>
            <ul className="mt-4 space-y-3 text-xs text-cream/85">
              <li className="flex items-start gap-2.5">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-lime" />
                <span>
                  <strong className="text-cream">Public 0x address only:</strong> Paste your
                  Ethereum address once. Private keys and seed phrases are actively blocked.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-periwinkle" />
                <span>
                  <strong className="text-cream">Live Discord Role Gate:</strong> Server membership
                  and mandatory roles are verified before entry and re-checked at draw time.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                <span>
                  <strong className="text-cream">Transparent Draws:</strong> Weighted cryptographic
                  RNG + Manual Admin selection, both stamped with SHA-256 audit hashes.
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-6 rounded border border-border bg-surface p-4 text-xs">
            <div className="text-[10px] uppercase text-muted-fg">// YOUR CURRENT STATUS</div>
            {currentUser ? (
              <div className="mt-2 space-y-1">
                <div className="text-cream">
                  Signed in as <strong>@{currentUser.discordUsername}</strong>
                </div>
                <div className="text-muted-fg">
                  Wallet: <span className="font-mono text-cream">{shortAddress(currentUser.walletAddress)}</span>
                </div>
                <div className="text-muted-fg">
                  Auto-Join:{" "}
                  <span className={currentUser.autoJoinEnabled ? "text-lime" : "text-amber"}>
                    {currentUser.autoJoinEnabled ? "ENABLED" : "OFF"}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-muted-fg">Connect Discord (top right) to view your status.</p>
            )}
            <Link
              href="/profile"
              className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase text-terracotta hover:underline"
            >
              Manage Profile <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* § 05 RECENT WINNERS PREVIEW */}
      <section data-compas-section="WINNERS" className="panel rounded-md p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="section-eyebrow">§ 05 // VERIFIED RESULTS</div>
            <h2 className="mt-1 font-pixel text-xl uppercase text-cream">Recent Winners</h2>
          </div>
          <Link href="/winners" className="brutal-btn brutal-btn-ghost text-xs">
            <Trophy className="h-4 w-4 text-amber" />
            View Full Winners Hall
          </Link>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {winners.slice(0, 3).map((w) => (
            <div key={w.id} className="rounded border border-border bg-surface p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cream">@{w.discordUsername}</span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    w.selectionMethod === "AUTOMATIC"
                      ? "border-periwinkle/60 bg-periwinkle/20 text-cream"
                      : "border-terracotta/60 bg-terracotta/20 text-terracotta"
                  }`}
                >
                  {w.selectionMethod}
                </span>
              </div>
              <div className="mt-1 truncate text-muted-fg">{w.giveawayTitle}</div>
              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-muted-fg">
                <span>{shortAddress(w.walletAddress)}</span>
                <span className="text-lime">{w.totalTickets} tix</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
