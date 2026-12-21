"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type SectionMood = "HERO" | "GIVEAWAYS" | "AUTOJOIN" | "WINNERS" | "ADMIN";

const MOOD_META: Record<
  SectionMood,
  { badge: string; lines: string[]; accent: string; excited?: boolean }
> = {
  HERO: {
    badge: "§ 01 // COMPAS GUIDE",
    lines: [
      "GM collector. Ready to stack tickets?",
      "One-time Discord + public wallet. No WalletConnect needed.",
      "Move your cursor — I'm watching the raffles.",
    ],
    accent: "#4B5BAB",
  },
  GIVEAWAYS: {
    badge: "§ 02 // LIVE RAFFLES",
    lines: [
      "Live drops! Compas Holder stacks +5 tickets.",
      "Mandatory roles & live edits update tickets automatically.",
      "Tap any raffle card to inspect your ticket math.",
    ],
    accent: "#d65723",
    excited: true,
  },
  AUTOJOIN: {
    badge: "§ 03 // AUTO-PILOT",
    lines: [
      "Auto-Join active! Opt in once, never miss a drop.",
      "Admins control which Discord roles unlock Auto-Join.",
      "You can switch Auto-Join off anytime.",
    ],
    accent: "#c7ff5a",
  },
  WINNERS: {
    badge: "§ 04 // HALL OF WINNERS",
    lines: [
      "Weighted RNG + Manual picks — both logged transparently.",
      "Every draw stamps a cryptographic audit hash.",
      "Congrats to our EXQUISITE community winners!",
    ],
    accent: "#ffcf5c",
    excited: true,
  },
  ADMIN: {
    badge: "§ ADMIN // CONTROL ROOM",
    lines: [
      "Full command center: edit live giveaways & run draws.",
      "Track active vs inactive members before picking limited spots.",
      "Every admin action is recorded in the Audit Log.",
    ],
    accent: "#ff6a3d",
  },
};

export function CompasCompanion() {
  const pathname = usePathname();
  const [isDesktopInteractive, setIsDesktopInteractive] = useState(false);
  const [mood, setMood] = useState<SectionMood>("HERO");
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [scrollShift, setScrollShift] = useState(0);
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Detect desktop >= 768px AND !prefers-reduced-motion
  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = () => {
      setIsDesktopInteractive(mqDesktop.matches && !mqReduced.matches);
    };
    update();
    mqDesktop.addEventListener("change", update);
    mqReduced.addEventListener("change", update);
    return () => {
      mqDesktop.removeEventListener("change", update);
      mqReduced.removeEventListener("change", update);
    };
  }, []);

  // Route-based default mood + section IntersectionObserver on Home
  useEffect(() => {
    if (pathname.startsWith("/admin")) {
      setMood("ADMIN");
      return;
    }
    if (pathname.startsWith("/winners")) {
      setMood("WINNERS");
      return;
    }
    if (pathname.startsWith("/auto-join") || pathname.startsWith("/profile")) {
      setMood("AUTOJOIN");
      return;
    }
    if (pathname.startsWith("/giveaways")) {
      setMood("GIVEAWAYS");
      return;
    }

    setMood("HERO");
    if (!isDesktopInteractive) return;

    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-compas-section]")
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const val = entry.target.getAttribute("data-compas-section") as SectionMood | null;
            if (val && MOOD_META[val]) {
              setMood(val);
            }
          }
        }
      },
      { threshold: 0.35 }
    );

    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname, isDesktopInteractive]);

  // Desktop-only mouse tracking & scroll parallax (disabled on mobile / reduced motion)
  useEffect(() => {
    if (!isDesktopInteractive || minimized) return;

    let rafId = 0;
    const onMouseMove = (e: MouseEvent) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const maxEye = 2.6;
        setEyeOffset({
          x: (dx / dist) * Math.min(maxEye, dist / 90),
          y: (dy / dist) * Math.min(maxEye, dist / 90),
        });
        setTilt({
          rx: Math.max(-10, Math.min(10, -(dy / window.innerHeight) * 18)),
          ry: Math.max(-12, Math.min(12, (dx / window.innerWidth) * 20)),
        });
      });
    };

    const onScroll = () => {
      const y = window.scrollY;
      setScrollShift(Math.sin(y / 140) * 8);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [isDesktopInteractive, minimized]);

  const meta = MOOD_META[mood];

  // Lightweight static badge for mobile (<768px) or prefers-reduced-motion
  if (!isDesktopInteractive) {
    return (
      <div className="fixed bottom-3 right-3 z-40">
        <button
          type="button"
          onClick={() => {
            setBubbleOpen((v) => !v);
            setLineIndex((i) => (i + 1) % meta.lines.length);
          }}
          aria-label="Compas Companion"
          className="panel flex items-center gap-2 rounded px-2.5 py-1.5 text-xs text-cream shadow-brutal"
        >
          <PixelCompasSvg accent={meta.accent} eyeX={0} eyeY={0} size={24} staticMode />
          <span className="font-pixel text-[10px] uppercase tracking-wider">COMPAS</span>
        </button>
        {bubbleOpen && (
          <div className="panel mt-2 max-w-[230px] rounded p-2.5 text-[11px] text-cream shadow-brutal">
            <div className="mb-1 text-[10px] text-muted-fg">{meta.badge}</div>
            <p>{meta.lines[lineIndex]}</p>
          </div>
        )}
      </div>
    );
  }

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed bottom-5 right-5 z-40 panel flex items-center gap-2 rounded px-3 py-2 text-xs text-cream shadow-brutal hover:border-cream"
      >
        <PixelCompasSvg accent={meta.accent} eyeX={0} eyeY={0} size={24} staticMode />
        <span className="font-pixel text-[10px] uppercase">WAKE COMPAS</span>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2 select-none"
      style={{ transform: `translateY(${scrollShift.toFixed(1)}px)` }}
    >
      {bubbleOpen && (
        <div className="panel max-w-[260px] rounded p-3 text-xs text-cream shadow-brutal">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: meta.accent }}>
              {meta.badge}
            </span>
            <button
              type="button"
              onClick={() => setBubbleOpen(false)}
              className="text-[10px] text-muted-fg hover:text-cream"
            >
              [×]
            </button>
          </div>
          <p className="leading-relaxed text-cream/90">{meta.lines[lineIndex]}</p>
        </div>
      )}

      <div className="group relative flex flex-col items-end">
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            setBubbleOpen(true);
            setLineIndex((i) => (i + 1) % meta.lines.length);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              setBubbleOpen(true);
              setLineIndex((i) => (i + 1) % meta.lines.length);
            }
          }}
          onMouseEnter={() => setBubbleOpen(true)}
          title="Click Compas for tips"
          className={`cursor-pointer rounded-md border border-border bg-card/90 p-2.5 shadow-brutal backdrop-blur transition-colors hover:border-cream ${
            meta.excited ? "animate-compas-excited" : "animate-compas-float"
          }`}
          style={{
            transform: `perspective(500px) rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg)`,
          }}
        >
          <PixelCompasSvg
            accent={meta.accent}
            eyeX={eyeOffset.x}
            eyeY={eyeOffset.y}
            size={74}
            staticMode={false}
          />
          <div className="mt-1 flex items-center justify-between gap-2 border-t border-border/70 pt-1">
            <span className="font-pixel text-[9px] uppercase tracking-wider text-cream">
              COMPAS
            </span>
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: meta.accent }}
              title={meta.badge}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMinimized(true)}
          className="mt-1 text-[10px] text-muted-fg opacity-0 transition-opacity hover:text-cream group-hover:opacity-100"
        >
          // minimize
        </button>
      </div>
    </div>
  );
}

