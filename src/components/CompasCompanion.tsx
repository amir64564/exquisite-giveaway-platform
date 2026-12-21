"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { COMPAS_SQUAD, CompasPixelSprite, getCompasMeta } from "./CompasSquad";

type SectionMood = "HERO" | "GIVEAWAYS" | "AUTOJOIN" | "WINNERS" | "PROFILE" | "CM" | "ADMIN";

const MOOD_META: Record<SectionMood, { badge: string; lines: string[]; excited?: boolean }> = {
  HERO: {
    badge: "§ 01 // OVERVIEW",
    lines: [
      "GM collector. Switch my squad in the Hero Stage!",
      "One-time Discord + public wallet. Zero WalletConnect popups.",
      "Move your cursor — I track live raffles & roles.",
    ],
  },
  GIVEAWAYS: {
    badge: "§ 02 // LIVE RAFFLES",
    lines: [
      "Check the green Discord Role Verified pills before entering!",
      "Compas Holder stacks +5 bonus tickets automatically.",
      "Click any giveaway card for full ticket math & entrants.",
    ],
    excited: true,
  },
  AUTOJOIN: {
    badge: "§ 03 // AUTO-PILOT",
    lines: [
      "Opt in once — eligible drops enter automatically.",
      "Admins control which Discord roles unlock Auto-Join.",
      "Pause or disable Auto-Join anytime with one click.",
    ],
  },
  WINNERS: {
    badge: "§ 04 // HALL OF WINNERS",
    lines: [
      "Weighted RNG + Manual picks — both logged transparently.",
      "Every draw re-verifies server membership & mandatory roles.",
      "Congrats to our verified EXQUISITE winners!",
    ],
    excited: true,
  },
  PROFILE: {
    badge: "§ 05 // PROFILE & ROLES",
    lines: [
      "Hit Re-verify Discord Roles to sync your latest roles live.",
      "Only public 0x addresses accepted — secrets are hard-blocked.",
      "Your saved wallet works across every raffle automatically.",
    ],
  },
  CM: {
    badge: "§ CM // OPERATIONS",
    lines: [
      "Manage live giveaways, inspect entrants & export winner CSVs.",
      "Copy ready-to-paste Discord winner announcements in 1 click.",
      "Admin-only platform settings stay safely locked.",
    ],
  },
  ADMIN: {
    badge: "§ ADMIN // CONTROL ROOM",
    lines: [
      "Full command center: CM Ops + Admin Controls + Team Access.",
      "Anti-cheat draw check disqualifies departed or blacklisted users.",
      "Assign CM or Admin access directly in Team Access Manager.",
    ],
  },
};

