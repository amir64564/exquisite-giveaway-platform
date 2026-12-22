import { PRESET_ROLES, cleanHandle, roleKey, type GuildRole } from "@/lib/giveawayConfig";
import type { Allocation, Blockchain, DiscordRole, Giveaway } from "@/lib/types";

export type ImageSource = "PROJECT" | "EXQUISITE" | "NONE" | "UPLOAD";

export interface WizardForm {
  title: string;
  description: string;
  handleInput: string;
  project: { handle: string; name: string; avatarUrl: string; bannerUrl: string | null } | null;
  bannerSource: ImageSource;
  bannerUrl: string;
  imageSource: ImageSource;
  imageUrl: string;
  endsAt: string; // datetime-local value
  everyoneWins: boolean;
  split: boolean;
  spots: number;
  allocations: Allocation[];
  multipleAllocations: boolean;
  blockchain: Blockchain;
  gate: GuildRole[];
  gateMode: "ALL" | "ANY";
  bonuses: (GuildRole & { bonus: number })[];
  multiplierMode: "STACKING" | "HIGHEST_ONLY";
  maxTickets: number;
  follows: string[];
  tweetUrl: string;
  likeTweet: boolean;
  repostTweet: boolean;
  requireX: boolean | null; // null = on whenever X tasks exist
  blueVerified: boolean;
  minFollowers: number;
  postToDiscord: boolean;
  channelId: string;
  pingRoleId: string;
  winnerChannelId: string;
  autoDraw: boolean;
  excludeTeam: boolean;
  giveRole: boolean;
  winnerRoleId: string;
  discordTasksOptional: boolean;
  useCmNote: boolean;
  cmNote: string;
  sendWinnerSheet: boolean;
  cmDiscordId: string;
  usePrivateInfo: boolean;
  privateWinnerInfo: string;
  usePublicNote: boolean;
  publicNote: string;
  privateEntryList: boolean;
}

export const toLocalInput = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export const hoursFromNow = (hours: number) => toLocalInput(new Date(Date.now() + hours * 3_600_000));

export const isSnowflake = (value: string) => /^\d{15,22}$/.test(value);

export const emptyForm = (): WizardForm => ({
  title: "",
  description: "",
  handleInput: "",
  project: null,
  bannerSource: "NONE",
  bannerUrl: "",
  imageSource: "NONE",
  imageUrl: "",
  endsAt: hoursFromNow(24),
  everyoneWins: false,
  split: false,
  spots: 1,
  allocations: [
    { label: "GTD", spots: 1 },
    { label: "FCFS", spots: 1 },
  ],
  multipleAllocations: false,
  blockchain: "ETH",
  gate: [],
  gateMode: "ALL",
  bonuses: [],
  multiplierMode: "STACKING",
  maxTickets: 0,
  follows: [],
  tweetUrl: "",
  likeTweet: true,
  repostTweet: false,
  requireX: null,
  blueVerified: false,
  minFollowers: 0,
  postToDiscord: true,
  channelId: "",
  pingRoleId: "",
  winnerChannelId: "",
  autoDraw: true,
  excludeTeam: false,
  giveRole: false,
  winnerRoleId: "",
  discordTasksOptional: false,
  useCmNote: false,
  cmNote: "",
  sendWinnerSheet: false,
  cmDiscordId: "",
  usePrivateInfo: false,
  privateWinnerInfo: "",
  usePublicNote: false,
  publicNote: "",
  privateEntryList: false,
});

/** The server's role with this name if the bot returned one, otherwise the preset placeholder. */
export function findRole(name: string, roles: GuildRole[]): GuildRole {
  const match = (list: GuildRole[]) => list.find((r) => roleKey(r.name) === roleKey(name));
  const role = match(roles) ?? match(PRESET_ROLES) ?? { id: `preset-${roleKey(name)}`, name };
  return { id: role.id, name: role.name };
}

