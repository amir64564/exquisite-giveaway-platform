/** Exquisite Discord giveaway embeds + interactive buttons. */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import { config } from "./config.js";
import { query } from "./db.js";
import { loadTicketRules, type GiveawayRow, type RoleRef, type TicketRules } from "./roles.js";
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

const CHAIN_LABELS: Record<string, string> = {
  ETH: "⟠ Ethereum",
  SOL: "◎ Solana",
  BTC: "₿ Bitcoin",
  BASE: "🔵 Base",
};

/** Uploaded images are stored as data URLs and sent to Discord as attachments. */
export function embedFiles(g: Pick<GiveawayRow, "banner_url" | "image_url">): { name: string; data: Buffer }[] {
  return (
    [
      ["banner", g.banner_url],
      ["image", g.image_url],
    ] as const
  ).flatMap(([slot, url]) => {
    const m = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(url ?? "");
    return m ? [{ name: `${slot}.${m[1]}`, data: Buffer.from(m[2], "base64") }] : [];
  });
}

function embedImageUrl(g: GiveawayRow, slot: "banner" | "image"): string | null {
  const url = slot === "banner" ? g.banner_url : g.image_url;
  if (!url) return null;
  if (url.startsWith("https://")) return url;
  const file = embedFiles(g).find((f) => f.name.startsWith(`${slot}.`));
  return file ? `attachment://${file.name}` : null;
}

const roleTag = (r: RoleRef) => (/^\d{15,22}$/.test(r.roleId) ? `<@&${r.roleId}>` : `@${r.name.replace(/^@/, "")}`);

/** The "what you need" list shown in the embed, one requirement per line. */
export function buildChecklist(g: GiveawayRow, rules: TicketRules): string[] {
  const options = g.advanced_options ?? {};
  const x = g.x_requirements ?? {};
  const server = `**${options.serverName || "EXQUISITE"}**`;
  const lines: string[] = [];

  if (!options.discordTasksOptional) lines.push(`✅ Join ${server}`);
  const required = rules.requiredRoles.map(roleTag);
  if (required.length && rules.requiredRoleMode === "ANY" && required.length > 1) {
    lines.push(`✅ Have one of ${required.join(", ")} (${rules.baseTickets}x) in ${server}`);
  } else {
    for (const tag of required) lines.push(`✅ Have ${tag} (${rules.baseTickets}x) in ${server}`);
  }
  const bonus = rules.roleMultipliers.filter((m) => m.bonus > 0);
  if (bonus.length) {
    const mode = rules.multiplierMode === "HIGHEST_ONLY" ? "highest only" : "stack";
    const cap = rules.maxTickets ? ` · max ${rules.maxTickets}` : "";
    lines.push(`✅ Bonus entries (${mode}): ${bonus.map((m) => `${roleTag(m)} (+${m.bonus})`).join(", ")}${cap}`);
  }
  for (const raw of x.followHandles ?? []) {
    const handle = raw.replace(/^@/, "");
    if (/^\w{1,15}$/.test(handle)) lines.push(`✅ Follow [@${handle}](https://x.com/${handle}) on X`);
  }
  const tweet = tweetLink(x.tweetUrl);
  if (tweet && x.likeTweet) lines.push(`✅ Like [this tweet](${tweet})`);
  if (tweet && x.repostTweet) lines.push(`✅ Repost [this tweet](${tweet})`);
  if (x.blueVerified) lines.push("✅ Blue Verified X account");
  if (x.minFollowers) lines.push(`✅ At least ${x.minFollowers} X followers`);
  if (x.requireXAccount) lines.push("✅ X / Twitter account required");
  return lines;
}

function tweetLink(value: string | undefined): string | null {
  if (!value) return null;
  if (/^\d{5,25}$/.test(value)) return `https://x.com/i/status/${value}`;
  return /^https:\/\/(www\.)?(x|twitter)\.com\/\w{1,15}\/status\/\d+[^\s()]*$/.test(value) ? value : null;
}

export function winnersText(g: Pick<GiveawayRow, "spots" | "allocations" | "advanced_options">): string {
  if (g.advanced_options?.everyoneWins) return "Everyone who enters";
  const tiers = (g.allocations ?? []).filter((a) => a.spots > 0);
  return tiers.length ? `${g.spots} (${tiers.map((a) => `${a.spots} ${a.label}`).join(" · ")})` : String(g.spots);
}

