/** Buttons, wallet modal, and slash commands. All user replies are ephemeral (private). */
import {
  ActionRowBuilder,
  GuildMember,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  type ModalSubmitInteraction,
} from "discord.js";
import { config } from "./config.js";
import { pool, query } from "./db.js";
import { CUSTOM_IDS } from "./embeds.js";
import {
  checkEntry,
  getGuild,
  giveawayOpenForEntry,
  handleDraw,
  publishGiveaway,
  refreshGiveawayMessage,
  saveUserWallet,
  upsertEntry,
  walletOwnerOtherThan,
  ensureUser,
} from "./giveaways.js";
import { getGiveaway, loadTicketRules, syncGuildRoles, syncMemberRoles, memberRoleIds } from "./roles.js";
import { chainFor, maskWallet, validatePublicWallet } from "./wallet.js";

const EPH = { flags: MessageFlags.Ephemeral } as const;

export const slashCommands = [
  new SlashCommandBuilder()
    .setName("giveaway-post")
    .setDescription("Post or refresh a giveaway embed in a Discord channel (Admin/CM)")
    .addStringOption((o) => o.setName("giveaway").setDescription("Giveaway ID (website id, slug or DB id)").setRequired(true))
    .addChannelOption((o) => o.setName("channel").setDescription("Channel to post in (default: configured channel)")),
  new SlashCommandBuilder()
    .setName("giveaway-draw")
    .setDescription("Run the weighted winner draw for a giveaway (Admin/CM)")
    .addStringOption((o) => o.setName("giveaway").setDescription("Giveaway ID").setRequired(true)),
  new SlashCommandBuilder()
    .setName("giveaway-reroll")
    .setDescription("Reroll winners, excluding all previous winners (Admin/CM)")
    .addStringOption((o) => o.setName("giveaway").setDescription("Giveaway ID").setRequired(true)),
  new SlashCommandBuilder()
    .setName("my-wallet")
    .setDescription("View or save your public wallet address")
    .addStringOption((o) => o.setName("address").setDescription("Public EVM (0x...) or Solana address")),
  new SlashCommandBuilder().setName("sync-roles").setDescription("Re-sync Discord roles into the giveaway database (Admin/CM)"),
].map((c) => c.toJSON());

export async function registerSlashCommands(client: Client) {
  if (!client.application) return;
  const guild = await getGuild(client);
  await guild.commands.set(slashCommands);
  console.log(`[exquisite-bot] Registered ${slashCommands.length} guild slash commands.`);
}

async function isTeam(interaction: Interaction): Promise<boolean> {
  if (config.adminDiscordIds.includes(interaction.user.id)) return true;
  const m = interaction.member;
  if (m instanceof GuildMember && (m.permissions.has(PermissionFlagsBits.ManageGuild) || m.permissions.has(PermissionFlagsBits.Administrator))) {
    return true;
  }
  const rows = await query<{ access_role: string }>("SELECT access_role FROM users WHERE discord_id = $1", [interaction.user.id]);
  return rows[0]?.access_role === "ADMIN" || rows[0]?.access_role === "CM";
}

function breakdownText(ev: { baseTickets: number; matchedRoles: { name: string; bonus: number }[]; totalTickets: number; capped: boolean; bonusTickets: number }) {
  const lines = [`• Base: **${ev.baseTickets}**`];
  for (const r of ev.matchedRoles) lines.push(`• @${r.name}: **+${r.bonus}**`);
  if (ev.capped) lines.push("• Max ticket cap applied");
  lines.push(`**Total: ${ev.totalTickets} ticket${ev.totalTickets === 1 ? "" : "s"}**`);
  return lines.join("\n");
}

const WALLET_LABELS = {
  EVM: "Public EVM address (0x...)",
  SOL: "Public Solana address",
  BTC: "Public Bitcoin address",
  ANY: "Public EVM (0x...) or Solana address",
} as const;