export function templatePatch(roles: GuildRole[]): Partial<WizardForm> {
  return {
    title: "EXQUISITE X",
    endsAt: hoursFromNow(24),
    gate: [findRole("Nouvelle Vague", roles)],
    gateMode: "ALL",
    bonuses: PRESET_ROLES.filter((r) => r.bonus > 0).map((r) => ({ ...findRole(r.name, roles), bonus: r.bonus })),
    multiplierMode: "STACKING",
    follows: ["exquisite_exe"],
    postToDiscord: true,
  };
}

/** Picks what it can out of pasted collab notes. */
export function parseImport(text: string): Partial<WizardForm> {
  const patch: Partial<WizardForm> = {};
  const title = text
    .split("\n")
    .map((line) => line.replace(/^\s*(title\s*:|#+)\s*/i, "").trim())
    .find(Boolean);
  if (title) patch.title = title.slice(0, 100);

  const tweet = /https:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/\d+/i.exec(text)?.[0];
  if (tweet) patch.tweetUrl = tweet;

  const handles = [
    ...text.matchAll(/(?:^|\s)@(\w{2,15})\b/g),
    ...text.matchAll(/(?:x|twitter)\.com\/(\w{1,15})(?![\w/])/gi),
  ]
    .map((m) => m[1])
    .filter((h) => !["everyone", "here"].includes(h.toLowerCase()));
  if (handles.length) {
    patch.follows = [...new Set(handles)];
    patch.handleInput = patch.follows.find((h) => h.toLowerCase() !== "exquisite_exe") ?? "";
  }

  const tiers = ["GTD", "FCFS", "WL"].flatMap((label) => {
    const m = new RegExp(`(\\d+)\\s*(?:x\\s*)?${label}\\b|\\b${label}\\s*[:=-]?\\s*(\\d+)`, "i").exec(text);
    return m ? [{ label, spots: Number(m[1] ?? m[2]) }] : [];
  });
  if (tiers.length) {
    patch.split = true;
    patch.allocations = tiers;
  }
  return patch;
}

export const activeTiers = (f: WizardForm) => (f.split && !f.everyoneWins ? f.allocations.filter((a) => a.spots > 0) : []);

export const totalWinners = (f: WizardForm) =>
  f.split ? activeTiers(f).reduce((sum, a) => sum + a.spots, 0) : f.spots;

/** Turns the form into the giveaway record used by the store, the preview and the bot. */
export function toGiveaway(f: WizardForm, storeRoles: DiscordRole[], serverName = "EXQUISITE"): Giveaway {
  const spots = f.everyoneWins ? 1 : Math.max(1, totalWinners(f));
  const tweet = f.tweetUrl.trim();
  const follows = f.follows.flatMap((h) => cleanHandle(h) ?? []);
  const hasX = follows.length > 0 || Boolean(tweet);
  const endsAt = new Date(f.endsAt);
  const roleNames = Object.fromEntries([...f.gate, ...f.bonuses].map((r) => [r.id, r.name]));
  // Every other role is pinned to 0 so only the bonuses chosen here apply.
  const overrides = Object.fromEntries(storeRoles.map((r) => [r.id, 0]));
  for (const r of f.bonuses) overrides[r.id] = r.bonus;
  const snowflake = (value: string) => (isSnowflake(value) ? value : "");

  return {
    id: "preview",
    slug: "preview",
    title: f.title.trim(),
    partner: f.project?.name ?? "EXQUISITE",
    collectionTag: `EXQUISITE // ${f.blockchain}`,
    description: f.description.trim(),
    prizeSummary: f.everyoneWins ? "Everyone wins" : `${spots} spot${spots === 1 ? "" : "s"}`,
    spots,
    status: "LIVE",
    startsAt: new Date().toISOString(),
    endsAt: (Number.isNaN(endsAt.getTime()) ? new Date() : endsAt).toISOString(),
    baseTickets: 1,
    maxTicketsCap: f.maxTickets || null,
    mandatoryRoleIds: f.gate.map((r) => r.id),
    roleBonusOverrides: overrides,
    roleNames,
    requiredRoleMode: f.gateMode,
    multiplierMode: f.multiplierMode,
    allowAutoJoin: true,
    preventDuplicateWinners: !(f.split && f.multipleAllocations),
    blockchain: f.blockchain,
    allocations: activeTiers(f),
    xRequirements: {
      followHandles: follows,
      tweetUrl: tweet || undefined,
      likeTweet: Boolean(tweet) && f.likeTweet,
      repostTweet: Boolean(tweet) && f.repostTweet,
      requireXAccount: f.requireX ?? hasX,
      blueVerified: f.blueVerified,
      minFollowers: f.minFollowers || undefined,
    },
    postToDiscord: f.postToDiscord,
    autoDraw: f.autoDraw,
    discordChannelId: snowflake(f.channelId),
    pingRoleId: snowflake(f.pingRoleId),
    winnerChannelId: snowflake(f.winnerChannelId),
    advancedOptions: {
      serverName,
      everyoneWins: f.everyoneWins,
      multipleAllocations: f.split && f.multipleAllocations,
      excludeTeam: f.excludeTeam,
      winnerRoleId: f.giveRole ? snowflake(f.winnerRoleId) : "",
      discordTasksOptional: f.discordTasksOptional,
      cmNote: f.useCmNote ? f.cmNote.trim() : "",
      sendWinnerSheet: f.sendWinnerSheet,
      cmDiscordId: f.sendWinnerSheet ? snowflake(f.cmDiscordId) : "",
      privateWinnerInfo: f.usePrivateInfo ? f.privateWinnerInfo.trim() : "",
      publicNote: f.usePublicNote ? f.publicNote.trim() : "",
      privateEntryList: f.privateEntryList,
    },
    bannerUrl: f.bannerUrl,
    imageUrl: f.imageUrl,
    createdAt: "",
    updatedAt: "",
  };
}

/** First problem on a step, or null when it can be left. */
export function stepError(f: WizardForm, step: number): string | null {
  if (step === 0) {
    if (!f.title.trim()) return "Add a title.";
    if (!(new Date(f.endsAt).getTime() > Date.now())) return "Choose an end time in the future.";
    if (!f.everyoneWins && totalWinners(f) < 1) return "Set at least one winner.";
    const labels = activeTiers(f).map((a) => a.label.trim().toUpperCase());
    if (labels.some((l) => !l) || new Set(labels).size !== labels.length) return "Give each allocation its own name.";
  }
  if (step === 1 && f.tweetUrl.trim() && !/^(\d{5,25}|https:\/\/(www\.)?(x|twitter)\.com\/\w+\/status\/\d+\S*)$/.test(f.tweetUrl.trim())) {
    return "Tweet must be a status link or ID.";
  }
  if (step === 2 && f.postToDiscord) {
    if ([f.channelId, f.pingRoleId, f.winnerChannelId].some((v) => v && !isSnowflake(v))) {
      return "Channel and role IDs are 15 to 22 digit numbers.";
    }
  }
  if (step === 3) {
    if (f.giveRole && !isSnowflake(f.winnerRoleId)) return "Choose the winner role or enter its ID.";
    if (f.sendWinnerSheet && !isSnowflake(f.cmDiscordId)) return "Enter the Collab Manager's Discord user ID.";
  }
  return null;
}

/** Crops an image to the given size and returns a JPEG data URL small enough to store and post. */
export async function toJpegDataUrl(src: string, width: number, height: number, fit: "cover" | "contain"): Promise<string> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#151913";
  ctx.fillRect(0, 0, width, height);
  const scale = (fit === "cover" ? Math.max : Math.min)(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return canvas.toDataURL("image/jpeg", 0.82);
}
