/** Exquisite-branded Tessera-style Discord embeds + interactive buttons. */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import { config } from "./config.js";
import { query } from "./db.js";
import { loadTicketRules, type GiveawayRow } from "./roles.js";
import type { DrawOutcome } from "./draw.js";

export const EXQUISITE_TERRACOTTA = 0xd65723;
export const EXQUISITE_ENDED = 0x6b6f63;

export const CUSTOM_IDS = {
  enter: "giveaway_enter",
  myEntries: "giveaway_my_entries",
  walletModal: "giveaway_wallet",
} as const;

export function discordTs(d: Date | string, style: "R" | "F" | "f" = "R"): string {
  const t = Math.floor(new Date(d).getTime() / 1000);
  return `<t:${t}:${style}>`;
}

export async function countEntrants(giveawayId: string): Promise<number> {
  const rows = await query<{ c: string }>(
    "SELECT COUNT(*)::text AS c FROM giveaway_entries WHERE giveaway_id = $1 AND status = 'ELIGIBLE'",
    [giveawayId]
  );
  return Number(rows[0]?.c ?? 0);
}

export async function buildGiveawayEmbed(g: GiveawayRow): Promise<EmbedBuilder> {
  const rules = await loadTicketRules(g);
  const entrants = await countEntrants(g.id);
  const ended = g.status === "COMPLETED" || new Date(g.ends_at).getTime() <= Date.now();
  const paused = g.status === "PAUSED";
  const state = ended ? "ENDED" : paused ? "PAUSED" : g.status === "UPCOMING" ? "UPCOMING" : "LIVE";

  const required =
    rules.requiredRoles.length === 0
      ? "Open to all server members"
      : rules.requiredRoles.map((r) => `@${r.name}`).join(rules.requiredRoleMode === "ANY" ? " **or** " : " **+** ") +
        (rules.requiredRoles.length > 1 ? `  _(need ${rules.requiredRoleMode === "ANY" ? "any one" : "all"})_` : "");

  const multipliers =
    rules.roleMultipliers.length === 0
      ? "No role bonuses"
      : rules.roleMultipliers.map((m) => `@${m.name} **+${m.bonus}**`).join("\n") +
        `\n_Mode: ${rules.multiplierMode === "HIGHEST_ONLY" ? "Highest role only" : "Stacking (all matching roles add up)"}_`;

  const ticketLine =
    `Base **${rules.baseTickets}** ticket` + (rules.maxTickets ? ` · Max cap **${rules.maxTickets}**` : "");

  const timing = ended
    ? `Ended ${discordTs(g.ends_at, "F")}`
    : g.status === "UPCOMING"
      ? `Starts ${discordTs(g.starts_at)} (${discordTs(g.starts_at, "F")})`
      : `Ends ${discordTs(g.ends_at)} (${discordTs(g.ends_at, "F")})`;

  const embed = new EmbedBuilder()
    .setColor(ended ? EXQUISITE_ENDED : EXQUISITE_TERRACOTTA)
    .setAuthor({ name: `EXQUISITE // ${g.partner || "Giveaway"}` })
    .setTitle(`${state === "LIVE" ? "🎉" : state === "ENDED" ? "🏁" : "⏳"} ${g.title}`)
    .setDescription(
      [
        g.description?.trim() || null,
        `**Prize:** ${g.prize_summary}`,
      ]
        .filter(Boolean)
        .join("\n\n")
    )
    .addFields(
      { name: "Spots", value: `**${g.spots}×** ${(g.spot_type || "GTD").toUpperCase()}`, inline: true },
      { name: "Status", value: `**${state}**`, inline: true },
      { name: "Entries", value: `**${entrants}** entrant${entrants === 1 ? "" : "s"}`, inline: true },
      { name: "⏱️ Timing", value: timing, inline: false },
      { name: "🔒 Required Roles", value: required, inline: true },
      { name: "🎟️ Role Multipliers", value: `${ticketLine}\n${multipliers}`, inline: true }
    )
    .setFooter({
      text: `EXQUISITE Giveaways · ${g.auto_draw ? "Automatic weighted draw" : "Manual draw"} · ID ${g.external_id ?? g.id.slice(0, 8)}`,
    })
    .setTimestamp(new Date());

  if (ended && g.audit_hash) {
    embed.addFields({ name: "🔐 Draw Audit (SHA-256)", value: `\`${g.audit_hash.slice(0, 16)}…\``, inline: false });
  }
  return embed;
}

export function buildGiveawayButtons(g: GiveawayRow): ActionRowBuilder<MessageActionRowComponentBuilder>[] {
  const ended = g.status === "COMPLETED" || new Date(g.ends_at).getTime() <= Date.now();
  const enterable = !ended && g.status === "LIVE";
  const row = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.enter}:${g.id}`)
      .setLabel(ended ? "Giveaway Ended" : "Enter Giveaway")
      .setEmoji(ended ? "🏁" : "🎉")
      .setStyle(enterable ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!enterable),
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.myEntries}:${g.id}`)
      .setLabel("My Entries")
      .setEmoji("🎟️")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setLabel("Auto-Join / Website")
      .setEmoji("⚡")
      .setStyle(ButtonStyle.Link)
      .setURL(`${config.publicAppUrl}/giveaways`)
  );
  return [row];
}

/** Winner announcement. NEVER includes wallet addresses. */
export function buildWinnerEmbed(g: GiveawayRow, outcome: DrawOutcome): EmbedBuilder {
  const winners =
    outcome.winners.length === 0
      ? "_No eligible entrants were found for this draw._"
      : outcome.winners
          .map((w, i) => `**${i + 1}.** <@${w.discordId}> · ${w.tickets} ticket${w.tickets === 1 ? "" : "s"}`)
          .join("\n");
  const badge = outcome.mode === "REROLL" ? "🔁 REROLL" : outcome.mode === "MANUAL" ? "✋ MANUAL" : "🤖 AUTOMATIC";

  return new EmbedBuilder()
    .setColor(EXQUISITE_TERRACOTTA)
    .setAuthor({ name: "EXQUISITE // Winner Announcement" })
    .setTitle(`🏆 ${g.title}`)
    .setDescription(`Congratulations to the winner${outcome.winners.length === 1 ? "" : "s"}!\n\n${winners}`)
    .addFields(
      { name: "Spots", value: `${g.spots}× ${(g.spot_type || "GTD").toUpperCase()}`, inline: true },
      { name: "Eligible Entrants", value: String(outcome.eligibleCount), inline: true },
      { name: "Ticket Pool", value: String(outcome.totalTicketPool), inline: true },
      { name: "Draw Mode", value: badge, inline: true },
      { name: "Disqualified at Draw", value: String(outcome.disqualified.length), inline: true },
      { name: "🔐 Audit Hash (SHA-256)", value: `\`${outcome.auditHash}\``, inline: false }
    )
    .setFooter({ text: "Verify this draw on the EXQUISITE Winners page · Wallets are kept private" })
    .setTimestamp(new Date(outcome.drawnAt));
}
