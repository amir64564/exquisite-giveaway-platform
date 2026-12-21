"use client";

import React from "react";
import { Briefcase, ShieldCheck, User, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import type { AccessRole } from "@/lib/types";

export function TeamAccessTab() {
  const { members, currentUser, settings, setMemberAccessRole, updateTeamPermissions } = useStore();
  const perms = settings.teamPermissions;

  const adminCount = members.filter((m) => m.accessRole === "ADMIN").length;
  const cmCount = members.filter((m) => m.accessRole === "CM").length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-pixel text-lg uppercase text-cream">Team Access Manager</h2>
        <p className="text-xs text-muted-fg">
          Assign strict 3-tier access roles (<strong className="text-terracotta">ADMIN</strong>,{" "}
          <strong className="text-amber">CM</strong>, or{" "}
          <strong className="text-cream">MEMBER</strong>) and control which private features CM
          team members can access.
        </p>
      </div>

      {/* Role Tier Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="panel rounded-md border-terracotta/50 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-terracotta">
            <ShieldCheck className="h-3.5 w-3.5" /> Admins ({adminCount})
          </div>
          <p className="mt-1.5 text-[11px] text-muted-fg">
            Full access to CM Operations + Admin Controls (roles, multipliers, blacklist, settings,
            team access).
          </p>
        </div>
        <div className="panel rounded-md border-amber/50 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-amber">
            <Briefcase className="h-3.5 w-3.5" /> Collab Managers ({cmCount})
          </div>
          <p className="mt-1.5 text-[11px] text-muted-fg">
            Access to CM Operations ONLY: create/edit giveaways, inspect entrants, view winners &amp;
            wallets, export CSV.
          </p>
        </div>
        <div className="panel rounded-md p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-cream">
            <User className="h-3.5 w-3.5 text-periwinkle" /> Public Members
          </div>
          <p className="mt-1.5 text-[11px] text-muted-fg">
            Public giveaways, profile, Auto-Join &amp; public winners only. Zero Admin/CM links or
            private data visible.
          </p>
        </div>
      </div>

      {/* Granular CM Feature Permissions */}
      <div className="panel rounded-md p-5">
        <div className="text-xs font-bold uppercase text-cream">
          Private CM Feature Permissions
        </div>
        <p className="mt-1 text-[11px] text-muted-fg">
          Select which additional operational controls Collab Managers (CM) are permitted to use:
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="flex cursor-pointer items-start gap-2.5 rounded border border-border bg-surface p-3 text-xs">
            <input
              type="checkbox"
              checked={perms.cmCanExportWallets}
              onChange={(e) => updateTeamPermissions({ cmCanExportWallets: e.target.checked })}
              className="mt-0.5 accent-amber"
            />
            <div>
              <div className="font-semibold text-cream">Export Winner Wallets CSV</div>
              <div className="text-[10px] text-muted-fg">
                Allow CMs to download full winner wallet CSVs.
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded border border-border bg-surface p-3 text-xs">
            <input
              type="checkbox"
              checked={perms.cmCanUpdateWinnerStatus}
              onChange={(e) =>
                updateTeamPermissions({ cmCanUpdateWinnerStatus: e.target.checked })
              }
              className="mt-0.5 accent-amber"
            />
            <div>
              <div className="font-semibold text-cream">Update Winner Status</div>
              <div className="text-[10px] text-muted-fg">
                Allow CMs to mark winners PENDING / CONFIRMED / DELIVERED.
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded border border-border bg-surface p-3 text-xs">
            <input
              type="checkbox"
              checked={perms.cmCanRunDraws}
              onChange={(e) => updateTeamPermissions({ cmCanRunDraws: e.target.checked })}
              className="mt-0.5 accent-amber"
            />
            <div>
              <div className="font-semibold text-cream">Run Winner Draws</div>
              <div className="text-[10px] text-muted-fg">
                Allow CMs to execute Automatic or Manual winner draws.
              </div>
            </div>
          </label>
        </div>
      </div>

      {/* Member Role Assignment Table */}
      <div className="panel overflow-x-auto rounded-md">
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-3 text-xs font-bold uppercase text-cream">
          <Users className="h-4 w-4 text-terracotta" />
          Assign Team Access Roles
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface/60 text-[10px] uppercase text-muted-fg">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Discord ID</th>
              <th className="px-4 py-3">Current Tier</th>
              <th className="px-4 py-3">Set Access Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {members.map((m) => {
              const isSelf = currentUser?.id === m.id;
              return (
                <tr key={m.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-cream">
                      @{m.discordUsername}{" "}
                      {isSelf && <span className="text-[10px] text-terracotta">(You)</span>}
                    </div>
                    <div className="text-[10px] text-muted-fg">{m.displayName}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-muted-fg">{m.discordId}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        m.accessRole === "ADMIN"
                          ? "border-terracotta/60 bg-terracotta/15 text-terracotta"
                          : m.accessRole === "CM"
                          ? "border-amber/60 bg-amber/15 text-amber"
                          : "border-border bg-surface text-muted-fg"
                      }`}
                    >
                      {m.accessRole}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {(["MEMBER", "CM", "ADMIN"] as AccessRole[]).map((role) => (
                        <button
                          key={role}
                          type="button"
                          disabled={isSelf && role !== "ADMIN"}
                          onClick={() => setMemberAccessRole(m.id, role)}
                          className={`rounded border px-2.5 py-1 text-[10px] font-bold uppercase transition-colors disabled:opacity-40 ${
                            m.accessRole === role
                              ? role === "ADMIN"
                                ? "border-terracotta bg-terracotta text-bg"
                                : role === "CM"
                                ? "border-amber bg-amber text-bg"
                                : "border-cream bg-cream text-bg"
                              : "border-border bg-card text-muted-fg hover:text-cream"
                          }`}
                        >
                          {role}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