export function renderGiveawayEmbed(g: GiveawayRow, rules: TicketRules, entrants: number): EmbedBuilder {
  const ended = g.status === "COMPLETED" || new Date(g.ends_at).getTime() <= Date.now();
  const prefix = ended ? "Ended · " : g.status === "PAUSED" ? "Paused · " : g.status === "UPCOMING" ? "Upcoming · " : "";
  const prize = g.prize_summary?.trim();
  // Auto-generated summaries such as "45 spots" only repeat the WINNERS field.
  const showPrize = prize && !/^\d+\s*[x×]?\s*(spots?|winners?)$/i.test(prize);

  const description = [
    g.description?.trim().slice(0, 1500) || null,
    showPrize ? `**Prize:** ${prize}` : null,
    buildChecklist(g, rules).join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 4096);

  const embed = new EmbedBuilder()
    .setColor(ended ? EXQUISITE_ENDED : EXQUISITE_TERRACOTTA)
    .setTitle(`${prefix}${g.title}`.slice(0, 256))
    .addFields(
      { name: ended ? "RAFFLE ENDED" : "RAFFLE END IN", value: discordTs(g.ends_at), inline: false },
      { name: "WINNERS", value: winnersText(g), inline: false }
    )
    .setFooter({
      text: `EXQUISITE Giveaways · ${g.auto_draw ? "Automatic draw" : "Manual draw"} · ID ${g.external_id ?? g.id.slice(0, 8)}`,
    });
  if (description) embed.setDescription(description);
  if (g.blockchain) embed.addFields({ name: "BLOCKCHAIN", value: CHAIN_LABELS[g.blockchain] ?? g.blockchain, inline: false });
  if (!g.advanced_options?.privateEntryList) embed.addFields({ name: "ENTRIES", value: String(entrants), inline: false });
  if (ended && g.audit_hash) {
    embed.addFields({ name: "Draw audit (SHA-256)", value: `\`${g.audit_hash.slice(0, 16)}…\``, inline: false });
  }
  const banner = embedImageUrl(g, "banner");
  const image = embedImageUrl(g, "image");
  if (banner) embed.setImage(banner);
  if (image) embed.setThumbnail(image);
  return embed;
}

export async function buildGiveawayEmbed(g: GiveawayRow): Promise<EmbedBuilder> {
  return renderGiveawayEmbed(g, await loadTicketRules(g), await countEntrants(g.id));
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
  const list = outcome.winners.map(
    (w, i) => `**${i + 1}.** <@${w.discordId}>${w.allocation ? ` · ${w.allocation}` : ""} · ${w.tickets} ticket${w.tickets === 1 ? "" : "s"}`
  );
  let shown = 0;
  for (let length = 0; shown < list.length && length + list[shown].length < 3000; shown++) length += list[shown].length + 1;
  const winners =
    list.length === 0
      ? "_No eligible entrants were found for this draw._"
      : list.slice(0, shown).join("\n") + (shown < list.length ? `\n…and ${list.length - shown} more` : "");
  const note = g.advanced_options?.publicNote?.trim().slice(0, 600);
  const badge = outcome.mode === "REROLL" ? "🔁 REROLL" : outcome.mode === "MANUAL" ? "✋ MANUAL" : "🤖 AUTOMATIC";

  return new EmbedBuilder()
    .setColor(EXQUISITE_TERRACOTTA)
    .setAuthor({ name: "EXQUISITE // Winner Announcement" })
    .setTitle(`🏆 ${g.title}`)
    .setDescription(`Congratulations to the winner${outcome.winners.length === 1 ? "" : "s"}!\n\n${winners}${note ? `\n\n${note}` : ""}`)
    .addFields(
      { name: "Winners", value: winnersText(g), inline: true },
      { name: "Eligible Entrants", value: String(outcome.eligibleCount), inline: true },
      { name: "Ticket Pool", value: String(outcome.totalTicketPool), inline: true },
      { name: "Draw Mode", value: badge, inline: true },
      { name: "Disqualified at Draw", value: String(outcome.disqualified.length), inline: true },
      { name: "🔐 Audit Hash (SHA-256)", value: `\`${outcome.auditHash}\``, inline: false }
    )
    .setFooter({ text: "Verify this draw on the EXQUISITE Winners page · Wallets are kept private" })
    .setTimestamp(new Date(outcome.drawnAt));
}
