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

  // A required role that only exists on Discord must still gate entry, so it is never skipped.
  let missingMandatoryRoles: DiscordRole[] = giveaway.mandatoryRoleIds
    .filter((id) => !memberRoleSet.has(id))
    .map(
      (id) =>
        roleMap.get(id) ?? {
          id,
          name: giveaway.roleNames?.[id] ?? id,
          color: "#9aa08e",
          ticketBonus: 0,
          autoJoinEligible: false,
          description: "",
          memberCount: 0,
        }
    );
  if (giveaway.requiredRoleMode === "ANY" && missingMandatoryRoles.length < giveaway.mandatoryRoleIds.length) {
    missingMandatoryRoles = [];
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

  if (giveaway.multiplierMode === "HIGHEST_ONLY" && roleBonuses.length > 1) {
    roleBonuses.sort((a, b) => b.bonus - a.bonus);
    roleBonuses.length = 1;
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