async function handleEnter(client: Client, interaction: Extract<Interaction, { isButton(): boolean }>, giveawayId: string) {
  if (!interaction.isButton()) return;
  const check = await checkEntry(client, giveawayId, interaction.user.id, interaction.user.username);
  const closed = giveawayOpenForEntry(check.giveaway);
  if (closed) return void (await interaction.reply({ content: `⛔ ${closed}`, ...EPH }));
  if (!check.evaluation.eligible) {
    return void (await interaction.reply({
      content: `⛔ You are not eligible for **${check.giveaway.title}**.\n${check.evaluation.reasons.map((r) => `• ${r}`).join("\n")}`,
      ...EPH,
    }));
  }

  if (!check.wallet) {
    const modal = new ModalBuilder()
      .setCustomId(`${CUSTOM_IDS.walletModal}:${check.giveaway.id}`)
      .setTitle("Enter Your Public Wallet");
    const input = new TextInputBuilder()
      .setCustomId("wallet")
      .setLabel(WALLET_LABELS[chainFor(check.giveaway.blockchain) ?? "ANY"])
      .setPlaceholder("Public address only, never a private key")
      .setStyle(TextInputStyle.Short)
      .setMinLength(32)
      .setMaxLength(64)
      .setRequired(true);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
    return void (await interaction.showModal(modal));
  }

  const res = await upsertEntry(check.giveaway, interaction.user.id, check.username, check.wallet, check.evaluation, "DISCORD");
  await interaction.reply({
    content:
      `${res.created ? "✅ You are entered" : "ℹ️ Your entry is confirmed"} in **${check.giveaway.title}**!\n` +
      `Wallet: \`${maskWallet(check.wallet)}\`\n\n${breakdownText(check.evaluation)}`,
    ...EPH,
  });
  await refreshGiveawayMessage(client, check.giveaway.id);
}

async function handleWalletModal(client: Client, interaction: ModalSubmitInteraction, giveawayId: string) {
  await interaction.deferReply(EPH);
  const raw = interaction.fields.getTextInputValue("wallet");
  const check = await checkEntry(client, giveawayId, interaction.user.id, interaction.user.username);
  const v = validatePublicWallet(raw, chainFor(check.giveaway.blockchain));
  if (!v.valid || !v.normalized) return void (await interaction.editReply(`⛔ ${v.error}`));

  const closed = giveawayOpenForEntry(check.giveaway);
  if (closed) return void (await interaction.editReply(`⛔ ${closed}`));
  if (!check.evaluation.eligible) {
    return void (await interaction.editReply(`⛔ Not eligible.\n${check.evaluation.reasons.map((r) => `• ${r}`).join("\n")}`));
  }
  const other = await walletOwnerOtherThan(v.normalized, interaction.user.id);
  if (other) {
    return void (await interaction.editReply("⛔ This wallet is already saved by another Discord account. Each wallet can only be linked to one account."));
  }
  await saveUserWallet(interaction.user.id, check.username, v.normalized, v.chain ?? "EVM");
  const res = await upsertEntry(check.giveaway, interaction.user.id, check.username, v.normalized, check.evaluation, "DISCORD");
  await interaction.editReply(
    `${res.created ? "✅ Wallet saved & you are entered" : "ℹ️ Wallet saved & entry confirmed"} in **${check.giveaway.title}**!\n` +
      `Wallet: \`${maskWallet(v.normalized)}\` (${v.chain})\n\n${breakdownText(check.evaluation)}`
  );
  await refreshGiveawayMessage(client, check.giveaway.id);
}

async function handleMyEntries(client: Client, interaction: Extract<Interaction, { isButton(): boolean }>, giveawayId: string) {
  if (!interaction.isButton()) return;
  const check = await checkEntry(client, giveawayId, interaction.user.id, interaction.user.username);
  const entry = await query<{ total_tickets: number; status: string; entry_source: string; disqualification_reason: string | null }>(
    "SELECT total_tickets, status, entry_source, disqualification_reason FROM giveaway_entries WHERE giveaway_id = $1 AND discord_id = $2",
    [check.giveaway.id, interaction.user.id]
  );
  const e = entry[0];
  const status = e
    ? e.status === "ELIGIBLE"
      ? `✅ Entered via ${e.entry_source.replace("_", "-")}`
      : `❌ Disqualified: ${e.disqualification_reason ?? "unknown"}`
    : "Not entered yet";
  const rules = await loadTicketRules(check.giveaway);
  const elig = check.evaluation.eligible ? "Eligible" : `Not eligible — ${check.evaluation.reasons.join("; ")}`;
  await interaction.reply({
    content:
      `🎟️ **${check.giveaway.title}**\nStatus: ${status}\nEligibility: ${elig}\nWallet: \`${maskWallet(check.wallet)}\`\n` +
      `Multiplier mode: ${rules.multiplierMode === "HIGHEST_ONLY" ? "Highest role only" : "Stacking"}\n\n${breakdownText(check.evaluation)}`,
    ...EPH,
  });
}

