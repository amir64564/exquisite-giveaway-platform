export type GiveawayStatus = "UPCOMING" | "LIVE" | "PAUSED" | "COMPLETED";
export type SelectionMethod = "AUTOMATIC" | "MANUAL";
export type WinnerStatus = "PENDING" | "CONFIRMED" | "DELIVERED";
export type AccessRole = "MEMBER" | "CM" | "ADMIN";
export type CompasCharacterId = "pollen-01" | "hive-07" | "mint-88" | "atelier-x";

export interface CompasReaction {
  id: number;
  message: string;
  mood: "CELEBRATE" | "WARN" | "VERIFY" | "SWITCH" | "INFO";
}

export interface DiscordRole {
  id: string;
  name: string;
  color: string;
  ticketBonus: number;
  autoJoinEligible: boolean;
  description: string;
  memberCount: number;
}

export interface ActivityEvent {
  id: string;
  date: string; // ISO string
  type: "MESSAGE_STREAK" | "TASK_COMPLETED" | "GIVEAWAY_ENTERED" | "VOICE_EVENT" | "ROLE_GRANTED";
  label: string;
  points: number;
}

export interface Member {
  id: string;
  discordId: string;
  discordUsername: string;
  displayName: string;
  avatarColor: string;
  avatarInitials: string;
  accessRole: AccessRole;
  isAdmin: boolean; // Convenience mirror: accessRole === "ADMIN"
  inServer: boolean;
  lastRolesVerifiedAt: string;
  isBlacklisted: boolean;
  blacklistReason?: string;
  roleIds: string[];
  walletAddress: string | null;
  walletSavedAt: string | null;
  autoJoinEnabled: boolean;
  autoJoinConsentedAt: string | null;
  joinedServerAt: string;
  lastActiveAt: string;
  messages30d: number;
  reactions30d: number;
  voiceHours30d: number;
  tasksCompleted: number;
  totalTasks: number;
  activityScore: number; // 0-100
  isActive: boolean;
  activityHistory: ActivityEvent[];
}

export type Blockchain = "ETH" | "SOL" | "BTC" | "BASE";

export interface Allocation {
  label: string;
  spots: number;
}

export interface XRequirements {
  followHandles: string[];
  tweetUrl?: string;
  likeTweet?: boolean;
  repostTweet?: boolean;
  requireXAccount?: boolean;
  blueVerified?: boolean;
  minFollowers?: number;
}

export interface AdvancedOptions {
  serverName?: string;
  everyoneWins?: boolean;
  multipleAllocations?: boolean;
  excludeTeam?: boolean;
  winnerRoleId?: string;
  discordTasksOptional?: boolean;
  cmNote?: string;
  sendWinnerSheet?: boolean;
  cmDiscordId?: string;
  privateWinnerInfo?: string;
  publicNote?: string;
  privateEntryList?: boolean;
}

export interface Giveaway {
  id: string;
  slug: string;
  title: string;
  partner: string;
  collectionTag: string;
  description: string;
  prizeSummary: string;
  spots: number;
  status: GiveawayStatus;
  startsAt: string;
  endsAt: string;
  baseTickets: number;
  maxTicketsCap: number | null;
  mandatoryRoleIds: string[];
  roleBonusOverrides: Record<string, number>;
  allowAutoJoin: boolean;
  preventDuplicateWinners: boolean;
  // Wizard fields. Optional so saved and seeded giveaways keep working.
  blockchain?: Blockchain;
  allocations?: Allocation[];
  xRequirements?: XRequirements;
  requiredRoleMode?: "ALL" | "ANY";
  multiplierMode?: "STACKING" | "HIGHEST_ONLY";
  roleNames?: Record<string, string>;
  postToDiscord?: boolean;
  autoDraw?: boolean;
  discordChannelId?: string;
  pingRoleId?: string;
  winnerChannelId?: string;
  advancedOptions?: AdvancedOptions;
  bannerUrl?: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GiveawayEntry {
  id: string;
  giveawayId: string;
  memberId: string;
  source: "MANUAL" | "AUTO_JOIN";
  enteredAt: string;
  snapshotTickets: number;
}

export interface DisqualifiedEntry {
  memberId: string;
  discordUsername: string;
  reason: string;
}

export interface DrawRecord {
  id: string;
  giveawayId: string;
  giveawayTitle: string;
  method: SelectionMethod;
  executedBy: string;
  executedAt: string;
  eligibleCount: number;
  disqualifiedCount: number;
  disqualifiedReasons: DisqualifiedEntry[];
  totalTicketPool: number;
  winnersCount: number;
  auditHash: string;
  notes?: string;
}

export interface WinnerRecord {
  id: string;
  drawId: string;
  giveawayId: string;
  giveawayTitle: string;
  memberId: string;
  discordUsername: string;
  discordId: string;
  walletAddress: string;
  totalTickets: number;
  selectionMethod: SelectionMethod;
  selectedAt: string;
  status: WinnerStatus;
  selectedBy: string;
  allocation?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  details: string;
}

export interface TeamPermissions {
  cmCanRunDraws: boolean;
  cmCanUpdateWinnerStatus: boolean;
  cmCanExportWallets: boolean;
}

export interface PlatformSettings {
  guildName: string;
  guildId: string;
  activeThresholdDays: number;
  defaultBaseTickets: number;
  requireWalletBeforeEntry: boolean;
  uniqueWalletPerAccount: boolean;
  autoJoinSweepEnabled: boolean;
  teamPermissions: TeamPermissions;
}

export interface TicketBreakdown {
  eligible: boolean;
  missingMandatoryRoles: DiscordRole[];
  baseTickets: number;
  roleBonuses: { role: DiscordRole; bonus: number }[];
  uncappedTotal: number;
  totalTickets: number;
  capped: boolean;
}
