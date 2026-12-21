export type GiveawayStatus = "UPCOMING" | "LIVE" | "PAUSED" | "COMPLETED";
export type SelectionMethod = "AUTOMATIC" | "MANUAL";
export type WinnerStatus = "PENDING" | "CONFIRMED" | "DELIVERED";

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
  isAdmin: boolean;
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
  roleBonusOverrides: Record<string, number>; // optional per-giveaway override
  allowAutoJoin: boolean;
  preventDuplicateWinners: boolean;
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

export interface DrawRecord {
  id: string;
  giveawayId: string;
  giveawayTitle: string;
  method: SelectionMethod;
  executedBy: string;
  executedAt: string;
  eligibleCount: number;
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
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  details: string;
}

export interface PlatformSettings {
  guildName: string;
  guildId: string;
  activeThresholdDays: number;
  defaultBaseTickets: number;
  requireWalletBeforeEntry: boolean;
  uniqueWalletPerAccount: boolean;
  autoJoinSweepEnabled: boolean;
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
