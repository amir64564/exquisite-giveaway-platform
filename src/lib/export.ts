import type { WinnerRecord } from "./types";

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildWinnersCsv(winners: WinnerRecord[]): string {
  const headers = [
    "Giveaway",
    "Discord Username",
    "Discord ID",
    "Wallet Address",
    "Tickets",
    "Allocation",
    "Selection Method",
    "Date",
    "Status",
  ];
  const rows = winners.map((w) => [
    w.giveawayTitle,
    `@${w.discordUsername}`,
    w.discordId,
    w.walletAddress,
    w.totalTickets,
    w.allocation ?? "",
    w.selectionMethod,
    new Date(w.selectedAt).toISOString(),
    w.status,
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
}

export function downloadWinnersCsv(winners: WinnerRecord[], filenamePrefix = "exquisite-winners"): void {
  if (typeof window === "undefined") return;
  const csv = buildWinnersCsv(winners);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatDiscordAnnouncement(
  winners: WinnerRecord[],
  giveawayTitle?: string
): string {
  if (winners.length === 0) {
    return "No winners selected yet.";
  }
  const title = giveawayTitle ?? winners[0].giveawayTitle;
  const lines = winners.map(
    (w, i) =>
      `${i + 1}. <@${w.discordId}> (@${w.discordUsername}) — ${w.totalTickets} tickets [${w.selectionMethod}]`
  );
  return [
    `**EXQUISITE GIVEAWAY WINNERS — ${title}**`,
    "",
    "Congratulations to our verified winners:",
    ...lines,
    "",
    "All wallets were verified from saved EXQUISITE profiles. Open a ticket if you need to confirm delivery status.",
  ].join("\n");
}
