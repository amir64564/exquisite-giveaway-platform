"use client";

import React, { useState } from "react";
import { Activity, Dices, Gift, Settings, ShieldCheck, Ticket, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { GiveawaysTab } from "@/components/admin/GiveawaysTab";
import { RolesTicketsTab } from "@/components/admin/RolesTicketsTab";
import { AutoJoinTab } from "@/components/admin/AutoJoinTab";
import { ActivityTab } from "@/components/admin/ActivityTab";
import { WinnerSelectionTab } from "@/components/admin/WinnerSelectionTab";
import { SettingsAuditTab } from "@/components/admin/SettingsAuditTab";

type AdminTab = "GIVEAWAYS" | "ROLES" | "AUTOJOIN" | "ACTIVITY" | "WINNERS" | "SETTINGS";

const TABS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "GIVEAWAYS", label: "Giveaways", icon: Gift },
  { id: "ROLES", label: "Roles & Tickets", icon: Ticket },
  { id: "AUTOJOIN", label: "Auto-Join", icon: Zap },
  { id: "ACTIVITY", label: "Members & Activity", icon: Activity },
  { id: "WINNERS", label: "Winner Selection", icon: Dices },
  { id: "SETTINGS", label: "Settings & Audit", icon: Settings },
];

export default function AdminPage() {
  const { currentUser, loginDemoAdmin } = useStore();
  const [tab, setTab] = useState<AdminTab>("GIVEAWAYS");

  if (!currentUser?.isAdmin) {
    return (
      <div className="mx-auto max-w-xl panel rounded-md p-8 text-center">
        <div className="section-eyebrow">§ ADMIN // ROLE-BASED ACCESS</div>
        <h1 className="mt-2 font-pixel text-2xl uppercase text-cream">Admin Dashboard</h1>
        <p className="mt-3 text-xs leading-relaxed text-muted-fg">
          You are currently browsing as{" "}
          <strong className="text-cream">
            {currentUser ? `@${currentUser.discordUsername} (Member)` : "Guest"}
          </strong>
          . Switch to the Demo Admin account to test full giveaway management, role multipliers,
          member activity, and automatic/manual winner selection.
        </p>
        <button
          type="button"
          onClick={loginDemoAdmin}
          className="brutal-btn brutal-btn-primary mt-6"
        >
          <ShieldCheck className="h-4 w-4" />
          Switch to Demo Admin (@harto_collab)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="section-eyebrow">§ ADMIN // EXQUISITE CONTROL ROOM</div>
          <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">Admin Dashboard</h1>
        </div>
        <span className="rounded border border-terracotta/60 bg-terracotta/15 px-3 py-1 text-xs text-terracotta">
          Signed in as @{currentUser.discordUsername} (Admin)
        </span>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border pb-4">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded border px-3.5 py-2 text-xs uppercase tracking-wider transition-colors ${
                active
                  ? "border-terracotta bg-terracotta text-bg font-bold"
                  : "border-border bg-card text-muted-fg hover:text-cream"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div>
        {tab === "GIVEAWAYS" && <GiveawaysTab />}
        {tab === "ROLES" && <RolesTicketsTab />}
        {tab === "AUTOJOIN" && <AutoJoinTab />}
        {tab === "ACTIVITY" && <ActivityTab />}
        {tab === "WINNERS" && <WinnerSelectionTab />}
        {tab === "SETTINGS" && <SettingsAuditTab />}
      </div>
    </div>
  );
}