export function CompasCompanion() {
  const pathname = usePathname();
  const { selectedCompasId, setSelectedCompasId, compasReaction } = useStore();
  const [isDesktopInteractive, setIsDesktopInteractive] = useState(false);
  const [mood, setMood] = useState<SectionMood>("HERO");
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [scrollRotate, setScrollRotate] = useState(0);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [activeReactionText, setActiveReactionText] = useState<string | null>(null);

  const meta = getCompasMeta(selectedCompasId);

  // Sync route -> mood
  useEffect(() => {
    if (pathname.startsWith("/admin")) setMood("ADMIN");
    else if (pathname.startsWith("/cm")) setMood("CM");
    else if (pathname.startsWith("/winners")) setMood("WINNERS");
    else if (pathname.startsWith("/auto-join")) setMood("AUTOJOIN");
    else if (pathname.startsWith("/giveaways")) setMood("GIVEAWAYS");
    else if (pathname.startsWith("/profile")) setMood("PROFILE");
    else setMood("HERO");
  }, [pathname]);

  // Show temporary reaction caption when user performs an action
  useEffect(() => {
    if (!compasReaction) return;
    setActiveReactionText(compasReaction.message);
    setBubbleOpen(true);
    const t = window.setTimeout(() => setActiveReactionText(null), 5000);
    return () => window.clearTimeout(t);
  }, [compasReaction]);

  // Desktop vs mobile/reduced-motion check
  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setIsDesktopInteractive(mqDesktop.matches && !mqReduced.matches);
    sync();
    mqDesktop.addEventListener("change", sync);
    mqReduced.addEventListener("change", sync);
    return () => {
      mqDesktop.removeEventListener("change", sync);
      mqReduced.removeEventListener("change", sync);
    };
  }, []);

  // Desktop-only cursor eye-tracking + scroll rotation + section observer
  useEffect(() => {
    if (!isDesktopInteractive) {
      setEyeOffset({ x: 0, y: 0 });
      setScrollRotate(0);
      return;
    }

    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 4;
      const ny = (e.clientY / window.innerHeight - 0.5) * 3;
      setEyeOffset({ x: nx, y: ny });
    };

    const onScroll = () => {
      const y = window.scrollY;
      setScrollRotate(Math.sin(y / 220) * 6);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-compas-section]"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const val = entry.target.getAttribute("data-compas-section") as SectionMood | null;
            if (val && MOOD_META[val]) setMood(val);
          }
        }
      },
      { threshold: 0.35 }
    );
    sections.forEach((el) => observer.observe(el));

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [isDesktopInteractive, pathname]);

  const moodInfo = MOOD_META[mood];
  const displayQuote = activeReactionText ?? moodInfo.lines[quoteIdx % moodInfo.lines.length];

  const cycleCharacter = (dir: -1 | 1) => {
    const idx = COMPAS_SQUAD.findIndex((c) => c.id === selectedCompasId);
    const next = COMPAS_SQUAD[(idx + dir + COMPAS_SQUAD.length) % COMPAS_SQUAD.length];
    setSelectedCompasId(next.id);
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {bubbleOpen && (
        <div
          className="panel w-64 rounded-md p-3 text-xs shadow-brutal sm:w-72"
          style={{ borderColor: meta.accent }}
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: meta.accent }}>
              {moodInfo.badge}
            </span>
            <button
              type="button"
              onClick={() => setBubbleOpen(false)}
              className="text-muted-fg hover:text-cream"
              aria-label="Hide companion message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="leading-relaxed text-cream">
            {activeReactionText && <Sparkles className="mr-1 inline h-3 w-3 text-amber" />}
            {displayQuote}
          </p>
          <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted-fg">
            <span className="font-semibold text-cream">{meta.name}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => cycleCharacter(-1)}
                className="rounded border border-border bg-surface p-0.5 hover:border-cream/50 hover:text-cream"
                aria-label="Previous Compas character"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => cycleCharacter(1)}
                className="rounded border border-border bg-surface p-0.5 hover:border-cream/50 hover:text-cream"
                aria-label="Next Compas character"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setQuoteIdx((i) => i + 1);
          setBubbleOpen(true);
        }}
        title={`${meta.name} — Click for a tip`}
        className="group relative flex h-16 w-16 items-center justify-center rounded-md border bg-card/95 shadow-brutal transition-transform hover:scale-105 md:h-20 md:w-20"
        style={{
          borderColor: meta.accent,
          transform: isDesktopInteractive ? `rotate(${scrollRotate}deg)` : undefined,
        }}
      >
        <div
          className={
            isDesktopInteractive
              ? moodInfo.excited || activeReactionText
                ? "animate-compas-excited"
                : "animate-compas-float"
              : ""
          }
        >
          <CompasPixelSprite
            characterId={selectedCompasId}
            eyeOffset={eyeOffset}
            animated={isDesktopInteractive}
            className="h-14 w-14 md:h-16 md:w-16"
          />
        </div>
        <span
          className="absolute -bottom-1.5 -left-1.5 rounded border border-bg px-1.5 py-0.5 text-[9px] font-bold uppercase text-bg"
          style={{ backgroundColor: meta.accent }}
        >
          {meta.name.split("-")[0]}
        </span>
      </button>
    </div>
  );
}
