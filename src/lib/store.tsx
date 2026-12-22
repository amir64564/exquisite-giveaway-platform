"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  AccessRole,
  AuditLogEntry,
  CompasCharacterId,
  CompasReaction,
  DiscordRole,
  DisqualifiedEntry,
  DrawRecord,
  Giveaway,
  GiveawayEntry,
  GiveawayStatus,
  Member,
  PlatformSettings,
  TeamPermissions,
  WinnerRecord,
  WinnerStatus,
} from "./types";
import { isTeam, needsDiscordEntry } from "./giveawayConfig";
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

const STORAGE_KEY = "exquisite_giveaway_demo_v2";

interface PersistedState {
  currentUserId: string | null;
  selectedCompasId: CompasCharacterId;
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
    currentUserId: "mem-demo-admin",
    selectedCompasId: "pollen-01",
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
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function runSweepOnState(
  state: PersistedState,
  onlyGiveawayId?: string
): { next: PersistedState; added: number } {
  if (!state.settings.autoJoinSweepEnabled) return { next: state, added: 0 };

  const targetGiveaways = state.giveaways.filter(
    (g) => g.status === "LIVE" && g.allowAutoJoin && (!onlyGiveawayId || g.id === onlyGiveawayId)
  );
  if (targetGiveaways.length === 0) return { next: state, added: 0 };

  const existingKeys = new Set(state.entries.map((e) => `${e.giveawayId}::${e.memberId}`));
  const newEntries: GiveawayEntry[] = [];
  const now = new Date().toISOString();

  for (const giveaway of targetGiveaways) {
    if (needsDiscordEntry(giveaway)) continue;
    for (const member of state.members) {
      if (!member.autoJoinEnabled) continue;
      if (!member.inServer || member.isBlacklisted) continue;
      if (state.settings.requireWalletBeforeEntry && !member.walletAddress) continue;
      if (isMemberAutoJoinEligible(member, state.roles).length === 0) continue;

      const key = `${giveaway.id}::${member.id}`;
      if (existingKeys.has(key)) continue;

      const breakdown = calculateMemberTickets(member, giveaway, state.roles);
      if (!breakdown.eligible || breakdown.totalTickets <= 0) continue;

      existingKeys.add(key);
      newEntries.push({
        id: uid("ent"),
        giveawayId: giveaway.id,
        memberId: member.id,
        source: "AUTO_JOIN",
        enteredAt: now,
        snapshotTickets: breakdown.totalTickets,
      });
    }
  }

  if (newEntries.length === 0) return { next: state, added: 0 };

  const auditEntry: AuditLogEntry = {
    id: uid("aud"),
    timestamp: now,
    actor: "SYSTEM_AUTOJOIN",
    action: "AUTO_JOIN_SWEEP",
    target: onlyGiveawayId
      ? targetGiveaways[0]?.title ?? "Giveaway"
      : `${targetGiveaways.length} live giveaways`,
    details: `Auto-enrolled ${newEntries.length} eligible opted-in member entry(ies).`,
  };

  return {
    added: newEntries.length,
    next: {
      ...state,
      entries: [...newEntries, ...state.entries],
      auditLogs: [auditEntry, ...state.auditLogs],
    },
  };
}

interface StoreContextValue {
  hydrated: boolean;
  currentUser: Member | null;
  selectedCompasId: CompasCharacterId;
  compasReaction: CompasReaction | null;
  roles: DiscordRole[];
  members: Member[];
  giveaways: Giveaway[];
  entries: GiveawayEntry[];
  draws: DrawRecord[];
  winners: WinnerRecord[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;

  // Auth / Demo Switching (3-tier RBAC)
  loginDemoAdmin: () => void;
  loginDemoCm: () => void;
  loginDemoMember: () => void;
  switchUser: (memberId: string) => void;
  logout: () => void;

  // Compas Squad
  setSelectedCompasId: (id: CompasCharacterId) => void;
  triggerCompasReaction: (message: string, mood?: CompasReaction["mood"]) => void;

  // Live Discord Role Verification & Simulator
  verifyMemberRoles: (memberId: string) => Promise<{ ok: boolean; verifiedAt?: string; error?: string }>;
  simulateMemberRoles: (memberId: string, roleIds: string[], inServer: boolean) => void;

  // Profile & Auto-Join
  saveWalletAddress: (memberId: string, rawAddress: string) => { ok: boolean; error?: string };
  toggleAutoJoin: (memberId: string, enabled: boolean) => { ok: boolean; autoEnteredCount: number; error?: string };

  // Giveaway Entry
  enterGiveaway: (giveawayId: string, memberId: string) => { ok: boolean; error?: string };

  // Admin / CM Giveaway Management
  createGiveaway: (input: Omit<Giveaway, "id" | "slug" | "createdAt" | "updatedAt">) => Giveaway;
  updateGiveaway: (id: string, patch: Partial<Giveaway>) => void;
  setGiveawayStatus: (id: string, status: GiveawayStatus) => void;

  // Admin Roles, Blacklist & Team Access
  updateRole: (
    roleId: string,
    patch: Partial<Pick<DiscordRole, "ticketBonus" | "autoJoinEligible" | "description" | "name">>
  ) => void;
  runAutoJoinSweep: (giveawayId?: string) => number;
  toggleMemberBlacklist: (memberId: string, blacklisted: boolean, reason?: string) => void;
  setMemberAccessRole: (memberId: string, accessRole: AccessRole) => void;
  updateTeamPermissions: (patch: Partial<TeamPermissions>) => void;

  // Winner Selection (Anti-cheat Draw-Time Re-Verification)
  executeAutomaticDraw: (
    giveawayId: string,
    count: number,
    notes?: string
  ) => Promise<{ ok: boolean; winners?: WinnerRecord[]; disqualifiedCount?: number; error?: string }>;
  selectManualWinner: (
    giveawayId: string,
    memberId: string,
    notes?: string
  ) => Promise<{ ok: boolean; winner?: WinnerRecord; error?: string }>;
  updateWinnerStatus: (winnerId: string, status: WinnerStatus) => void;

  // Settings & Reset
  updateSettings: (patch: Partial<PlatformSettings>) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(defaultState);
  const [hydrated, setHydrated] = useState(false);
  const [compasReaction, setCompasReaction] = useState<CompasReaction | null>(null);

  const triggerCompasReaction = useCallback(
    (message: string, mood: CompasReaction["mood"] = "INFO") => {
      setCompasReaction({ id: Date.now(), message, mood });
    },
    []
  );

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

  const loginDemoAdmin = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: "mem-demo-admin" }));
    triggerCompasReaction("Switched to Admin (@web3_amir) — full control unlocked.", "INFO");
  }, [triggerCompasReaction]);

  const loginDemoCm = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: "mem-demo-cm" }));
    triggerCompasReaction("Switched to CM (@collab_lead) — CM Operations active.", "INFO");
  }, [triggerCompasReaction]);

  const loginDemoMember = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: "mem-demo-member" }));
    triggerCompasReaction("Switched to Member (@compas_holder) — public collector view.", "INFO");
  }, [triggerCompasReaction]);

  const switchUser = useCallback((memberId: string) => {
    setState((s) => ({ ...s, currentUserId: memberId }));
  }, []);

  const logout = useCallback(() => {
    setState((s) => ({ ...s, currentUserId: null }));
    triggerCompasReaction("Signed out. Connect Discord anytime to stack tickets.", "INFO");
  }, [triggerCompasReaction]);

  const setSelectedCompasId = useCallback(
    (id: CompasCharacterId) => {
      setState((s) => ({ ...s, selectedCompasId: id }));
      const names: Record<CompasCharacterId, string> = {
        "pollen-01": "Compas #10000 online! Ready to farm raffles.",
        "hive-07": "Compas #9997 hovering in. Trickster mode synced.",
        "mint-88": "Compas #9955 locked in! Feeling lucky today.",
        "atelier-x": "Compas #9878 scanning roles & ticket weights.",
      };
      triggerCompasReaction(names[id], "SWITCH");
    },
    [triggerCompasReaction]
  );

  const verifyMemberRoles = useCallback(
    async (memberId: string): Promise<{ ok: boolean; verifiedAt?: string; error?: string }> => {
      const member = state.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, error: "Member not found." };

      try {
        const params = new URLSearchParams({
          discordId: member.discordId,
          roles: member.roleIds.join(","),
          inServer: String(member.inServer),
        });
        const res = await fetch(`/api/discord/verify-roles?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          verified: boolean;
          inServer?: boolean;
          roleIds?: string[];
          verifiedAt?: string;
          error?: string;
          mode?: string;
        };

        if (!res.ok || !data.verified) {
          return { ok: false, error: data.error || "Discord role check failed." };
        }

        const verifiedAt = data.verifiedAt || new Date().toISOString();
        const nextInServer = data.inServer ?? member.inServer;
        const nextRoleIds = Array.isArray(data.roleIds) ? data.roleIds : member.roleIds;

        setState((prev) => {
          const updatedMembers = prev.members.map((m) =>
            m.id === memberId
              ? {
                  ...m,
                  inServer: nextInServer,
                  roleIds: nextInServer ? nextRoleIds : [],
                  lastRolesVerifiedAt: verifiedAt,
                }
              : m
          );
          const entries = prev.entries.map((e) => {
            if (e.memberId !== memberId) return e;
            const g = prev.giveaways.find((gw) => gw.id === e.giveawayId);
            const m = updatedMembers.find((mem) => mem.id === memberId);
            if (!g || !m || g.status === "COMPLETED") return e;
            return {
              ...e,
              snapshotTickets:
                m.inServer && !m.isBlacklisted
                  ? calculateMemberTickets(m, g, prev.roles).totalTickets
                  : 0,
            };
          });
          const log: AuditLogEntry = {
            id: uid("aud"),
            timestamp: verifiedAt,
            actor: member.discordUsername,
            action: "ROLES_VERIFIED",
            target: `@${member.discordUsername}`,
            details: `Live check (${data.mode ?? "DEMO"}): ${
              nextInServer ? `In server with ${nextRoleIds.length} role(s)` : "Not in EXQUISITE server"
            }.`,
          };
          const base = {
            ...prev,
            members: updatedMembers,
            entries,
            auditLogs: [log, ...prev.auditLogs],
          };
          return runSweepOnState(base).next;
        });

        triggerCompasReaction(
          nextInServer
            ? `Discord verified! ${nextRoleIds.length} role(s) synced live.`
            : "Alert: Not in EXQUISITE Discord server!",
          nextInServer ? "VERIFY" : "WARN"
        );
        return { ok: true, verifiedAt };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },
    [state.members, triggerCompasReaction]
  );

  const simulateMemberRoles = useCallback(
    (memberId: string, roleIds: string[], inServer: boolean) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const updatedMembers = prev.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                inServer,
                roleIds: inServer ? roleIds : [],
                lastRolesVerifiedAt: now,
              }
            : m
        );
        const entries = prev.entries.map((e) => {
          if (e.memberId !== memberId) return e;
          const g = prev.giveaways.find((gw) => gw.id === e.giveawayId);
          const m = updatedMembers.find((mem) => mem.id === memberId);
          if (!g || !m || g.status === "COMPLETED") return e;
          return {
            ...e,
            snapshotTickets:
              m.inServer && !m.isBlacklisted
                ? calculateMemberTickets(m, g, prev.roles).totalTickets
                : 0,
          };
        });
        const base = { ...prev, members: updatedMembers, entries };
        return runSweepOnState(base).next;
      });
      triggerCompasReaction(
        inServer
          ? `Roles updated (${roleIds.length} active) — tickets recalculated!`
          : "Simulated leaving EXQUISITE Discord — entries gated.",
        inServer ? "VERIFY" : "WARN"
      );
    },
    [triggerCompasReaction]
  );

  const saveWalletAddress = useCallback(
    (memberId: string, rawAddress: string): { ok: boolean; error?: string } => {
      const check = validatePublicEvmAddress(rawAddress);
      if (!check.valid || !check.normalized) {
        triggerCompasReaction("Wallet rejected — public 0x address only!", "WARN");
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
          triggerCompasReaction("Sybil guard: wallet already linked to another account!", "WARN");
          return {
            ok: false,
            error: `Sybil guard: that wallet is already linked to another Discord account (@${duplicate.discordUsername}).`,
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

      triggerCompasReaction("Public wallet saved! Ready for raffles.", "CELEBRATE");
      return { ok: true };
    },
    [state.members, state.settings.uniqueWalletPerAccount, triggerCompasReaction]
  );

  const toggleAutoJoin = useCallback(
    (memberId: string, enabled: boolean): { ok: boolean; autoEnteredCount: number; error?: string } => {
      const member = state.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, autoEnteredCount: 0, error: "Member not found." };

      if (enabled) {
        if (member.isBlacklisted) {
          return { ok: false, autoEnteredCount: 0, error: "Account is currently blacklisted from giveaways." };
        }
        if (!member.inServer) {
          return { ok: false, autoEnteredCount: 0, error: "You must be in the EXQUISITE Discord server to enable Auto-Join." };
        }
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
          details: enabled ? "User granted one-time Auto-Join consent." : "User disabled Auto-Join.",
        };
        const base = { ...prev, members, auditLogs: [log, ...prev.auditLogs] };
        if (enabled) {
          const swept = runSweepOnState(base);
          addedCount = swept.added;
          return swept.next;
        }
        return base;
      });

      triggerCompasReaction(
        enabled ? "Auto-Join armed! Matching drops enter automatically." : "Auto-Join paused. Manual mode active.",
        enabled ? "CELEBRATE" : "INFO"
      );
      return { ok: true, autoEnteredCount: addedCount };
    },
    [state.members, state.roles, state.settings.requireWalletBeforeEntry, triggerCompasReaction]
  );

  const enterGiveaway = useCallback(
    (giveawayId: string, memberId: string): { ok: boolean; error?: string } => {
      const giveaway = state.giveaways.find((g) => g.id === giveawayId);
      const member = state.members.find((m) => m.id === memberId);
      if (!giveaway || !member) return { ok: false, error: "Giveaway or member not found." };
      if (giveaway.status !== "LIVE") return { ok: false, error: "This giveaway is not currently live." };
      if (member.isBlacklisted) {
        return { ok: false, error: "Entry blocked: this account is blacklisted by an administrator." };
      }
      if (!member.inServer && !giveaway.advancedOptions?.discordTasksOptional) {
        return { ok: false, error: "Entry blocked: you are not verified in the EXQUISITE Discord server." };
      }
      if (needsDiscordEntry(giveaway)) {
        return { ok: false, error: "Enter this one in Discord, where you can save the wallet it needs." };
      }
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

      triggerCompasReaction(`Locked in with ${breakdown.totalTickets} stacked tickets! GL!`, "CELEBRATE");
      return { ok: true };
    },
    [state.entries, state.giveaways, state.members, state.roles, state.settings.requireWalletBeforeEntry, triggerCompasReaction]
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
        slug: uid(slug || "raffle"),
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

      triggerCompasReaction(`New drop launched: ${created.title}`, "CELEBRATE");
      return created;
    },
    [triggerCompasReaction]
  );

  const updateGiveaway = useCallback((id: string, patch: Partial<Giveaway>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.giveaways.find((g) => g.id === id);
      if (!target) return prev;
      const updated = { ...target, ...patch, updatedAt: now };
      const giveaways = prev.giveaways.map((g) => (g.id === id ? updated : g));
      const entries = prev.entries.map((e) => {
        if (e.giveawayId !== id) return e;
        const m = prev.members.find((mem) => mem.id === e.memberId);
        if (!m) return e;
        const b = calculateMemberTickets(m, updated, prev.roles);
        return {
          ...e,
          snapshotTickets: m.inServer && !m.isBlacklisted ? b.totalTickets : 0,
        };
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
            details: `Updated giveaway while ${updated.status} (spots: ${updated.spots}, base tickets: ${updated.baseTickets}).`,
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
        const entries = prev.entries.map((e) => {
          const g = prev.giveaways.find((gw) => gw.id === e.giveawayId);
          const m = prev.members.find((mem) => mem.id === e.memberId);
          if (!g || !m || g.status === "COMPLETED") return e;
          return {
            ...e,
            snapshotTickets:
              m.inServer && !m.isBlacklisted ? calculateMemberTickets(m, g, roles).totalTickets : 0,
          };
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

  const toggleMemberBlacklist = useCallback(
    (memberId: string, blacklisted: boolean, reason = "Flagged by admin") => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.members.find((m) => m.id === memberId);
        if (!target) return prev;
        const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
        const members = prev.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                isBlacklisted: blacklisted,
                blacklistReason: blacklisted ? reason : undefined,
                autoJoinEnabled: blacklisted ? false : m.autoJoinEnabled,
              }
            : m
        );
        return {
          ...prev,
          members,
          auditLogs: [
            {
              id: uid("aud"),
              timestamp: now,
              actor,
              action: blacklisted ? "MEMBER_BLACKLISTED" : "MEMBER_UNBLACKLISTED",
              target: `@${target.discordUsername}`,
              details: blacklisted
                ? `Blacklisted from all entries & draws (${reason}).`
                : "Removed from blacklist.",
            },
            ...prev.auditLogs,
          ],
        };
      });
    },
    []
  );

  const setMemberAccessRole = useCallback((memberId: string, accessRole: AccessRole) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.members.find((m) => m.id === memberId);
      if (!target) return prev;
      const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
      const members = prev.members.map((m) =>
        m.id === memberId ? { ...m, accessRole, isAdmin: accessRole === "ADMIN" } : m
      );
      return {
        ...prev,
        members,
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: "TEAM_ACCESS_UPDATED",
            target: `@${target.discordUsername}`,
            details: `Changed access role from ${target.accessRole} to ${accessRole}.`,
          },
          ...prev.auditLogs,
        ],
      };
    });
  }, []);

  const updateTeamPermissions = useCallback((patch: Partial<TeamPermissions>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const actor = prev.members.find((m) => m.id === prev.currentUserId)?.discordUsername ?? "admin";
      return {
        ...prev,
        settings: {
          ...prev.settings,
          teamPermissions: { ...prev.settings.teamPermissions, ...patch },
        },
        auditLogs: [
          {
            id: uid("aud"),
            timestamp: now,
            actor,
            action: "TEAM_PERMISSIONS_UPDATED",
            target: "CM Role Permissions",
            details: `Updated CM permissions: ${Object.entries(patch)
              .map(([k, v]) => `${k}=${v}`)
              .join(", ")}.`,
          },
          ...prev.auditLogs,
        ],
      };
    });
  }, []);

  const executeAutomaticDraw = useCallback(
    async (
      giveawayId: string,
      count: number,
      notes?: string
    ): Promise<{ ok: boolean; winners?: WinnerRecord[]; disqualifiedCount?: number; error?: string }> => {
      const giveaway = state.giveaways.find((g) => g.id === giveawayId);
      if (!giveaway) return { ok: false, error: "Giveaway not found." };

      const existingWinnerMemberIds = new Set(
        state.winners.filter((w) => w.giveawayId === giveawayId).map((w) => w.memberId)
      );

      // Draw-Time Anti-Cheat Eligibility Re-Verification
      const giveawayEntries = state.entries.filter((e) => e.giveawayId === giveawayId);
      const candidates: { member: Member; tickets: number }[] = [];
      const disqualifiedReasons: DisqualifiedEntry[] = [];

      for (const entry of giveawayEntries) {
        const member = state.members.find((m) => m.id === entry.memberId);
        if (!member) continue;

        if (member.isBlacklisted) {
          disqualifiedReasons.push({
            memberId: member.id,
            discordUsername: member.discordUsername,
            reason: "Blacklisted account",
          });
          continue;
        }
        if (giveaway.advancedOptions?.excludeTeam && isTeam(member)) {
          disqualifiedReasons.push({
            memberId: member.id,
            discordUsername: member.discordUsername,
            reason: "Team members cannot win this giveaway",
          });
          continue;
        }
        if (!member.inServer && !giveaway.advancedOptions?.discordTasksOptional) {
          disqualifiedReasons.push({
            memberId: member.id,
            discordUsername: member.discordUsername,
            reason: "Left EXQUISITE Discord server",
          });
          continue;
        }
        if (state.settings.requireWalletBeforeEntry && !member.walletAddress) {
          disqualifiedReasons.push({
            memberId: member.id,
            discordUsername: member.discordUsername,
            reason: "No valid saved wallet",
          });
          continue;
        }
        if (giveaway.preventDuplicateWinners && existingWinnerMemberIds.has(member.id)) {
          disqualifiedReasons.push({
            memberId: member.id,
            discordUsername: member.discordUsername,
            reason: "Already won this giveaway",
          });
          continue;
        }

        const breakdown = calculateMemberTickets(member, giveaway, state.roles);
        if (!breakdown.eligible || breakdown.totalTickets <= 0) {
          disqualifiedReasons.push({
            memberId: member.id,
            discordUsername: member.discordUsername,
            reason: `Lost mandatory role(s): ${breakdown.missingMandatoryRoles.map((r) => r.name).join(", ")}`,
          });
          continue;
        }

        candidates.push({ member, tickets: breakdown.totalTickets });
      }

      if (candidates.length === 0) {
        return {
          ok: false,
          disqualifiedCount: disqualifiedReasons.length,
          error: `No eligible entries remaining (${disqualifiedReasons.length} disqualified at draw-time check).`,
        };
      }

      const ticketPool = candidates.map((c) => ({ memberId: c.member.id, tickets: c.tickets }));
      const options = giveaway.advancedOptions;
      const tiers = giveaway.allocations?.filter((a) => a.spots > 0) ?? [];
      let selected: { memberId: string; tickets: number; allocation?: string }[];
      if (options?.everyoneWins) {
        selected = runWeightedDraw(ticketPool, ticketPool.length);
      } else if (tiers.length && count === giveaway.spots) {
        let remaining = ticketPool;
        selected = tiers.flatMap((tier) => {
          const picked = runWeightedDraw(remaining, tier.spots);
          if (!options?.multipleAllocations) {
            remaining = remaining.filter((c) => !picked.some((p) => p.memberId === c.memberId));
          }
          return picked.map((p) => ({ ...p, allocation: tier.label }));
        });
      } else {
        selected = runWeightedDraw(ticketPool, count, giveaway.preventDuplicateWinners);
      }

      const now = new Date().toISOString();
      const actor = currentUser?.discordUsername ?? "admin";
      const totalTicketPool = candidates.reduce((s, c) => s + c.tickets, 0);
      const drawId = uid("draw");
      const hashPayload = JSON.stringify({
        drawId,
        giveawayId,
        now,
        pool: candidates.map((c) => [c.member.discordId, c.tickets]),
        disqualified: disqualifiedReasons.map((d) => [d.discordUsername, d.reason]),
        winners: selected.map((w) => w.memberId),
      });
      const auditHash = await computeAuditHash(hashPayload);

      const newWinners: WinnerRecord[] = selected.map((sel) => {
        const m = candidates.find((c) => c.member.id === sel.memberId)!.member;
        return {
          id: uid("win"),
          drawId,
          giveawayId,
          giveawayTitle: giveaway.title,
          memberId: m.id,
          discordUsername: m.discordUsername,
          discordId: m.discordId,
          allocation: sel.allocation,
          walletAddress: m.walletAddress ?? "Not set",
          totalTickets: sel.tickets,
          selectionMethod: "AUTOMATIC",
          selectedAt: now,
          status: "CONFIRMED",
          selectedBy: actor,
        };
      });

      const drawRecord: DrawRecord = {
        id: drawId,
        giveawayId,
        giveawayTitle: giveaway.title,
        method: "AUTOMATIC",
        executedBy: actor,
        executedAt: now,
        eligibleCount: candidates.length,
        disqualifiedCount: disqualifiedReasons.length,
        disqualifiedReasons,
        totalTicketPool,
        winnersCount: newWinners.length,
        auditHash,
        notes: notes?.trim() || undefined,
      };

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
            details: `Selected ${newWinners.length} winner(s) from ${candidates.length} verified entrants (${disqualifiedReasons.length} auto-disqualified, hash ${auditHash}).`,
          },
          ...prev.auditLogs,
        ],
      }));

      triggerCompasReaction(
        `Draw complete! ${newWinners.length} winner(s) crowned (${disqualifiedReasons.length} disqualified).`,
        "CELEBRATE"
      );
      return { ok: true, winners: newWinners, disqualifiedCount: disqualifiedReasons.length };
    },
    [
      currentUser?.discordUsername,
      state.entries,
      state.giveaways,
      state.members,
      state.roles,
      state.settings.requireWalletBeforeEntry,
      state.winners,
      triggerCompasReaction,
    ]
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

      if (member.isBlacklisted) {
        return { ok: false, error: `@${member.discordUsername} is blacklisted and cannot be selected.` };
      }
      if (!member.inServer) {
        return { ok: false, error: `@${member.discordUsername} is no longer in the EXQUISITE Discord server.` };
      }
      if (state.settings.requireWalletBeforeEntry && !member.walletAddress) {
        return { ok: false, error: `@${member.discordUsername} has not saved a public wallet address.` };
      }

      if (giveaway.preventDuplicateWinners) {
        const dup = state.winners.some((w) => w.giveawayId === giveawayId && w.memberId === memberId);
        if (dup) return { ok: false, error: `@${member.discordUsername} already won this giveaway.` };
      }

      const breakdown = calculateMemberTickets(member, giveaway, state.roles);
      if (!breakdown.eligible) {
        return {
          ok: false,
          error: `@${member.discordUsername} is missing mandatory role(s): ${breakdown.missingMandatoryRoles
            .map((r) => r.name)
            .join(", ")}`,
        };
      }

      const now = new Date().toISOString();
      const actor = currentUser?.discordUsername ?? "admin";
      const drawId = uid("draw");
      const auditHash = await computeAuditHash(`${drawId}:${giveawayId}:${member.discordId}:${now}`);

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

      const drawRecord: DrawRecord = {
        id: drawId,
        giveawayId,
        giveawayTitle: giveaway.title,
        method: "MANUAL",
        executedBy: actor,
        executedAt: now,
        eligibleCount: 1,
        disqualifiedCount: 0,
        disqualifiedReasons: [],
        totalTicketPool: breakdown.totalTickets,
        winnersCount: 1,
        auditHash,
        notes: notes?.trim() || `Manual pick for @${member.discordUsername} (activity score ${member.activityScore}).`,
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
            details: `Manually selected @${member.discordUsername} (${breakdown.totalTickets} tickets, score ${member.activityScore}).`,
          },
          ...prev.auditLogs,
        ],
      }));

      triggerCompasReaction(`Manual pick logged: @${member.discordUsername}!`, "CELEBRATE");
      return { ok: true, winner };
    },
    [
      currentUser?.discordUsername,
      state.giveaways,
      state.members,
      state.roles,
      state.settings.requireWalletBeforeEntry,
      state.winners,
      triggerCompasReaction,
    ]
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
            target: `@${target.discordUsername}`,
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
    triggerCompasReaction("Demo state reset cleanly.", "INFO");
  }, [triggerCompasReaction]);

  const value: StoreContextValue = {
    hydrated,
    currentUser,
    selectedCompasId: state.selectedCompasId,
    compasReaction,
    roles: state.roles,
    members: state.members,
    giveaways: state.giveaways,
    entries: state.entries,
    draws: state.draws,
    winners: state.winners,
    auditLogs: state.auditLogs,
    settings: state.settings,
    loginDemoAdmin,
    loginDemoCm,
    loginDemoMember,
    switchUser,
    logout,
    setSelectedCompasId,
    triggerCompasReaction,
    verifyMemberRoles,
    simulateMemberRoles,
    saveWalletAddress,
    toggleAutoJoin,
    enterGiveaway,
    createGiveaway,
    updateGiveaway,
    setGiveawayStatus,
    updateRole,
    runAutoJoinSweep,
    toggleMemberBlacklist,
    setMemberAccessRole,
    updateTeamPermissions,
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
