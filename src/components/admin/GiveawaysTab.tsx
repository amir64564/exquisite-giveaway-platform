"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Copy, Edit3, Link as LinkIcon, Pause, Play, Plus, StopCircle, X } from "lucide-react";
import { winnersLabel } from "@/lib/giveawayConfig";
import { useStore } from "@/lib/store";
import type { Giveaway, GiveawayStatus } from "@/lib/types";
import { DiscordBotPanel } from "@/components/admin/DiscordBotPanel";

export function GiveawaysTab({ showCreate = true }: { showCreate?: boolean }) {
  const { giveaways, roles, entries, createGiveaway, updateGiveaway, setGiveawayStatus } = useStore();
  const [editing, setEditing] = useState<Giveaway | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    partner: "",
    collectionTag: "EXQUISITE // ETH",
    description: "",
    prizeSummary: "",
    spots: 5,
    status: "LIVE" as GiveawayStatus,
    startsAt: new Date().toISOString().slice(0, 16),
    endsAt: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 16),
    baseTickets: 1,
    maxTicketsCap: "20",
    mandatoryRoleIds: ["role-verified"] as string[],
    allowAutoJoin: true,
    preventDuplicateWinners: true,
  });

  const openEdit = (g: Giveaway) => {
    setEditing(g);
    setForm({
      title: g.title,
      partner: g.partner,
      collectionTag: g.collectionTag,
      description: g.description,
      prizeSummary: g.prizeSummary,
      spots: g.spots,
      status: g.status,
      startsAt: g.startsAt.slice(0, 16),
      endsAt: g.endsAt.slice(0, 16),
      baseTickets: g.baseTickets,
      maxTicketsCap: g.maxTicketsCap === null ? "" : String(g.maxTicketsCap),
      mandatoryRoleIds: [...g.mandatoryRoleIds],
      allowAutoJoin: g.allowAutoJoin,
      preventDuplicateWinners: g.preventDuplicateWinners,
    });
  };

  const toggleMandatoryRole = (roleId: string) => {
    setForm((f) => ({
      ...f,
      mandatoryRoleIds: f.mandatoryRoleIds.includes(roleId)
        ? f.mandatoryRoleIds.filter((id) => id !== roleId)
        : [...f.mandatoryRoleIds, roleId],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const cap = form.maxTicketsCap.trim() === "" ? null : Math.max(1, Number(form.maxTicketsCap));
    const payload = {
      title: form.title.trim(),
      partner: form.partner.trim() || "EXQUISITE",
      collectionTag: form.collectionTag.trim() || "EXQUISITE",
      description: form.description.trim() || "Community giveaway.",
      prizeSummary: form.prizeSummary.trim() || `${form.spots}× Spots`,
      spots: Math.max(1, Number(form.spots)),
      status: form.status,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: new Date(form.endsAt).toISOString(),
      baseTickets: Math.max(1, Number(form.baseTickets)),
      maxTicketsCap: cap,
      mandatoryRoleIds: form.mandatoryRoleIds,
      roleBonusOverrides: editing?.roleBonusOverrides ?? {},
      allowAutoJoin: form.allowAutoJoin,
      preventDuplicateWinners: form.preventDuplicateWinners,
    };

    if (!editing) return;
    // A manual spot change no longer matches the old allocation tiers.
    const dropTiers = payload.spots !== editing.spots && editing.allocations?.length;
    updateGiveaway(editing.id, dropTiers ? { ...payload, allocations: [] } : payload);
    setEditing(null);
  };

  const duplicate = (g: Giveaway) => {
    const { id: _id, slug: _slug, createdAt: _c, updatedAt: _u, ...copy } = g;
    const duration = Math.max(3_600_000, new Date(g.endsAt).getTime() - new Date(g.startsAt).getTime());
    // Paused so it can be checked before anyone enters.
    createGiveaway({
      ...copy,
      title: `${g.title} (copy)`,
      status: "PAUSED",
      startsAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + duration).toISOString(),
    });
  };

  const copyUrl = async (g: Giveaway) => {
    const url = `${window.location.origin}/giveaways?g=${g.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(g.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-pixel text-lg uppercase text-cream">Giveaway Management</h2>
          <p className="text-xs text-muted-fg">
            Edit, duplicate, pause, resume or end giveaways.
          </p>
        </div>
        {showCreate && (
          <Link href="/create" className="brutal-btn brutal-btn-primary">
            <Plus className="h-4 w-4" /> Create Giveaway
          </Link>
        )}
      </div>

      {editing && (
        <form onSubmit={handleSubmit} className="panel rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="font-pixel text-sm uppercase text-terracotta">
              Editing: {editing.title}
            </div>
            <button
              type="button"
              aria-label="Close editor"
              onClick={() => setEditing(null)}
              className="text-xs text-muted-fg hover:text-cream"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] uppercase text-muted-fg">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Compas x Partner Allowlist"
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase text-muted-fg">Partner</label>
              <input
                value={form.partner}
                onChange={(e) => setForm({ ...form, partner: e.target.value })}
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase text-muted-fg">Prize Summary</label>
              <input
                value={form.prizeSummary}
                onChange={(e) => setForm({ ...form, prizeSummary: e.target.value })}
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] uppercase text-muted-fg">Spots</label>
                <input
                  type="number"
                  min={1}
                  value={form.spots}
                  onChange={(e) => setForm({ ...form, spots: Number(e.target.value) })}
                  className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-xs text-cream"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-muted-fg">Base Tix</label>
                <input
                  type="number"
                  min={1}
                  value={form.baseTickets}
                  onChange={(e) => setForm({ ...form, baseTickets: Number(e.target.value) })}
                  className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-xs text-cream"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-muted-fg">Max Cap</label>
                <input
                  type="number"
                  min={1}
                  placeholder="None"
                  value={form.maxTicketsCap}
                  onChange={(e) => setForm({ ...form, maxTicketsCap: e.target.value })}
                  className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-xs text-cream"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] uppercase text-muted-fg">Starts At</label>
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase text-muted-fg">Ends At</label>
              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase text-muted-fg">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-xs text-cream"
            />
          </div>

          <div>
            <div className="text-[11px] uppercase text-muted-fg">Mandatory Discord Roles</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {roles.map((r) => {
                const selected = form.mandatoryRoleIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleMandatoryRole(r.id)}
                    className={`rounded border px-2.5 py-1 text-xs ${
                      selected
                        ? "border-terracotta bg-terracotta/20 text-cream"
                        : "border-border bg-surface text-muted-fg"
                    }`}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <label className="inline-flex items-center gap-2 text-cream">
              <input
                type="checkbox"
                checked={form.allowAutoJoin}
                onChange={(e) => setForm({ ...form, allowAutoJoin: e.target.checked })}
              />
              Enable Auto-Join for eligible roles
            </label>
            <label className="inline-flex items-center gap-2 text-cream">
              <input
                type="checkbox"
                checked={form.preventDuplicateWinners}
                onChange={(e) => setForm({ ...form, preventDuplicateWinners: e.target.checked })}
              />
              Prevent duplicate winners
            </label>
            <label className="inline-flex items-center gap-2 text-cream">
              Status:
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as GiveawayStatus })}
                className="rounded border border-border bg-surface px-2 py-1 text-xs text-cream"
              >
                <option value="UPCOMING">UPCOMING</option>
                <option value="LIVE">LIVE</option>
                <option value="PAUSED">PAUSED</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </label>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="brutal-btn brutal-btn-primary">
              Save changes
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="brutal-btn brutal-btn-ghost"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <DiscordBotPanel />

      <div className="panel overflow-x-auto rounded-md">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-border bg-surface text-[10px] uppercase tracking-wider text-muted-fg">
            <tr>
              <th className="px-4 py-3">Giveaway</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Spots</th>
              <th className="px-4 py-3">Entries</th>
              <th className="px-4 py-3">Auto-Join</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {giveaways.map((g) => {
              const count = entries.filter((e) => e.giveawayId === g.id).length;
              return (
                <tr key={g.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-cream">{g.title}</div>
                    <div className="text-[10px] text-muted-fg">
                      {g.partner} · Ends {new Date(g.endsAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-lime">{g.status}</td>
                  <td className="px-4 py-3 tabular-nums text-cream">{winnersLabel(g)}</td>
                  <td className="px-4 py-3 text-cream">{count}</td>
                  <td className="px-4 py-3 text-muted-fg">{g.allowAutoJoin ? "ON" : "OFF"}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] text-cream hover:border-cream"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicate(g)}
                        className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] text-cream hover:border-cream"
                      >
                        <Copy className="h-3 w-3" /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => copyUrl(g)}
                        className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] text-cream hover:border-cream"
                      >
                        <LinkIcon className="h-3 w-3" /> {copiedId === g.id ? "Copied" : "Copy URL"}
                      </button>
                      {g.status === "LIVE" ? (
                        <button
                          type="button"
                          onClick={() => setGiveawayStatus(g.id, "PAUSED")}
                          className="inline-flex items-center gap-1 rounded border border-amber/50 bg-amber/10 px-2 py-1 text-[11px] text-amber"
                        >
                          <Pause className="h-3 w-3" /> Pause
                        </button>
                      ) : g.status !== "COMPLETED" ? (
                        <button
                          type="button"
                          onClick={() => setGiveawayStatus(g.id, "LIVE")}
                          className="inline-flex items-center gap-1 rounded border border-lime/50 bg-lime/10 px-2 py-1 text-[11px] text-lime"
                        >
                          <Play className="h-3 w-3" /> Resume / Go Live
                        </button>
                      ) : null}
                      {g.status !== "COMPLETED" && (
                        <button
                          type="button"
                          onClick={() => setGiveawayStatus(g.id, "COMPLETED")}
                          className="inline-flex items-center gap-1 rounded border border-alert/50 bg-alert/10 px-2 py-1 text-[11px] text-alert"
                        >
                          <StopCircle className="h-3 w-3" /> End
                        </button>
                      )}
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
