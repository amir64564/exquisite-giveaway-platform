import type { DiscordRole, Giveaway, Member, TicketBreakdown } from "./types";

/**
 * Calculates a member's eligibility and stacked ticket total for a giveaway.
 * Combines base tickets + all matching Discord role bonuses (with optional per-giveaway overrides).
 */
export function calculateMemberTickets(
  member: Member,
  giveaway: Giveaway,
  allRoles: DiscordRole[]
): TicketBreakdown {
  const roleMap = new Map(allRoles.map((r) => [r.id, r]));
  const memberRoleSet = new Set(member.roleIds);

  const missingMandatoryRoles: DiscordRole[] = [];
  for (const reqId of giveaway.mandatoryRoleIds) {
    if (!memberRoleSet.has(reqId)) {
      const role = roleMap.get(reqId);
      if (role) missingMandatoryRoles.push(role);
    }
  }

  const eligible = missingMandatoryRoles.length === 0;
  const roleBonuses: { role: DiscordRole; bonus: number }[] = [];

  for (const roleId of member.roleIds) {
    const role = roleMap.get(roleId);
    if (!role) continue;
    const bonus =
      giveaway.roleBonusOverrides[roleId] !== undefined
        ? giveaway.roleBonusOverrides[roleId]
        : role.ticketBonus;
    if (bonus > 0) {
      roleBonuses.push({ role, bonus });
    }
  }

  const bonusSum = roleBonuses.reduce((acc, item) => acc + item.bonus, 0);
  const uncappedTotal = giveaway.baseTickets + bonusSum;
  const capped = giveaway.maxTicketsCap !== null && uncappedTotal > giveaway.maxTicketsCap;
  const totalTickets = eligible
    ? capped && giveaway.maxTicketsCap !== null
      ? giveaway.maxTicketsCap
      : uncappedTotal
    : 0;

  return {
    eligible,
    missingMandatoryRoles,
    baseTickets: giveaway.baseTickets,
    roleBonuses,
    uncappedTotal,
    totalTickets,
    capped,
  };
}

export function isMemberAutoJoinEligible(
  member: Member,
  allRoles: DiscordRole[]
): DiscordRole[] {
  const roleMap = new Map(allRoles.map((r) => [r.id, r]));
  const qualifying: DiscordRole[] = [];
  for (const id of member.roleIds) {
    const role = roleMap.get(id);
    if (role && role.autoJoinEligible) {
      qualifying.push(role);
    }
  }
  return qualifying;
}
