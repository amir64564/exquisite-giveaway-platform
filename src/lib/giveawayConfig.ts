import type { Blockchain, DiscordRole, Giveaway, Member } from "./types";

export const CHAINS: { id: Blockchain; label: string; hint: string; icon: string }[] = [
  { id: "ETH", label: "Ethereum", hint: "ETH / EVM address", icon: "⟠" },
  { id: "SOL", label: "Solana", hint: "Phantom, Backpack", icon: "◎" },
  { id: "BTC", label: "Bitcoin", hint: "bc1, 1 or 3 address", icon: "₿" },
  { id: "BASE", label: "Base", hint: "EVM address", icon: "🔵" },
];

export interface GuildRole {
  id: string;
  name: string;
}

/** Used until the bot returns the server's real roles; the bot matches these by name. */
export const PRESET_ROLES: (GuildRole & { bonus: number })[] = [
  { id: "preset-nouvelle-vague", name: "Nouvelle Vague", bonus: 0 },
  { id: "preset-exe-coded", name: "EXE Coded", bonus: 3 },
  { id: "preset-exe-booster", name: "EXE Booster", bonus: 2 },
  { id: "preset-exe-legend", name: "EXE LEGEND", bonus: 5 },
  { id: "preset-avant-garde", name: "✦ Avant-garde", bonus: 10 },
  { id: "preset-fondation", name: "✦ Fondation", bonus: 2 },
  { id: "preset-heritage", name: "✦ Héritage", bonus: 3 },
  { id: "preset-praedium", name: "✦ P R Æ D I U M", bonus: 5 },
  { id: "preset-cc", name: "✦ CC", bonus: 4 },
  { id: "preset-exe", name: "EXE", bonus: 1 },
];

/** Role names compared without "@", emoji or spacing. */
export const roleKey = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export const cleanHandle = (value: string): string | null => {
  const handle = value
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(x|twitter)\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0];
  return /^\w{1,15}$/.test(handle) ? handle : null;
};

export function winnersLabel(g: Pick<Giveaway, "spots" | "allocations" | "advancedOptions">): string {
  if (g.advancedOptions?.everyoneWins) return "Everyone who enters";
  const tiers = g.allocations?.filter((a) => a.spots > 0) ?? [];
  return tiers.length ? `${g.spots} (${tiers.map((a) => `${a.spots} ${a.label}`).join(" · ")})` : String(g.spots);
}

/** The website only stores EVM addresses, so Solana and Bitcoin entries happen in Discord. */
export const needsDiscordEntry = (g: Pick<Giveaway, "blockchain">) => g.blockchain === "SOL" || g.blockchain === "BTC";

export function isTeam(member: Member) {
  return member.accessRole !== "MEMBER";
}

/** Payload for /api/bot/publish and /api/bot/draw. */
export function buildBotPayload(g: Giveaway, roles: DiscordRole[]) {
  const roleName = (id: string) => g.roleNames?.[id] ?? roles.find((r) => r.id === id)?.name ?? id;
  const bonusIds = [...new Set([...roles.map((r) => r.id), ...Object.keys(g.roleBonusOverrides)])];
  return {
    id: g.id,
    slug: g.slug,
    title: g.title,
    partner: g.partner,
    description: g.description,
    prizeSummary: g.prizeSummary,
    spots: g.spots,
    spotType: g.allocations?.length === 1 ? g.allocations[0].label : "GTD",
    status: g.status,
    startsAt: g.startsAt,
    endsAt: g.endsAt,
    baseTickets: g.baseTickets,
    maxTickets: g.maxTicketsCap,
    allowAutoJoin: g.allowAutoJoin,
    discordChannelId: g.discordChannelId || null,
    requiredRoleMode: g.requiredRoleMode ?? "ALL",
    multiplierMode: g.multiplierMode ?? "STACKING",
    autoDraw: g.autoDraw ?? true,
    drawMode: g.autoDraw === false ? "MANUAL" : "AUTOMATIC",
    requiredRoles: g.mandatoryRoleIds.map((id) => ({ roleId: id, name: roleName(id) })),
    roleMultipliers: bonusIds
      .map((id) => ({
        roleId: id,
        name: roleName(id),
        bonus: g.roleBonusOverrides[id] ?? roles.find((r) => r.id === id)?.ticketBonus ?? 0,
      }))
      .filter((m) => m.bonus > 0),
    // Older giveaways have none of these; leaving them out keeps what the bot already stored.
    blockchain: g.blockchain,
    allocations: g.blockchain ? g.allocations ?? [] : undefined,
    xRequirements: g.xRequirements,
    pingRoleId: g.pingRoleId,
    winnerChannelId: g.winnerChannelId,
    advancedOptions: g.advancedOptions,
    bannerUrl: g.bannerUrl,
    imageUrl: g.imageUrl,
  };
}
