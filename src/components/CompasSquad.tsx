"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { CompasCharacterId } from "@/lib/types";
import { useStore } from "@/lib/store";

export interface CompasCharacterMeta {
  id: CompasCharacterId;
  name: string;
  tag: string;
  vibe: string;
  accent: string;
  bgTint: string;
  tagline: string;
}

export const COMPAS_SQUAD: CompasCharacterMeta[] = [
  {
    id: "pollen-01",
    name: "Pollen-01",
    tag: "ANTENNA BOT",
    vibe: "Energetic",
    accent: "#d65723",
    bgTint: "rgba(214, 87, 35, 0.16)",
    tagline: "Stacks every bonus ticket on sight.",
  },
  {
    id: "hive-07",
    name: "Hive-07",
    tag: "WINGED GUARDIAN",
    vibe: "Chill",
    accent: "#4B5BAB",
    bgTint: "rgba(75, 91, 171, 0.22)",
    tagline: "Watches Discord roles & Auto-Join sync.",
  },
  {
    id: "mint-88",
    name: "Mint-88",
    tag: "HORNED COLLECTOR",
    vibe: "Lucky",
    accent: "#c7ff5a",
    bgTint: "rgba(199, 255, 90, 0.14)",
    tagline: "Manifests weighted RNG critical hits.",
  },
  {
    id: "atelier-x",
    name: "Atelier-X",
    tag: "VISOR CRITIC",
    vibe: "Editorial",
    accent: "#ffcf5c",
    bgTint: "rgba(255, 207, 92, 0.14)",
    tagline: "Audits hashes, wallets & Sybil flags.",
  },
];

export function getCompasMeta(id: CompasCharacterId): CompasCharacterMeta {
  return COMPAS_SQUAD.find((c) => c.id === id) ?? COMPAS_SQUAD[0];
}

