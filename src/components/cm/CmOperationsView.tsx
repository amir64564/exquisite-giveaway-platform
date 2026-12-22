"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CreateGiveawayWizard } from "./CreateGiveawayWizard";
import {
  Briefcase,
  Check,
  Copy,
  Dices,
  Download,
  Gift,
  Lock,
  Plus,
  Trophy,
  Users,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { GiveawaysTab } from "@/components/admin/GiveawaysTab";
import { WinnerSelectionTab } from "@/components/admin/WinnerSelectionTab";
import { downloadWinnersCsv, formatDiscordAnnouncement } from "@/lib/export";
import type { WinnerStatus } from "@/lib/types";

type CmSubTab = "CREATE" | "GIVEAWAYS" | "INSPECTOR" | "WINNERS" | "DRAW";

export function CmOperationsView({ embeddedInAdmin = false }: { embeddedInAdmin?: boolean }) {
  const {
    currentUser,
    giveaways,
    entries,
    members,
    roles,
    winners,
    settings,
    updateWinnerStatus,
  } = useStore();
  const [subTab, setSubTab] = useState<CmSubTab>("GIVEAWAYS");
  const [inspectGiveawayId, setInspectGiveawayId] = useState(giveaways[0]?.id ?? "");
  const [copied, setCopied] = useState(false);

  const isAdmin = currentUser?.accessRole === "ADMIN";
  const canRunDraws = isAdmin || settings.teamPermissions.cmCanRunDraws;
  const canUpdateStatus = isAdmin || settings.teamPermissions.cmCanUpdateWinnerStatus;
  const canExport = isAdmin || settings.teamPermissions.cmCanExportWallets;

  const selectedGiveaway =
    giveaways.find((g) => g.id === inspectGiveawayId) ?? giveaways[0];

  const inspectedEntries = selectedGiveaway
    ? entries.filter((e) => e.giveawayId === selectedGiveaway.id)
    : [];
  const inspectedWinners = selectedGiveaway
    ? winners.filter((w) => w.giveawayId === selectedGiveaway.id)
    : [];

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;

  const handleCopyAnnouncement = async (list = winners, title?: string) => {
    const text = formatDiscordAnnouncement(list, title);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {!embeddedInAdmin && (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="section-eyebrow">§ CM // COLLAB MANAGER OPERATIONS</div>
            <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">CM Operations Panel</h1>
            <p className="mt-1 text-xs text-muted-fg">
              Manage live giveaways, inspect entrant roles &amp; tickets, review winners &amp;
              wallets, and export collab lists. Admin-only platform settings stay locked.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
          <Link href="/create" className="brutal-btn brutal-btn-primary text-xs">
            <Plus className="h-4 w-4" /> Create Giveaway
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded border border-amber/60 bg-amber/15 px-3 py-1.5 text-xs font-bold uppercase text-amber">
            <Briefcase className="h-3.5 w-3.5" />
            {isAdmin ? "ADMIN VIEWING CM OPS" : "CM ACCESS"}
          </span>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setSubTab("GIVEAWAYS")}
          className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold uppercase ${
            subTab === "GIVEAWAYS"
              ? "border-amber bg-amber text-bg"
              : "border-border bg-card text-muted-fg hover:text-cream"
          }`}
        >
          <Gift className="h-3.5 w-3.5" /> Giveaways (Live / Edit)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("CREATE")}
          className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold uppercase ${
            subTab === "CREATE"
              ? "border-amber bg-amber text-bg"
              : "border-border bg-card text-muted-fg hover:text-cream"
          }`}
        >
          <Plus className="h-3.5 w-3.5" /> Create
        </button>
        <button
          type="button"
          onClick={() => setSubTab("INSPECTOR")}
          className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold uppercase ${
            subTab === "INSPECTOR"
              ? "border-amber bg-amber text-bg"
              : "border-border bg-card text-muted-fg hover:text-cream"
          }`}
        >
          <Users className="h-3.5 w-3.5" /> Entrants &amp; Roles Inspector
        </button>
        <button
          type="button"
          onClick={() => setSubTab("WINNERS")}
          className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold uppercase ${
            subTab === "WINNERS"
              ? "border-amber bg-amber text-bg"
              : "border-border bg-card text-muted-fg hover:text-cream"
          }`}
        >
          <Trophy className="h-3.5 w-3.5" /> Winners, Wallets &amp; CSV
        </button>
        {canRunDraws && (
          <button
            type="button"
            onClick={() => setSubTab("DRAW")}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold uppercase ${
              subTab === "DRAW"
                ? "border-amber bg-amber text-bg"
                : "border-border bg-card text-muted-fg hover:text-cream"
            }`}
          >
            <Dices className="h-3.5 w-3.5" /> Winner Selection
          </button>
        )}
      </div>

      {/* Tab Content */}
      {subTab === "GIVEAWAYS" && <GiveawaysTab showCreate={embeddedInAdmin} />}

      {subTab === "CREATE" && <CreateGiveawayWizard embedded />}

      {subTab === "INSPECTOR" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-pixel text-lg uppercase text-cream">
                Giveaway Entrants &amp; Roles Inspector
              </h2>
              <p className="text-xs text-muted-fg">
                Full CM visibility into every entrant&apos;s Discord roles, stacked ticket count,
                server status, and saved public wallet address.
              </p>
            </div>
            <select
              value={selectedGiveaway?.id ?? ""}
              onChange={(e) => setInspectGiveawayId(e.target.value)}
              className="rounded border border-border bg-card px-3 py-2 text-xs text-cream"
            >
              {giveaways.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.status})
                </option>
              ))}
            </select>
          </div>

          <div className="panel overflow-x-auto rounded-md">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface text-[10px] uppercase text-muted-fg">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Discord Roles</th>
                  <th className="px-4 py-3">Server Status</th>
                  <th className="px-4 py-3">Saved Wallet</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Tickets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {inspectedEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-fg">
                      No entrants for this giveaway yet.
                    </td>
                  </tr>
                ) : (
                  inspectedEntries.map((entry) => {
                    const m = members.find((mem) => mem.id === entry.memberId);
                    if (!m) return null;
                    return (
                      <tr key={entry.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-cream">@{m.discordUsername}</div>
                          <div className="text-[10px] text-muted-fg">ID: {m.discordId}</div>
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
                        <td className="px-4 py-3">
                          {m.isBlacklisted ? (
                            <span className="rounded border border-alert bg-alert/20 px-2 py-0.5 text-[10px] font-bold text-alert">
                              BLACKLISTED
                            </span>
                          ) : m.inServer ? (
                            <span className="rounded border border-lime/50 bg-lime/15 px-2 py-0.5 text-[10px] font-bold text-lime">
                              IN SERVER
                            </span>
                          ) : (
                            <span className="rounded border border-alert/60 bg-alert/15 px-2 py-0.5 text-[10px] font-bold text-alert">
                              LEFT SERVER
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-cream">
                          {m.walletAddress ?? "Not set"}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-muted-fg">{entry.source}</td>
                        <td className="px-4 py-3 font-bold text-lime">{entry.snapshotTickets}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {inspectedWinners.length > 0 && (
            <div className="flex justify-end gap-2">
              {canExport && (
                <button
                  type="button"
                  onClick={() =>
                    downloadWinnersCsv(inspectedWinners, selectedGiveaway?.slug ?? "giveaway")
                  }
                  className="brutal-btn brutal-btn-cream text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Giveaway Winners CSV
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  handleCopyAnnouncement(inspectedWinners, selectedGiveaway?.title)
                }
                className="brutal-btn brutal-btn-primary text-xs"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy Discord Announcement"}
              </button>
            </div>
          )}
        </div>
      )}

      {subTab === "WINNERS" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-pixel text-lg uppercase text-cream">
                Winners &amp; Saved Wallet Export
              </h2>
              <p className="text-xs text-muted-fg">
                Full winner roster with Discord usernames, saved wallets, selection method, and
                delivery status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canExport && (
                <button
                  type="button"
                  onClick={() => downloadWinnersCsv(winners, "exquisite-all-winners")}
                  className="brutal-btn brutal-btn-cream text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Export All Winners CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCopyAnnouncement(winners, "EXQUISITE Giveaways")}
                className="brutal-btn brutal-btn-primary text-xs"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy Discord Announcement"}
              </button>
            </div>
          </div>

          <div className="panel overflow-x-auto rounded-md">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface text-[10px] uppercase text-muted-fg">
                <tr>
                  <th className="px-4 py-3">Giveaway</th>
                  <th className="px-4 py-3">Winner</th>
                  <th className="px-4 py-3">Full Saved Wallet</th>
                  <th className="px-4 py-3">Tickets</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {winners.map((w) => (
                  <tr key={w.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-semibold text-cream">{w.giveawayTitle}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-cream">@{w.discordUsername}</div>
                      <div className="text-[10px] text-muted-fg">ID: {w.discordId}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-cream">{w.walletAddress}</td>
                    <td className="px-4 py-3 font-bold text-lime">{w.totalTickets}</td>
                    <td className="px-4 py-3 text-[11px]">{w.selectionMethod}</td>
                    <td className="px-4 py-3">
                      {canUpdateStatus ? (
                        <select
                          value={w.status}
                          onChange={(e) =>
                            updateWinnerStatus(w.id, e.target.value as WinnerStatus)
                          }
                          className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-cream"
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="DELIVERED">DELIVERED</option>
                        </select>
                      ) : (
                        <span className="rounded border border-border bg-surface px-2 py-0.5 text-[10px] uppercase text-cream">
                          {w.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "DRAW" && canRunDraws && <WinnerSelectionTab />}

      {!isAdmin && (
        <div className="flex items-center gap-2 rounded border border-border bg-surface px-4 py-3 text-[11px] text-muted-fg">
          <Lock className="h-3.5 w-3.5 shrink-0 text-amber" />
          <span>
            Admin-only controls (Discord role multipliers, Auto-Join role rules, Member Blacklist,
            Team Access Manager, and Platform Settings) are restricted to Admins.
          </span>
        </div>
      )}
    </div>
  );
}
