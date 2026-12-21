"use client";

import React, { useState } from "react";
import { Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { GiveawayCard } from "@/components/GiveawayCard";
import type { GiveawayStatus } from "@/lib/types";

export default function GiveawaysPage() {
  const { giveaways } = useStore();
  const [statusFilter, setStatusFilter] = useState<"ALL" | GiveawayStatus>("ALL");
  const [query, setQuery] = useState("");

  const list = giveaways.filter((g) => {
    if (statusFilter !== "ALL" && g.status !== statusFilter) return false;
    if (
      query.trim() &&
      !`${g.title} ${g.partner} ${g.collectionTag}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="section-eyebrow">§ GIVEAWAYS // UPCOMING · LIVE · COMPLETED</div>
          <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">All Giveaways</h1>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-fg" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search giveaways or partners..."
            className="w-full rounded border border-border bg-card py-2 pl-9 pr-3 text-xs text-cream placeholder:text-muted-fg focus:border-terracotta focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["ALL", "LIVE", "UPCOMING", "PAUSED", "COMPLETED"] as const).map((tab) => {
          const count =
            tab === "ALL"
              ? giveaways.length
              : giveaways.filter((g) => g.status === tab).length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded border px-3 py-1.5 text-xs uppercase tracking-wider ${
                statusFilter === tab
                  ? "border-terracotta bg-terracotta text-bg font-bold"
                  : "border-border bg-card text-muted-fg hover:text-cream"
              }`}
            >
              {tab} ({count})
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <div className="panel rounded-md p-10 text-center text-xs text-muted-fg">
          No giveaways match this filter.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {list.map((g) => (
            <GiveawayCard key={g.id} giveaway={g} />
          ))}
        </div>
      )}
    </div>
  );
}