async function handleSlash(client: Client, interaction: ChatInputCommandInteraction) {
  const name = interaction.commandName;

  if (name === "my-wallet") {
    const addr = interaction.options.getString("address");
    if (!addr) {
      const rows = await query<{ public_wallet_address: string | null; wallet_chain: string | null }>(
        "SELECT public_wallet_address, wallet_chain FROM users WHERE discord_id = $1",
        [interaction.user.id]
      );
      const w = rows[0]?.public_wallet_address;
      return void (await interaction.reply({
        content: w ? `Your saved public wallet: \`${maskWallet(w)}\`` : "You have no saved wallet yet. Use `/my-wallet address:<public address>`.",
        ...EPH,
      }));
    }
    const v = validatePublicWallet(addr);
    if (!v.valid || !v.normalized) return void (await interaction.reply({ content: `⛔ ${v.error}`, ...EPH }));
    await ensureUser(interaction.user.id, interaction.user.username);
    if (await walletOwnerOtherThan(v.normalized, interaction.user.id)) {
      return void (await interaction.reply({ content: "⛔ This wallet is already linked to another Discord account.", ...EPH }));
    }
    await saveUserWallet(interaction.user.id, interaction.user.username, v.normalized, v.chain ?? "EVM");
    return void (await interaction.reply({ content: `✅ Saved public wallet \`${maskWallet(v.normalized)}\` (${v.chain}).`, ...EPH }));
  }

  if (!(await isTeam(interaction))) {
    return void (await interaction.reply({ content: "⛔ Only EXQUISITE Admin / CM team members can use this command.", ...EPH }));
  }

  if (name === "sync-roles") {
    await interaction.deferReply(EPH);
    const guild = await getGuild(client);
    const n = await syncGuildRoles(guild);
    let members = 0;
    try {
      const all = await guild.members.fetch();
      for (const [, m] of all) {
        if (m.user.bot) continue;
        await syncMemberRoles(m.id, m.user.username, memberRoleIds(m), m.nickname);
        members++;
      }
    } catch (err) {
      console.warn("[exquisite-bot] full member fetch failed:", (err as Error).message);
    }
    return void (await interaction.editReply(`✅ Synced ${n} roles and ${members} members.`));
  }

  const gid = interaction.options.getString("giveaway", true).trim();
  const g = await getGiveaway(gid);
  if (!g) return void (await interaction.reply({ content: `⛔ Giveaway not found: \`${gid}\``, ...EPH }));

  if (name === "giveaway-post") {
    await interaction.deferReply(EPH);
    const channel = interaction.options.getChannel("channel");
    const res = await publishGiveaway(client, g.id, channel?.id ?? null);
    return void (await interaction.editReply(`✅ ${res.edited ? "Updated" : "Posted"} **${g.title}** in <#${res.channelId}>.`));
  }

  if (name === "giveaway-draw" || name === "giveaway-reroll") {
    await interaction.deferReply(EPH);
    try {
      const outcome = await handleDraw(client, g.id, name === "giveaway-reroll" ? "REROLL" : "MANUAL", `discord:${interaction.user.id}`);
      return void (await interaction.editReply(
        `✅ ${outcome.mode} draw complete for **${g.title}**: ${outcome.winners.length} winner(s) from ${outcome.eligibleCount} eligible entrants (${outcome.disqualified.length} disqualified). Audit \`${outcome.auditHash.slice(0, 16)}\``
      ));
    } catch (err) {
      return void (await interaction.editReply(`⛔ ${(err as Error).message}`));
    }
  }
}

export function registerInteractionHandlers(client: Client) {
  client.on("interactionCreate", async (interaction) => {
    try {
      if (interaction.isButton()) {
        const [action, giveawayId] = interaction.customId.split(":");
        if (!giveawayId) return;
        if (action === CUSTOM_IDS.enter) await handleEnter(client, interaction, giveawayId);
        else if (action === CUSTOM_IDS.myEntries) await handleMyEntries(client, interaction, giveawayId);
      } else if (interaction.isModalSubmit()) {
        const [action, giveawayId] = interaction.customId.split(":");
        if (action === CUSTOM_IDS.walletModal && giveawayId) await handleWalletModal(client, interaction, giveawayId);
      } else if (interaction.isChatInputCommand()) {
        await handleSlash(client, interaction);
      }
    } catch (err) {
      console.error("[exquisite-bot] interaction error:", err);
      const msg = { content: "⚠️ Something went wrong. Please try again in a moment.", ...EPH };
      try {
        if (interaction.isRepliable()) {
          if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
          else await interaction.reply(msg);
        }
      } catch {
        /* ignore */
      }
    }
  });
  void pool;
}
