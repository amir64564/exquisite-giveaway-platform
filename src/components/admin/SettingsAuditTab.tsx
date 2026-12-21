"use client";

import React from "react";
import { RotateCcw, ScrollText, Settings } from "lucide-react";
import { useStore } from "@/lib/store";

export function SettingsAuditTab() {
  const { settings, auditLogs, updateSettings, resetDemoData } = useStore();

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="panel rounded-md p-5 space-y-4 lg:col-span-5">
        <div className="flex items-center gap-2 font-pixel text-sm uppercase text-cream">
          <Settings className="h-4 w-4 text-terracotta" />
          Platform Settings
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[10px] uppercase text-muted-fg">Discord Guild Name</label>
            <input
              value={settings.guildName}
              onChange={(e) => updateSettings({ guildName: e.target.value })}
              className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-muted-fg">Discord Guild ID</label>
            <input
              value={settings.guildId}
              onChange={(e) => updateSettings({ guildId: e.target.value })}
              className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-muted-fg">
              Active Member Threshold (Days)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={settings.activeThresholdDays}
              onChange={(e) =>
                updateSettings({ activeThresholdDays: Math.max(1, Number(e.target.value)) })
              }
              className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
            />
          </div>

          <label className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2.5">
            <span className="text-cream">Require saved wallet before entry</span>
            <input
              type="checkbox"
              checked={settings.requireWalletBeforeEntry}
              onChange={(e) => updateSettings({ requireWalletBeforeEntry: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2.5">
            <span className="text-cream">One unique wallet per Discord account</span>
            <input
              type="checkbox"
              checked={settings.uniqueWalletPerAccount}
              onChange={(e) => updateSettings({ uniqueWalletPerAccount: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2.5">
            <span className="text-cream">Enable automatic Auto-Join sweeps</span>
            <input
              type="checkbox"
              checked={settings.autoJoinSweepEnabled}
              onChange={(e) => updateSettings({ autoJoinSweepEnabled: e.target.checked })}
            />
          </label>

          <button
            type="button"
            onClick={resetDemoData}
            className="brutal-btn brutal-btn-ghost w-full text-alert"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset All Demo Data
          </button>
        </div>
      </div>

      <div className="panel rounded-md p-5 space-y-4 lg:col-span-7">
        <div className="flex items-center gap-2 font-pixel text-sm uppercase text-cream">
          <ScrollText className="h-4 w-4 text-lime" />
          Admin &amp; System Audit Log ({auditLogs.length})
        </div>

        <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="rounded border border-border bg-surface p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-terracotta">{log.action}</span>
                <span className="text-[10px] text-muted-fg">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
              <div className="mt-1 text-cream">{log.details}</div>
              <div className="mt-1 text-[10px] text-muted-fg">
                Actor: @{log.actor} · Target: {log.target}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
