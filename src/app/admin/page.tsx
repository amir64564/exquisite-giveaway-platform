"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Briefcase,
  Dices,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  Users,
  Zap,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { CmOperationsView } from "@/components/cm/CmOperationsView";
import { RolesTicketsTab } from "@/components/admin/RolesTicketsTab";
import { AutoJoinTab } from "@/components/admin/AutoJoinTab";
import { ActivityTab } from "@/components/admin/ActivityTab";
import { WinnerSelectionTab } from "@/components/admin/WinnerSelectionTab";
import { TeamAccessTab } from "@/components/admin/TeamAccessTab";
import { SettingsAuditTab } from "@/components/admin/SettingsAuditTab";

type AdminSection = "CM_OPS" | "ADMIN_CONTROLS";
type AdminControlTab = "ROLES" | "AUTOJOIN" | "ACTIVITY" | "WINNERS" | "TEAM" | "SETTINGS";

const ADMIN_CONTROL_TABS: {
  id: AdminControlTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "ROLES", label: "Roles & Tickets", icon: Ticket },
  { id: "AUTOJOIN", label: "Auto-Join Rules", icon: Zap },
  { id: "ACTIVITY", label: "Members, Activity & Blacklist", icon: Activity },
  { id: "WINNERS", label: "Winner Draw Engine", icon: Dices },
  { id: "TEAM", label: "Team Access Manager", icon: Users },
  { id: "SETTINGS", label: "Settings & Audit", icon: Settings },
];

export default function AdminPage() {
  const { currentUser } = useStore();
  const [section, setSection] = useState<AdminSection>("ADMIN_CONTROLS");
  const [controlTab, setControlTab] = useState<AdminControlTab>("ROLES");

  // STRICT 3-TIER RBAC: Public Members & Guests get 403 Access Restricted
  if (!currentUser || currentUser.accessRole === "MEMBER") {
    return (
      <div className="mx-auto max-w-xl panel rounded-md border-alert/50 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded border border-alert/60 bg-alert/15 text-alert">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="mt-4 section-eyebrow text-alert">403 // ACCESS RESTRICTED</div>
        <h1 className="mt-1 font-pixel text-2xl uppercase text-cream">
          Authorized Team Only
        </h1>
        <p className="mt-3 text-xs leading-relaxed text-muted-fg">
          This section is restricted to authorized EXQUISITE Admin &amp; CM team members. Regular
          community members cannot access administrative controls, member activity dashboards, or
          private entrant records.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/" className="brutal-btn brutal-btn-cream text-xs">
            Return to Overview
          </Link>
          <Link href="/giveaways" className="brutal-btn brutal-btn-ghost text-xs">
            Browse Giveaways
          </Link>
        </div>
      </div>
    );
  }

  // CM users visiting /admin get CM Operations ONLY (no Admin-only controls)
  if (currentUser.accessRole === "CM") {
    return (
      <div data-compas-section="CM">
        <CmOperationsView />
      </div>
    );
  }

  // ADMIN sees BOTH clearly separated sections: CM Operations + Admin Controls
  return (
    <div data-compas-section="ADMIN" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="section-eyebrow">§ ADMIN // CENTRAL COMMAND</div>
          <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">Admin Control Room</h1>
          <p className="mt-1 text-xs text-muted-fg">
            Signed in as <strong className="text-cream">@{currentUser.discordUsername}</strong>{" "}
            (Full Owner / Admin). Both private workspaces are available below.
          </p>
        </div>

        {/* Two Distinct Workspace Switcher */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSection("CM_OPS")}
            className={`brutal-btn text-xs ${
              section === "CM_OPS"
                ? "border-amber bg-amber text-bg"
                : "brutal-btn-ghost border-amber/50 text-amber"
            }`}
          >
            <Briefcase className="h-4 w-4" />
            1. CM Operations
          </button>
          <button
            type="button"
            onClick={() => setSection("ADMIN_CONTROLS")}
            className={`brutal-btn text-xs ${
              section === "ADMIN_CONTROLS"
                ? "brutal-btn-primary"
                : "brutal-btn-ghost border-terracotta/50 text-terracotta"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            2. Admin Controls
          </button>
        </div>
      </div>

      {section === "CM_OPS" ? (
        <div className="panel rounded-md border-amber/40 p-5">
          <div className="mb-4 flex items-center gap-2 border-b border-border pb-3 text-xs font-bold uppercase text-amber">
            <Briefcase className="h-4 w-4" />
            Section 1: CM Operations (Giveaways, Entrants, Winners &amp; CSV)
          </div>
          <CmOperationsView embeddedInAdmin />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-border pb-3">
            {ADMIN_CONTROL_TABS.map((t) => {
              const Icon = t.icon;
              const active = controlTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setControlTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold uppercase transition-colors ${
                    active
                      ? "border-terracotta bg-terracotta text-bg"
                      : "border-border bg-card text-muted-fg hover:text-cream"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {controlTab === "ROLES" && <RolesTicketsTab />}
          {controlTab === "AUTOJOIN" && <AutoJoinTab />}
          {controlTab === "ACTIVITY" && <ActivityTab />}
          {controlTab === "WINNERS" && <WinnerSelectionTab />}
          {controlTab === "TEAM" && <TeamAccessTab />}
          {controlTab === "SETTINGS" && <SettingsAuditTab />}
        </div>
      )}
    </div>
  );
}