export function CompasPixelSprite({
  characterId,
  eyeOffset = { x: 0, y: 0 },
  animated = true,
  className = "h-32 w-32",
}: {
  characterId: CompasCharacterId;
  eyeOffset?: { x: number; y: number };
  animated?: boolean;
  className?: string;
}) {
  const ex = Math.max(-2.5, Math.min(2.5, eyeOffset.x));
  const ey = Math.max(-2, Math.min(2, eyeOffset.y));

  if (characterId === "pollen-01") {
    // Terracotta / Cream antenna bot — energetic Compas silhouette
    return (
      <svg
        viewBox="0 0 128 128"
        shapeRendering="crispEdges"
        className={`pixel-art select-none ${className}`}
        aria-label="Pollen-01 Compas companion"
      >
        {/* Antennae */}
        <g className={animated ? "animate-antenna" : ""}>
          <rect x="46" y="12" width="6" height="22" fill="#090b08" />
          <rect x="76" y="12" width="6" height="22" fill="#090b08" />
          <rect x="42" y="8" width="12" height="10" fill="#ff6a3d" />
          <rect x="74" y="8" width="12" height="10" fill="#ff6a3d" />
          <rect x="44" y="10" width="4" height="4" fill="#e6e7d9" />
          <rect x="76" y="10" width="4" height="4" fill="#e6e7d9" />
        </g>
        {/* Little side sparks / ears */}
        <rect x="24" y="48" width="8" height="20" fill="#090b08" />
        <rect x="96" y="48" width="8" height="20" fill="#090b08" />
        <rect x="26" y="52" width="4" height="12" fill="#ffcf5c" />
        <rect x="98" y="52" width="4" height="12" fill="#ffcf5c" />
        {/* Chunky pixel body outline */}
        <rect x="32" y="30" width="64" height="58" fill="#090b08" />
        <rect x="36" y="34" width="56" height="50" fill="#d65723" />
        {/* Cream belly / chest plate */}
        <rect x="42" y="64" width="44" height="16" fill="#e6e7d9" />
        <rect x="46" y="68" width="36" height="8" fill="#ff6a3d" />
        {/* Top highlight */}
        <rect x="40" y="36" width="48" height="4" fill="#ff8458" />
        {/* Eyes */}
        <rect x="44" y="46" width="14" height="12" fill="#ffffff" />
        <rect x="70" y="46" width="14" height="12" fill="#ffffff" />
        <g transform={`translate(${ex}, ${ey})`}>
          <rect x="49" y="50" width="6" height="6" fill="#090b08" />
          <rect x="75" y="50" width="6" height="6" fill="#090b08" />
          <rect x="49" y="50" width="2" height="2" fill="#ffffff" />
          <rect x="75" y="50" width="2" height="2" fill="#ffffff" />
        </g>
        {/* Happy pixel grin */}
        <rect x="52" y="68" width="24" height="4" fill="#090b08" />
        <rect x="56" y="72" width="16" height="4" fill="#e6e7d9" />
        {/* Legs */}
        <rect x="40" y="88" width="16" height="18" fill="#090b08" />
        <rect x="72" y="88" width="16" height="18" fill="#090b08" />
        <rect x="44" y="90" width="8" height="12" fill="#e6e7d9" />
        <rect x="76" y="90" width="8" height="12" fill="#e6e7d9" />
      </svg>
    );
  }

  if (characterId === "hive-07") {
    // Periwinkle #4B5BAB winged pollinator — chill guardian
    return (
      <svg
        viewBox="0 0 128 128"
        shapeRendering="crispEdges"
        className={`pixel-art select-none ${className}`}
        aria-label="Hive-07 Compas companion"
      >
        {/* Fluttering pixel wings */}
        <g className={animated ? "animate-wing" : ""}>
          <rect x="8" y="38" width="24" height="28" fill="#090b08" />
          <rect x="12" y="42" width="18" height="20" fill="#c7ff5a" opacity="0.88" />
          <rect x="16" y="46" width="8" height="8" fill="#e6e7d9" />
          <rect x="96" y="38" width="24" height="28" fill="#090b08" />
          <rect x="98" y="42" width="18" height="20" fill="#c7ff5a" opacity="0.88" />
          <rect x="104" y="46" width="8" height="8" fill="#e6e7d9" />
        </g>
        {/* Halo / Antennae */}
        <g className={animated ? "animate-antenna" : ""}>
          <rect x="50" y="14" width="6" height="18" fill="#090b08" />
          <rect x="72" y="14" width="6" height="18" fill="#090b08" />
          <rect x="48" y="10" width="10" height="8" fill="#c7ff5a" />
          <rect x="70" y="10" width="10" height="8" fill="#c7ff5a" />
        </g>
        {/* Body */}
        <rect x="32" y="30" width="64" height="58" fill="#090b08" />
        <rect x="36" y="34" width="56" height="50" fill="#4B5BAB" />
        <rect x="40" y="36" width="48" height="6" fill="#6f80d8" />
        {/* Guardian scarf stripe */}
        <rect x="36" y="68" width="56" height="10" fill="#2c366b" />
        <rect x="58" y="68" width="12" height="10" fill="#c7ff5a" />
        {/* Eyes */}
        <rect x="44" y="46" width="14" height="14" fill="#e6e7d9" />
        <rect x="70" y="46" width="14" height="14" fill="#e6e7d9" />
        <g transform={`translate(${ex}, ${ey})`}>
          <rect x="49" y="51" width="6" height="6" fill="#090b08" />
          <rect x="75" y="51" width="6" height="6" fill="#090b08" />
          <rect x="49" y="51" width="2" height="2" fill="#c7ff5a" />
          <rect x="75" y="51" width="2" height="2" fill="#c7ff5a" />
        </g>
        {/* Chill smile */}
        <rect x="56" y="62" width="16" height="4" fill="#090b08" />
        {/* Legs */}
        <rect x="42" y="88" width="14" height="16" fill="#090b08" />
        <rect x="72" y="88" width="14" height="16" fill="#090b08" />
        <rect x="46" y="90" width="6" height="10" fill="#4B5BAB" />
        <rect x="76" y="90" width="6" height="10" fill="#4B5BAB" />
      </svg>
    );
  }

  if (characterId === "mint-88") {
    // Emerald / Gold horned collector — lucky/hype
    return (
      <svg
        viewBox="0 0 128 128"
        shapeRendering="crispEdges"
        className={`pixel-art select-none ${className}`}
        aria-label="Mint-88 Compas companion"
      >
        {/* Gold pixel horns */}
        <g className={animated ? "animate-antenna" : ""}>
          <rect x="34" y="10" width="12" height="22" fill="#090b08" />
          <rect x="82" y="10" width="12" height="22" fill="#090b08" />
          <rect x="36" y="12" width="8" height="18" fill="#ffcf5c" />
          <rect x="84" y="12" width="8" height="18" fill="#ffcf5c" />
          <rect x="30" y="10" width="8" height="8" fill="#ffcf5c" />
          <rect x="90" y="10" width="8" height="8" fill="#ffcf5c" />
        </g>
        {/* Body */}
        <rect x="30" y="30" width="68" height="58" fill="#090b08" />
        <rect x="34" y="34" width="60" height="50" fill="#4d8b31" />
        <rect x="38" y="36" width="52" height="6" fill="#c7ff5a" />
        {/* Lucky ticket badge on chest */}
        <rect x="48" y="68" width="32" height="12" fill="#ffcf5c" />
        <rect x="52" y="72" width="24" height="4" fill="#090b08" />
        {/* Wide hype eyes */}
        <rect x="42" y="44" width="16" height="14" fill="#ffffff" />
        <rect x="70" y="44" width="16" height="14" fill="#ffffff" />
        <g transform={`translate(${ex}, ${ey})`}>
          <rect x="48" y="48" width="6" height="8" fill="#090b08" />
          <rect x="76" y="48" width="6" height="8" fill="#090b08" />
          <rect x="48" y="48" width="3" height="3" fill="#ffcf5c" />
          <rect x="76" y="48" width="3" height="3" fill="#ffcf5c" />
        </g>
        {/* Big Compas toothy grin */}
        <rect x="48" y="60" width="32" height="6" fill="#090b08" />
        <rect x="52" y="60" width="6" height="4" fill="#ffffff" />
        <rect x="62" y="60" width="6" height="4" fill="#ffffff" />
        <rect x="72" y="60" width="6" height="4" fill="#ffffff" />
        {/* Legs */}
        <rect x="38" y="88" width="18" height="18" fill="#090b08" />
        <rect x="72" y="88" width="18" height="18" fill="#090b08" />
        <rect x="42" y="90" width="10" height="12" fill="#ffcf5c" />
        <rect x="76" y="90" width="10" height="12" fill="#ffcf5c" />
      </svg>
    );
  }

  // atelier-x: Obsidian / Amber visor critic — sharp/editorial
  return (
    <svg
      viewBox="0 0 128 128"
      shapeRendering="crispEdges"
      className={`pixel-art select-none ${className}`}
      aria-label="Atelier-X Compas companion"
    >
      {/* Editorial crown / radar fin */}
      <g className={animated ? "animate-antenna" : ""}>
        <rect x="58" y="10" width="12" height="22" fill="#090b08" />
        <rect x="60" y="12" width="8" height="18" fill="#ffcf5c" />
        <rect x="52" y="14" width="24" height="6" fill="#d65723" />
      </g>
      {/* Body */}
      <rect x="32" y="30" width="64" height="58" fill="#090b08" />
      <rect x="36" y="34" width="56" height="50" fill="#1d221b" />
      <rect x="36" y="34" width="56" height="4" fill="#3a4136" />
      {/* Amber cyber visor */}
      <rect x="40" y="44" width="48" height="16" fill="#090b08" />
      <rect x="44" y="46" width="40" height="12" fill="#ffcf5c" />
      <g transform={`translate(${ex * 1.4}, ${ey})`}>
        <rect x="50" y="48" width="10" height="8" fill="#090b08" />
        <rect x="68" y="48" width="10" height="8" fill="#090b08" />
        <rect x="52" y="50" width="4" height="4" fill="#ff6a3d" />
        <rect x="70" y="50" width="4" height="4" fill="#ff6a3d" />
      </g>
      {/* Minimal editorial grill */}
      <rect x="48" y="66" width="32" height="4" fill="#e6e7d9" />
      <rect x="54" y="74" width="20" height="4" fill="#ffcf5c" />
      {/* Legs */}
      <rect x="40" y="88" width="16" height="18" fill="#090b08" />
      <rect x="72" y="88" width="16" height="18" fill="#090b08" />
      <rect x="44" y="90" width="8" height="12" fill="#3a4136" />
      <rect x="76" y="90" width="8" height="12" fill="#3a4136" />
    </svg>
  );
}

