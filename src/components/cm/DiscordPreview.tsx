"use client";

import React from "react";
import { CHAINS, winnersLabel, type GuildRole } from "@/lib/giveawayConfig";
import type { Giveaway } from "@/lib/types";

const Mention = ({ name }: { name: string }) => (
  <span className="rounded bg-periwinkle/30 px-1 text-cream">@{name}</span>
);

const Link = ({ children }: { children: React.ReactNode }) => <span className="text-[#8ea1ff] underline">{children}</span>;

/** Mirrors renderGiveawayEmbed in bot/src/embeds.ts. */
export function DiscordPreview({ giveaway: g, pingRole }: { giveaway: Giveaway; pingRole?: GuildRole }) {
  const x = g.xRequirements;
  const name = (id: string) => g.roleNames?.[id] ?? id;
  const server = <strong>{g.advancedOptions?.serverName || "EXQUISITE"}</strong>;
  const bonuses = Object.entries(g.roleBonusOverrides).filter(([, bonus]) => bonus > 0);
  const gate = g.mandatoryRoleIds;
  const lines: React.ReactNode[] = [];

  if (!g.advancedOptions?.discordTasksOptional) lines.push(<>Join {server}</>);
  if (g.requiredRoleMode === "ANY" && gate.length > 1) {
    lines.push(
      <>
        Have one of {gate.map((id) => <React.Fragment key={id}><Mention name={name(id)} /> </React.Fragment>)}({g.baseTickets}x) in{" "}
        {server}
      </>
    );
  } else {
    for (const id of gate) {
      lines.push(
        <>
          Have <Mention name={name(id)} /> ({g.baseTickets}x) in {server}
        </>
      );
    }
  }
  if (bonuses.length) {
    lines.push(
      <>
        Bonus entries ({g.multiplierMode === "HIGHEST_ONLY" ? "highest only" : "stack"}):{" "}
        {bonuses.map(([id, bonus], i) => (
          <React.Fragment key={id}>
            {i > 0 && ", "}
            <Mention name={name(id)} /> (+{bonus})
          </React.Fragment>
        ))}
        {g.maxTicketsCap ? ` · max ${g.maxTicketsCap}` : ""}
      </>
    );
  }
  for (const handle of x?.followHandles ?? []) {
    lines.push(
      <>
        Follow <Link>@{handle}</Link> on X
      </>
    );
  }
  if (x?.tweetUrl && x.likeTweet) lines.push(<>Like <Link>this tweet</Link></>);
  if (x?.tweetUrl && x.repostTweet) lines.push(<>Repost <Link>this tweet</Link></>);
  if (x?.blueVerified) lines.push("Blue Verified X account");
  if (x?.minFollowers) lines.push(`At least ${x.minFollowers} X followers`);
  if (x?.requireXAccount) lines.push("X / Twitter account required");

  const chain = CHAINS.find((c) => c.id === g.blockchain);
  const ends = new Date(g.endsAt).getTime();
  const hours = Math.max(0, Math.round((ends - Date.now()) / 3_600_000));
  const fields = [
    ["RAFFLE END IN", hours >= 48 ? `in ${Math.round(hours / 24)} days` : `in ${hours} hours`],
    ["WINNERS", winnersLabel(g)],
    ["BLOCKCHAIN", chain ? `${chain.icon} ${chain.label}` : "Any"],
    ...(g.advancedOptions?.privateEntryList ? [] : [["ENTRIES", "0"]]),
  ];

  return (
    <div className="min-w-0 space-y-2 break-words rounded-md border border-border bg-surface p-3 text-xs">
      {pingRole && (
        <div>
          <Mention name={pingRole.name} />
        </div>
      )}
      <div className="rounded border-l-4 border-terracotta bg-card p-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="text-sm font-semibold text-cream">{g.title || "Giveaway title"}</div>
            {g.description && <p className="whitespace-pre-line text-cream/85">{g.description}</p>}
            <ul className="space-y-1 leading-relaxed text-cream/90">
              {lines.map((line, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden>✅</span>
                  <span className="min-w-0">{line}</span>
                </li>
              ))}
            </ul>
          </div>
          {g.imageUrl && <img src={g.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />}
        </div>
        <dl className="mt-3 space-y-2">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="font-semibold text-cream">{label}</dt>
              <dd className="text-muted-fg tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {g.bannerUrl && <img src={g.bannerUrl} alt="" className="mt-3 aspect-[3/1] w-full rounded object-cover" />}
      </div>
      <div className="flex gap-2">
        <span className="rounded bg-terracotta px-3 py-1.5 font-semibold text-bg">Enter Giveaway</span>
        <span className="rounded bg-muted px-3 py-1.5 text-cream">My Entries</span>
      </div>
    </div>
  );
}