function PixelCompasSvg({
  accent,
  eyeX,
  eyeY,
  size,
  staticMode,
}: {
  accent: string;
  eyeX: number;
  eyeY: number;
  size: number;
  staticMode: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className="pixel-art block"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Periwinkle pixel backdrop inspired by Compas by HARTO */}
      <rect x="2" y="2" width="28" height="28" rx="3" fill="#4B5BAB" fillOpacity="0.22" />

      {/* Pixel Wings */}
      <g className={staticMode ? "" : "animate-wing"}>
        <rect x="3" y="13" width="4" height="6" fill="#e6e7d9" fillOpacity="0.85" />
        <rect x="2" y="15" width="2" height="3" fill={accent} fillOpacity="0.9" />
        <rect x="25" y="13" width="4" height="6" fill="#e6e7d9" fillOpacity="0.85" />
        <rect x="28" y="15" width="2" height="3" fill={accent} fillOpacity="0.9" />
      </g>

      {/* Antennae */}
      <rect x="11" y="4" width="2" height="4" fill="#e6e7d9" />
      <rect x="10" y="3" width="2" height="2" fill={accent} />
      <rect x="19" y="4" width="2" height="4" fill="#e6e7d9" />
      <rect x="20" y="3" width="2" height="2" fill={accent} />

      {/* Head & Body */}
      <rect x="8" y="8" width="16" height="15" fill="#151913" />
      <rect x="9" y="9" width="14" height="13" fill="#e6e7d9" />
      {/* Accent Visor Stripe */}
      <rect x="9" y="9" width="14" height="3" fill={accent} />

      {/* Eye Sockets */}
      <rect x="10" y="13" width="5" height="5" fill="#090b08" />
      <rect x="17" y="13" width="5" height="5" fill="#090b08" />

      {/* Tracking Pupils */}
      <rect
        x={11.5 + eyeX * 0.55}
        y={14.5 + eyeY * 0.55}
        width="2"
        height="2"
        fill="#e6e7d9"
      />
      <rect
        x={18.5 + eyeX * 0.55}
        y={14.5 + eyeY * 0.55}
        width="2"
        height="2"
        fill="#e6e7d9"
      />

      {/* Pixel Smile */}
      <rect x="13" y="20" width="6" height="1.5" fill="#090b08" />

      {/* Feet */}
      <rect x="10" y="23" width="3" height="3" fill={accent} />
      <rect x="19" y="23" width="3" height="3" fill={accent} />
    </svg>
  );
}