const SPARKLES = [
  { sx: "-46px", sy: "-38px", color: "#ffcf5c" },
  { sx: "48px", sy: "-34px", color: "#c7ff5a" },
  { sx: "-52px", sy: "18px", color: "#d65723" },
  { sx: "50px", sy: "22px", color: "#4B5BAB" },
  { sx: "0px", sy: "-52px", color: "#e6e7d9" },
  { sx: "28px", sy: "44px", color: "#ff6a3d" },
];

export function CompasHeroStage() {
  const { selectedCompasId, setSelectedCompasId, compasReaction } = useStore();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [desktopInteractive, setDesktopInteractive] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [burstKey, setBurstKey] = useState(0);

  const meta = getCompasMeta(selectedCompasId);

  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setDesktopInteractive(mqDesktop.matches && !mqReduced.matches);
    sync();
    mqDesktop.addEventListener("change", sync);
    mqReduced.addEventListener("change", sync);
    return () => {
      mqDesktop.removeEventListener("change", sync);
      mqReduced.removeEventListener("change", sync);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!desktopInteractive || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5; // -0.5 to 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 14, ry: nx * 16 });
    setEyeOffset({ x: nx * 5, y: ny * 4 });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
    setEyeOffset({ x: 0, y: 0 });
  };

  const handleSwitch = (id: CompasCharacterId) => {
    if (id === selectedCompasId) {
      setBurstKey((k) => k + 1);
      return;
    }
    setSelectedCompasId(id);
    setBurstKey((k) => k + 1);
  };

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex flex-col justify-between overflow-hidden rounded-md border border-border bg-surface p-4"
      style={{
        boxShadow: `inset 0 0 40px ${meta.bgTint}`,
      }}
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-widest">
        <span className="font-bold" style={{ color: meta.accent }}>
          // COMPAS STAGE · {meta.tag}
        </span>
        <span className="rounded border border-border bg-card px-2 py-0.5 text-muted-fg">
          {meta.vibe}
        </span>
      </div>

      {/* Interactive 3D Stage */}
      <div
        className="relative my-3 flex min-h-[210px] items-center justify-center rounded border border-border/70 bg-bg/70 py-4"
        style={{
          perspective: "700px",
          backgroundImage:
            "radial-gradient(rgba(230,231,217,0.06) 1px, transparent 0)",
          backgroundSize: "14px 14px",
        }}
      >
        {/* Dynamic ambient glow */}
        <div
          className="pointer-events-none absolute h-36 w-36 rounded-full blur-2xl transition-colors duration-300"
          style={{ backgroundColor: meta.bgTint }}
        />

        {/* Sparkle burst on switch */}
        {desktopInteractive && burstKey > 0 && (
          <div key={burstKey} className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {SPARKLES.map((sp, i) => (
              <span
                key={i}
                className="animate-sparkle absolute h-2.5 w-2.5"
                style={
                  {
                    backgroundColor: sp.color,
                    "--sx": sp.sx,
                    "--sy": sp.sy,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Character with 3D cursor tilt + flip transition */}
        <div
          key={selectedCompasId}
          className={desktopInteractive ? "animate-compas-switch" : ""}
        >
          <div
            className="transition-transform duration-150 ease-out"
            style={{
              transform: desktopInteractive
                ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                : undefined,
            }}
          >
            <div className={desktopInteractive ? "animate-compas-float" : ""}>
              <CompasPixelSprite
                characterId={selectedCompasId}
                eyeOffset={eyeOffset}
                animated={desktopInteractive}
                className="h-40 w-40 drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)]"
              />
            </div>
          </div>
        </div>

        {/* Live reaction caption */}
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 rounded border border-border/80 bg-card/90 px-2.5 py-1.5 text-[11px]">
          <span className="truncate text-cream">
            <Sparkles className="mr-1.5 inline h-3 w-3 text-amber" />
            {compasReaction ? compasReaction.message : meta.tagline}
          </span>
          <span className="shrink-0 font-pixel text-[10px]" style={{ color: meta.accent }}>
            {meta.name}
          </span>
        </div>
      </div>

      {/* 4-Character Switcher Pills */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {COMPAS_SQUAD.map((char) => {
          const active = char.id === selectedCompasId;
          return (
            <button
              key={char.id}
              type="button"
              onClick={() => handleSwitch(char.id)}
              className={`rounded border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
                active
                  ? "border-cream bg-cream text-bg shadow-brutal"
                  : "border-border bg-card text-muted-fg hover:border-cream/50 hover:text-cream"
              }`}
            >
              <span
                className="mr-1.5 inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: char.accent }}
              />
              {char.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
