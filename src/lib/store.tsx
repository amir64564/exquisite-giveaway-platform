"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  AuditLogEntry,
  DiscordRole,
  DrawRecord,
  Giveaway,
  GiveawayEntry,
  GiveawayStatus,
  Member,
  PlatformSettings,
  WinnerRecord,
  WinnerStatus,
} from "./types";
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_DRAWS,
  INITIAL_ENTRIES,
  INITIAL_GIVEAWAYS,
  INITIAL_MEMBERS,
  INITIAL_ROLES,
  INITIAL_SETTINGS,
  INITIAL_WINNERS,
} from "./seed";
import { calculateMemberTickets, isMemberAutoJoinEligible } from "./tickets";
import { computeAuditHash, runWeightedDraw } from "./rng";
import { validatePublicEvmAddress } from "./wallet";

const STORAGE_KEY = "exquisite_giveaway_demo_v1";

interface PersistedState {
  currentUserId: string | null;
  roles: DiscordRole[];
  members: Member[];
  giveaways: Giveaway[];
  entries: GiveawayEntry[];
  draws: DrawRecord[];
  winners: WinnerRecord[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;
}

function defaultState(): PersistedState {
  return {
    currentUserId: "mem-demo-member",
    roles: INITIAL_ROLES,
    members: INITIAL_MEMBERS,
    giveaways: INITIAL_GIVEAWAYS,
    entries: INITIAL_ENTRIES,
    draws: INITIAL_DRAWS,
    winners: INITIAL_WINNERS,
    auditLogs: INITIAL_AUDIT_LOGS,
    settings: INITIAL_SETTINGS,
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface StoreContextValue {
  hydrated: boolean;
  currentUser: Member | null;
  roles: DiscordRole[];
  members: Member[];
  giveaways: Giveaway[];
  entries: GiveawayEntry[];
  draws: DrawRecord[];
  winners: WinnerRecord[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;

  // Auth / Demo Account Switching
  loginDemoMember: () => void;
  loginDemoAdmin: () => void;
  switchUser: (memberId: string) => void;
  logout: () => void;

  // Profile & Auto-Join
  saveWalletAddress: (memberId: string, rawAddress: string) => { ok: boolean; error?: string };
  toggleAutoJoin: (memberId: string, enabled: boolean) => { ok: boolean; autoEnteredCount: number; error?: string };
  enterGiveaway: (giveawayId: string, memberId: string) => { ok: boolean; error?: string };

  // Admin: Giveaways
  createGiveaway: (input: Omit<Giveaway, "id" | "slug" | "createdAt" | "updatedAt">) => Giveaway;
  updateGiveaway: (id: string, patch: Partial<Giveaway>) => void;
  setGiveawayStatus: (id: string, status: GiveawayStatus) => void;

  // Admin: Roles & Auto-Join
  updateRole: (roleId: string, patch: Partial<Pick<DiscordRole, "ticketBonus" | "autoJoinEligible" | "description" | "name">>) => void;
  runAutoJoinSweep: (giveawayId?: string) => number;

  // Admin: Winner Selection
  executeAutomaticDraw: (giveawayId: string, count: number, notes?: string) => Promise<{ ok: boolean; winners?: WinnerRecord[]; error?: string }>;
  selectManualWinner: (giveawayId: string, memberId: string, notes?: string) => Promise<{ ok: boolean; winner?: WinnerRecord; error?: string }>;
  updateWinnerStatus: (winnerId: string, status: WinnerStatus) => void;

  // Admin: Settings & Reset
  updateSettings: (patch: Partial<PlatformSettings>) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function runSweepOnState(state: PersistedState, targetGiveawayId?: string): { next: PersistedState; added: number } {
  if (!state.settings.autoJoinSweepEnabled) return { next: state, added: 0 };

  const targetGiveaways = state.giveaways.filter(
    (g) =>
      g.status === "LIVE" &&
      g.allowAutoJoin &&
      (!targetGiveawayId || g.id === targetGiveawayId)
  );
  if (targetGiveaways.length === 0) return { next: state, added: 0 };

  const existingKeys = new Set(state.entries.map((e) => `${e.giveawayId}::${e.memberId}`));
  const newEntries: GiveawayEntry[] = [];
  const now = new Date().toISOString();

  for (const g of targetGiveaways) {
    for (const m of state.members) {
      if (!m.autoJoinEnabled) continue;
      if (state.settings.requireWalletBeforeEntry && !m.walletAddress) continue;
      const autoRoles = isMemberAutoJoinEligible(m, state.roles);
      if (autoRoles.length === 0) continue;

      const key = `${g.id}::${m.id}`;
      if (existingKeys.has(key)) continue;

      const breakdown = calculateMemberTickets(m, g, state.roles);
      if (!breakdown.eligible || breakdown.totalTickets <= 0) continue;

      existingKeys.add(key);
      newEntries.push({
        id: uid("ent"),
        giveawayId: g.id,
        memberId: m.id,
        source: "AUTO_JOIN",
        enteredAt: now,
        snapshotTickets: breakdown.totalTickets,
      });
    }
  }

  if (newEntries.length === 0) return { next: state, added: 0 };

  const log: AuditLogEntry = {
    id: uid("aud"),
    timestamp: now,
    actor: "SYSTEM_AUTOJOIN",
    action: "AUTO_JOIN_SWEEP",
    target: targetGiveawayId
      ? state.giveaways.find((g) => g.id === targetGiveawayId)?.title ?? targetGiveawayId
      : "All Live Giveaways",
    details: `Auto-enrolled ${newEntries.length} eligible opted-in entry(ies).`,
  };

  return {
    added: newEntries.length,
    next: {
      ...state,
      entries: [...newEntries, ...state.entries],
      auditLogs: [log, ...state.auditLogs],
    },
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(defaultState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && Array.isArray(parsed.giveaways) && Array.isArray(parsed.members)) {
          setState(parsed);
        }
      }
    } catch {
      // Ignore corrupt localStorage and keep seed
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota or private browsing
    }
  }, [state, hydrated]);

  const currentUser = useMemo(
    () => state.members.find((m) => m.id === state.currentUserId) ?? null,
    [state.members, state.currentUserId]
  );

  const loginDemoMember = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: "mem-demo-member" }));
  }, []);

  const loginDemoAdmin = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: "mem-demo-admin" }));
  }, []);

  const switchUser = useCallback((memberId: string) => {
    setState((s) => ({ ...s, currentUserId: memberId }));
  }, []);

  const logout = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: null }));
  }, []);

  const saveWalletAddress = useCallback(
    (memberId: string, rawAddress: string): { ok: boolean; error?: string } => {
      const check = validatePublicEvmAddress(rawAddress);
      if (!check.valid || !check.normalized) {
        return { ok: false, error: check.error };
      }

      if (state.settings.uniqueWalletPerAccount) {
        const duplicate = state.members.find(
          (m) =>
            m.id !== memberId &&
            m.walletAddress &&
            m.walletAddress.toLowerCase() === check.normalized!.toLowerCase()
        );
        if (duplicate) {
          return {
            ok: false,
            error: `That wallet is already linked to another Discord account (@${duplicate.discordUsername}).`,
          };
        }
      }

      const now = new Date().toISOString();
      setState((prev) => {
        const updatedMembers = prev.members.map((m) =>
          m.id === memberId ? { ...m, walletAddress: check.normalized!, walletSavedAt: now } : m
        );
        const actor = prev.members.find((m) => m.id === memberId)?.discordUsername ?? memberId;
        const log: AuditLogEntry = {
          id: uid("aud"),
          timestamp: now,
          actor,
          action: "WALLET_SAVED",
          target: actor,
          details: `Updated public EVM address to ${check.normalized!.slice(0, 8)}...${check.normalized!.slice(-4)}.`,
        };
        const base = { ...prev, members: updatedMembers, auditLogs: [log, ...prev.auditLogs] };
        return runSweepOnState(base).next;
      });

      return { ok: true };
    },
    [state.members, state.settings.uniqueWalletPerAccount]
  );

  const toggleAutoJoin = useCallback(
    (memberId: string, enabled: boolean): { ok: boolean; autoEnteredCount: number; error?: string } => {
      const member = state.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, autoEnteredCount: 0, error: "Member not found." };

      if (enabled) {
        const eligibleRoles = isMemberAutoJoinEligible(member, state.roles);
        if (eligibleRoles.length === 0) {
          return {
            ok: false,
            autoEnteredCount: 0,
            error: "None of your synced Discord roles are currently Auto-Join eligible.",
          };
        }
        if (state.settings.requireWalletBeforeEntry && !member.walletAddress) {
          return {
            ok: false,
            autoEnteredCount: 0,
            error: "Save your public wallet address first before enabling Auto-Join.",
          };
        }
      }

      let addedCount = 0;
      const now = new Date().toISOString();
      setState((prev) => {
        const members = prev.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                autoJoinEnabled: enabled,
                autoJoinConsentedAt: enabled ? now : null,
              }
            : m
        );
        const log: AuditLogEntry = {
          id: uid("aud"),
          timestamp: now,
          actor: member.discordUsername,
          action: enabled ? "AUTO_JOIN_OPT_IN" : "AUTO_JOIN_OPT_OUT",
          target: member.discordUsername,
          details: enabled
            ? "User granted one-time Auto-Join consent."
            : "User disabled Auto-Join.",
        };
        const base = { ...prev, members, auditLogs: [log, ...prev.auditLogs] };
        if (enabled) {
          const swept = runSweepOnState(base);
          addedCount = swept.added;
          return swept.next;
        }
        return base;
      });

      return { ok: true, autoEnteredCount: addedCount };
    },
    [state.members, state.roles, state.settings.requireWalletBeforeEntry]
  );

  const enterGiveaway = useCallback(
    (giveawayId: string, memberId: string): { ok: boolean; error?: string } => {
      const giveaway = state.giveaways.find((g) => g.id === giveawayId);
      const member = state.members.find((m) => m.id === memberId);
      if (!giveaway || !member) return { ok: false, error: "Giveaway or member not found." };
      if (giveaway.status !== "LIVE") return { ok: false, error: "This giveaway is not currently live." };
      if (state.settings.requireWalletBeforeEntry && !member.walletAddress) {
        return { ok: false, error: "Save your public wallet address in Profile before entering." };
      }

      const already = state.entries.some((e) => e.giveawayId === giveawayId && e.memberId === memberId);
      if (already) return { ok: false, error: "You have already entered this giveaway." };

      const breakdown = calculateMemberTickets(member, giveaway, state.roles);
      if (!breakdown.eligible) {
        return {
          ok: false,
          error: `Missing mandatory role(s): ${breakdown.missingMandatoryRoles.map((r) => r.name).join(", ")}`,
        };
      }

      const now = new Date().toISOString();
      const entry: GiveawayEntry = {
        id: uid("ent"),
        giveawayId,
        memberId,
        source: "MANUAL",
        enteredAt: now,
        snapshotTickets: breakdown.totalTickets,
      };

      setState((prev) => ({
        ...prev,
        entries: [entry, ...prev.entries],
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor: member.discordUsername,
            action: "GIVEAWAY_ENTRY",
            target: giveaway.title,
            details: `Entered manually with ${breakdown.totalTickets} stacked ticket(s).`,
          },
          ...prev.auditLogs,
        ],
      }));

      return { ok: true };
    },
    [state.entries, state.giveaways, state.members, state.roles, state.settings.requireWalletBeforeEntry]
  );

  const createGiveaway = useCallback(
    (input: Omit<Giveaway, "id" | "slug" | "createdAt" | "updatedAt">): Giveaway => {
      const now = new Date().toISOString();
      const slug = input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const created: Giveaway = {
        ...input,
        id: uid("gw"),
        slug: slug || uid("raffle"),
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => {
        const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
        const base: PersistedState = {
          ...prev,
          giveaways: [created, ...prev.giveaways],
          auditLogs: [
            {
              id: uid("aud"),
              timestamp: now,
              actor,
              action: "GIVEAWAY_CREATED",
              target: created.title,
              details: `Created ${created.status} giveaway with ${created.spots} spot(s).`,
            },
            ...prev.auditLogs,
          ],
        };
        return created.status === "LIVE" ? runSweepOnState(base, created.id).next : base;
      });

      return created;
    },
    []
  );

  const updateGiveaway = useCallback((id: string, patch: Partial<Giveaway>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.giveaways.find((g) => g.id === id);
      if (!target) return prev;
      const updated = { ...target, ...patch, updatedAt: now };
      const giveaways = prev.giveaways.map((g) => (g.id === id ? updated : g));
      // Re-calculate snapshot tickets on live entries if rules changed
      const entries = prev.entries.map((e) => {
        if (e.giveawayId !== id) return e;
        const m = prev.members.find((mem) => mem.id === e.memberId);
        if (!m) return e;
        const b = calculateMemberTickets(m, updated, prev.roles);
        return { ...e, snapshotTickets: b.totalTickets };
      });
      const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
      const base: PersistedState = {
        ...prev,
        giveaways,
        entries,
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: "GIVEAWAY_EDITED",
            target: updated.title,
            details: `Updated giveaway settings while ${updated.status} (spots: ${updated.spots}, base tickets: ${updated.baseTickets}).`,
          },
          ...prev.auditLogs,
        ],
      };
      return updated.status === "LIVE" ? runSweepOnState(base, id).next : base;
    });
  }, []);

  const setGiveawayStatus = useCallback((id: string, status: GiveawayStatus) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.giveaways.find((g) => g.id === id);
      if (!target) return prev;
      const giveaways = prev.giveaways.map((g) => (g.id === id ? { ...g, status, updatedAt: now } : g));
      const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
      const base: PersistedState = {
        ...prev,
        giveaways,
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: `GIVEAWAY_${status}`,
            target: target.title,
            details: `Changed status from ${target.status} to ${status}.`,
          },
          ...prev.auditLogs,
        ],
      };
      return status === "LIVE" ? runSweepOnState(base, id).next : base;
    });
  }, []);

  const updateRole = useCallback(
    (
      roleId: string,
      patch: Partial<Pick<DiscordRole, "ticketBonus" | "autoJoinEligible" | "description" | "name">>
    ) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.roles.find((r) => r.id === roleId);
        if (!target) return prev;
        const roles = prev.roles.map((r) => (r.id === roleId ? { ...r, ...patch } : r));
        // Recalculate live giveaway entry ticket snapshots
        const entries = prev.entries.map((e) => {
          const g = prev.giveaways.find((gw) => gw.id === e.giveawayId);
          const m = prev.members.find((mem) => mem.id === e.memberId);
          if (!g || !m || g.status === "COMPLETED") return e;
          return { ...e, snapshotTickets: calculateMemberTickets(m, g, roles).totalTickets };
        });
        const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
        const base: PersistedState = {
          ...prev,
          roles,
          entries,
          auditLogs: [
            {
              id: uid("aud"),
              timestamp: now,
              actor,
              action: "ROLE_UPDATED",
              target: patch.name ?? target.name,
              details: `Bonus: +${patch.ticketBonus ?? target.ticketBonus} tickets, Auto-Join: ${
                (patch.autoJoinEligible ?? target.autoJoinEligible) ? "ON" : "OFF"
              }.`,
            },
            ...prev.auditLogs,
          ],
        };
        return runSweepOnState(base).next;
      });
    },
    []
  );

  const runAutoJoinSweep = useCallback((giveawayId?: string): number => {
    let added = 0;
    setState((prev) => {
      const swept = runSweepOnState(prev, giveawayId);
      added = swept.added;
      return swept.next;
    });
    return added;
  }, []);

  const executeAutomaticDraw = useCallback(
    async (
      giveawayId: string,
      count: number,
      notes?: string
    ): Promise<{ ok: boolean; winners?: WinnerRecord[]; error?: string }> => {
      const giveaway = state.giveaways.find((g) => g.id === giveawayId);
      if (!giveaway) return { ok: false, error: "Giveaway not found." };

      const existingWinnerMemberIds = new Set(
        state.winners.filter((w) => w.giveawayId === giveawayId).map((w) => w.memberId)
      );

      // Re-verify eligibility and recalculate fresh ticket totals at draw time
      const giveawayEntries = state.entries.filter((e) => e.giveawayId === giveawayId);
      const candidates: { member: Member; tickets: number }[] = [];

      for (const entry of giveawayEntries) {
        const member = state.members.find((m) => m.id === entry.memberId);
        if (!member) continue;
        if (state.settings.requireWalletBeforeEntry && !member.walletAddress) continue;
        if (giveaway.preventDuplicateWinners && existingWinnerMemberIds.has(member.id)) continue;

        const breakdown = calculateMemberTickets(member, giveaway, state.roles);
        if (!breakdown.eligible || breakdown.totalTickets <= 0) continue;
        candidates.push({ member, tickets: breakdown.totalTickets });
      }

      if (candidates.length === 0) {
        return { ok: false, error: "No eligible entries remaining for this giveaway." };
      }

      const selected = runWeightedDraw(
        candidates.map((c) => ({ memberId: c.member.id, tickets: c.tickets })),
        count,
        giveaway.preventDuplicateWinners
      );

      const now = new Date().toISOString();
      const actor = currentUser?.discordUsername ?? "admin";
      const totalTicketPool = candidates.reduce((sum, c) => sum + c.tickets, 0);
      const auditHash = await computeAuditHash(
        JSON.stringify({ giveawayId, now, selected, totalTicketPool, actor })
      );

      const drawId = uid("draw");
      const drawRecord: DrawRecord = {
        id: drawId,
        giveawayId,
        giveawayTitle: giveaway.title,
        method: "AUTOMATIC",
        executedBy: actor,
        executedAt: now,
        eligibleCount: candidates.length,
        totalTicketPool,
        winnersCount: selected.length,
        auditHash,
        notes: notes || "Weighted automatic random draw.",
      };

      const newWinners: WinnerRecord[] = selected.map((sel) => {
        const c = candidates.find((x) => x.member.id === sel.memberId)!;
        return {
          id: uid("win"),
          drawId,
          giveawayId,
          giveawayTitle: giveaway.title,
          memberId: c.member.id,
          discordUsername: c.member.discordUsername,
          discordId: c.member.discordId,
          walletAddress: c.member.walletAddress ?? "Not set",
          totalTickets: c.tickets,
          selectionMethod: "AUTOMATIC",
          selectedAt: now,
          status: "CONFIRMED",
          selectedBy: actor,
        };
      });

      setState((prev) => ({
        ...prev,
        draws: [drawRecord, ...prev.draws],
        winners: [...newWinners, ...prev.winners],
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: "AUTOMATIC_DRAW",
            target: giveaway.title,
            details: `Selected ${newWinners.length} winner(s) from ${candidates.length} eligible members (${totalTicketPool} total tickets, hash ${auditHash}).`,
          },
          ...prev.auditLogs,
        ],
      }));

      return { ok: true, winners: newWinners };
    },
    [currentUser, state.entries, state.giveaways, state.members, state.roles, state.settings.requireWalletBeforeEntry, state.winners]
  );

  const selectManualWinner = useCallback(
    async (
      giveawayId: string,
      memberId: string,
      notes?: string
    ): Promise<{ ok: boolean; winner?: WinnerRecord; error?: string }> => {
      const giveaway = state.giveaways.find((g) => g.id === giveawayId);
      const member = state.members.find((m) => m.id === memberId);
      if (!giveaway || !member) return { ok: false, error: "Giveaway or member not found." };

      if (giveaway.preventDuplicateWinners) {
        const dup = state.winners.some((w) => w.giveawayId === giveawayId && w.memberId === memberId);
        if (dup) return { ok: false, error: "This member is already a winner for this giveaway." };
      }

      const breakdown = calculateMemberTickets(member, giveaway, state.roles);
      if (!breakdown.eligible) {
        return { ok: false, error: "Member does not meet mandatory Discord role requirements." };
      }

      const now = new Date().toISOString();
      const actor = currentUser?.discordUsername ?? "admin";
      const auditHash = await computeAuditHash(
        JSON.stringify({ giveawayId, memberId, now, actor, method: "MANUAL" })
      );
      const drawId = uid("draw");

      const drawRecord: DrawRecord = {
        id: drawId,
        giveawayId,
        giveawayTitle: giveaway.title,
        method: "MANUAL",
        executedBy: actor,
        executedAt: now,
        eligibleCount: 1,
        totalTicketPool: breakdown.totalTickets,
        winnersCount: 1,
        auditHash,
        notes: notes || `Manual admin selection (Activity score ${member.activityScore}/100).`,
      };

      const winner: WinnerRecord = {
        id: uid("win"),
        drawId,
        giveawayId,
        giveawayTitle: giveaway.title,
        memberId: member.id,
        discordUsername: member.discordUsername,
        discordId: member.discordId,
        walletAddress: member.walletAddress ?? "Not set",
        totalTickets: breakdown.totalTickets,
        selectionMethod: "MANUAL",
        selectedAt: now,
        status: "CONFIRMED",
        selectedBy: actor,
      };

      setState((prev) => ({
        ...prev,
        draws: [drawRecord, ...prev.draws],
        winners: [winner, ...prev.winners],
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: "MANUAL_WINNER_PICK",
            target: giveaway.title,
            details: `Manually selected @${member.discordUsername} (${breakdown.totalTickets} tickets, activity ${member.activityScore}/100).`,
          },
          ...prev.auditLogs,
        ],
      }));

      return { ok: true, winner };
    },
    [currentUser, state.giveaways, state.members, state.roles, state.winners]
  );

  const updateWinnerStatus = useCallback((winnerId: string, status: WinnerStatus) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.winners.find((w) => w.id === winnerId);
      if (!target) return prev;
      const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
      return {
        ...prev,
        winners: prev.winners.map((w) => (w.id === winnerId ? { ...w, status } : w)),
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: "WINNER_STATUS_UPDATED",
            target: `@${target.discordUsername} (${target.giveawayTitle})`,
            details: `Status changed from ${target.status} to ${status}.`,
          },
          ...prev.auditLogs,
        ],
      };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<PlatformSettings>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
      return {
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: "SETTINGS_UPDATED",
            target: "Platform Settings",
            details: `Updated: ${Object.keys(patch).join(", ")}.`,
          },
          ...prev.auditLogs,
        ],
      };
    });
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = defaultState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  const value: StoreContextValue = {
    hydrated,
    currentUser,
    roles: state.roles,
    members: state.members,
    giveaways: state.giveaways,
    entries: state.entries,
    draws: state.draws,
    winners: state.winners,
    auditLogs: state.auditLogs,
    settings: state.settings,
    loginDemoMember,
    loginDemoAdmin,
    switchUser,
    logout,
    saveWalletAddress,
    toggleAutoJoin,
    enterGiveaway,
    createGiveaway,
    updateGiveaway,
    setGiveawayStatus,
    updateRole,
    runAutoJoinSweep,
    executeAutomaticDraw,
    selectManualWinner,
    updateWinnerStatus,
    updateSettings,
    resetDemoData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
