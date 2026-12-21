"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Sparkles } from "lucide-react";
import type { CompasCharacterId } from "@/lib/types";
import { useStore } from "@/lib/store";

/**
 * Compas Squad — 100% official Compas by HARTO NFT artwork.
 * Every image below is the on-chain tokenURI SVG (byte-identical to the
 * Ethereum contract 0xed346cef754407662144336fd2835d3600168d1f metadata).
 * The "-cutout" variants only remove the single full-canvas background
 * <rect> (fill #4B5BAB); zero character pixels are changed.
 */
export const COMPAS_CONTRACT = "0xed346cef754407662144336fd2835d3600168d1f";

export interface CompasTrait {
  label: string;
  value: string;
}

export interface CompasCharacterMeta {
  id: CompasCharacterId;
  tokenId: number;
  name: string;
  shortLabel: string;
  tag: string;
  vibe: string;
  accent: string;
  bgTint: string;
  glow: string;
  tagline: string;
  /** Official NFT artwork with its authentic periwinkle card background. */
  art: string;
  /** Same official artwork with only the background rect removed. */
  cutout: string;
  traits: CompasTrait[];
  opensea: string;
}

export const COMPAS_SQUAD: CompasCharacterMeta[] = [
  {
    id: "pollen-01",
    tokenId: 10000,
    name: "Compas #10000",
    shortLabel: "#10000",
    tag: "FORAGER",
    vibe: "Devoted",
    accent: "#8fd14f",
    bgTint: "rgba(101, 156, 50, 0.22)",
    glow: "rgba(143, 209, 79, 0.45)",
    tagline: "Stacks every bonus ticket on sight.",
    art: "/compas/compas-10000.svg",
    cutout: "/compas/compas-10000-cutout.svg",
    traits: [
      { label: "Body", value: "green" },
      { label: "Aura", value: "antenas" },
      { label: "Role", value: "Forager" },
      { label: "Mouth", value: "skull" },
    ],
    opensea: "https://opensea.io/assets/ethereum/0xed346cef754407662144336fd2835d3600168d1f/10000",
  },
  {
    id: "hive-07",
    tokenId: 9997,
    name: "Compas #9997",
    shortLabel: "#9997",
    tag: "TRICKSTER",
    vibe: "Tender",
    accent: "#d65723",
    bgTint: "rgba(214, 87, 35, 0.18)",
    glow: "rgba(214, 87, 35, 0.45)",
    tagline: "Watches Discord roles & Auto-Join sync.",
    art: "/compas/compas-9997.svg",
    cutout: "/compas/compas-9997-cutout.svg",
    traits: [
      { label: "Body", value: "mate mandril" },
      { label: "Wings", value: "green" },
      { label: "Role", value: "Trickster" },
      { label: "Accessory", value: "flower" },
    ],
    opensea: "https://opensea.io/assets/ethereum/0xed346cef754407662144336fd2835d3600168d1f/9997",
  },
  {
    id: "mint-88",
    tokenId: 9955,
    name: "Compas #9955",
    shortLabel: "#9955",
    tag: "RUNNER",
    vibe: "Nervous",
    accent: "#c1d5d8",
    bgTint: "rgba(193, 213, 216, 0.16)",
    glow: "rgba(193, 213, 216, 0.42)",
    tagline: "Manifests weighted RNG critical hits.",
    art: "/compas/compas-9955.svg",
    cutout: "/compas/compas-9955-cutout.svg",
    traits: [
      { label: "Body", value: "bunny" },
      { label: "Wings", value: "cream" },
      { label: "Role", value: "Runner" },
      { label: "Accessory", value: "3D glasses" },
    ],
    opensea: "https://opensea.io/assets/ethereum/0xed346cef754407662144336fd2835d3600168d1f/9955",
  },
  {
    id: "atelier-x",
    tokenId: 9878,
    name: "Compas #9878",
    shortLabel: "#9878",
    tag: "GUARDIAN",
    vibe: "Chaotic",
    accent: "#fd8600",
    bgTint: "rgba(253, 134, 0, 0.18)",
    glow: "rgba(253, 134, 0, 0.45)",
    tagline: "Audits hashes, wallets & Sybil flags.",
    art: "/compas/compas-9878.svg",
    cutout: "/compas/compas-9878-cutout.svg",
    traits: [
      { label: "Body", value: "tric trac" },
      { label: "Aura", value: "fire" },
      { label: "Role", value: "Guardian" },
      { label: "Soul", value: "Frog" },
    ],
    opensea: "https://opensea.io/assets/ethereum/0xed346cef754407662144336fd2835d3600168d1f/9878",
  },
];

export function getCompasMeta(id: CompasCharacterId): CompasCharacterMeta {
  return COMPAS_SQUAD.find((c) => c.id === id) ?? COMPAS_SQUAD[0];
}

/**
 * Renders the official Compas by HARTO artwork as a crisp pixel-art <img>.
 * cutout=true uses the background-removed version (floating companion / stage).
 */
export function CompasArtwork({
  characterId,
  cutout = true,
  className = "h-32 w-32",
  alt,
}: {
  characterId: CompasCharacterId;
  cutout?: boolean;
  className?: string;
  alt?: string;
}) {
  const meta = getCompasMeta(characterId);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cutout ? meta.cutout : meta.art}
      alt={alt ?? meta.name + " — official Compas by HARTO NFT artwork"}
      width={512}
      height={512}
      draggable={false}
      decoding="async"
      className={"pixel-art pointer-events-none select-none object-contain " + className}
      style={{ imageRendering: "pixelated" }}
    />
  );
}

const SPARKLES = [
  { sx: "-70px", sy: "-58px", color: "#ffcf5c" },
  { sx: "74px", sy: "-52px", color: "#c7ff5a" },
  { sx: "-80px", sy: "26px", color: "#d65723" },
  { sx: "78px", sy: "32px", color: "#8f9bff" },
  { sx: "0px", sy: "-84px", color: "#e6e7d9" },
  { sx: "40px", sy: "70px", color: "#ff6a3d" },
  { sx: "-38px", sy: "72px", color: "#4B5BAB" },
  { sx: "60px", sy: "-6px", color: "#e6e7d9" },
];

export function CompasHeroStage() {
  const { selectedCompasId, setSelectedCompasId, compasReaction } = useStore();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [desktopInteractive, setDesktopInteractive] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 0, py: 0 });
  const [burstKey, setBurstKey] = useState(0);
  const [bounceKey, setBounceKey] = useState(0);
  const [showCard, setShowCard] = useState(false);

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
    setTilt({ rx: -ny * 16, ry: nx * 20, px: nx * 18, py: ny * 12 });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, px: 0, py: 0 });
  };

  const handleSwitch = (id: CompasCharacterId) => {
    if (id !== selectedCompasId) setSelectedCompasId(id);
    setBurstKey((k) => k + 1);
  };

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex flex-col justify-between overflow-hidden rounded-md border border-border bg-surface p-4"
      style={{
        boxShadow: "inset 0 0 40px " + meta.bgTint,
      }}
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-widest">
        <span className="font-bold" style={{ color: meta.accent }}>
          {"// COMPAS STAGE · " + meta.name}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded border border-border bg-card px-2 py-0.5 text-muted-fg">
            {meta.tag}
          </span>
          <button
            type="button"
            onClick={() => setShowCard((v) => !v)}
            className={
              "rounded border px-2 py-0.5 transition-colors " +
              (showCard
                ? "border-cream bg-cream text-bg"
                : "border-border bg-card text-muted-fg hover:border-cream/50 hover:text-cream")
            }
            aria-pressed={showCard}
            title="Toggle the authentic NFT card background"
          >
            {showCard ? "NFT card" : "Cutout"}
          </button>
        </div>
      </div>

      {/* Interactive 3D Stage */}
      <div
        className="relative my-3 flex min-h-[300px] items-center justify-center overflow-hidden rounded border border-border/70 bg-bg/70 pb-16 pt-5"
        style={{
          perspective: "800px",
          backgroundImage: "radial-gradient(rgba(230,231,217,0.06) 1px, transparent 0)",
          backgroundSize: "14px 14px",
        }}
      >
        {/* Dynamic ambient glow (breathing) */}
        <div
          className={
            "pointer-events-none absolute h-52 w-52 rounded-full blur-3xl transition-colors duration-500 " +
            (desktopInteractive ? "animate-compas-glow" : "opacity-70")
          }
          style={{ backgroundColor: meta.glow }}
        />
        {/* Floor shadow */}
        <div
          className="pointer-events-none absolute bottom-[68px] h-3 w-40 rounded-[50%] bg-black/60 blur-md"
          aria-hidden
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

        {/* Character with 3D cursor tilt + magnetic parallax + flip transition */}
        <div
          key={selectedCompasId}
          className={desktopInteractive ? "animate-compas-switch" : ""}
          style={{ transformStyle: "preserve-3d" }}
        >
          <div
            className="transition-transform duration-200 ease-out"
            style={{
              transform: desktopInteractive
                ? "translate3d(" + tilt.px + "px, " + tilt.py + "px, 0) rotateX(" + tilt.rx + "deg) rotateY(" + tilt.ry + "deg)"
                : undefined,
              transformStyle: "preserve-3d",
            }}
          >
            <div className={desktopInteractive ? "animate-compas-float" : ""}>
              <button
                type="button"
                key={bounceKey}
                onClick={() => setBounceKey((k) => k + 1)}
                className={
                  "block cursor-pointer bg-transparent p-0 " +
                  (desktopInteractive && bounceKey > 0 ? "animate-compas-bounce" : "")
                }
                aria-label={meta.name + " — click to bounce"}
              >
                {showCard ? (
                  <span
                    className="block overflow-hidden rounded-sm border-2 shadow-brutal"
                    style={{ borderColor: meta.accent }}
                  >
                    <CompasArtwork
                      characterId={selectedCompasId}
                      cutout={false}
                      className="h-[210px] w-[210px] sm:h-[230px] sm:w-[230px]"
                    />
                  </span>
                ) : (
                  <CompasArtwork
                    characterId={selectedCompasId}
                    cutout
                    className="h-[230px] w-[230px] drop-shadow-[0_14px_22px_rgba(0,0,0,0.8)] sm:h-[250px] sm:w-[250px]"
                  />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Live reaction caption + official traits */}
        <div className="absolute bottom-2 left-2 right-2 rounded border border-border/80 bg-card/90 px-2.5 py-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-cream">
              <Sparkles className="mr-1.5 inline h-3 w-3 text-amber" />
              {compasReaction ? compasReaction.message : meta.tagline}
            </span>
            <a
              href={meta.opensea}
              target="_blank"
              rel="noopener noreferrer"
              className="flex shrink-0 items-center gap-1 font-pixel text-[10px] hover:underline"
              style={{ color: meta.accent }}
              title="View on OpenSea"
            >
              {meta.name}
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {meta.traits.map((t) => (
              <span
                key={t.label}
                className="rounded border border-border/70 bg-surface px-1.5 py-px text-[9px] uppercase tracking-wider text-muted-fg"
              >
                {t.label}: <span className="text-cream">{t.value}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Character Switcher — real official Compas thumbnails */}
      <div className="grid grid-cols-4 gap-1.5">
        {COMPAS_SQUAD.map((char) => {
          const active = char.id === selectedCompasId;
          return (
            <button
              key={char.id}
              type="button"
              onClick={() => handleSwitch(char.id)}
              className={
                "group flex flex-col items-center gap-1 rounded border px-1 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all " +
                (active
                  ? "border-cream bg-card text-cream shadow-brutal"
                  : "border-border bg-card/60 text-muted-fg hover:border-cream/50 hover:text-cream")
              }
              style={active ? { boxShadow: "3px 3px 0 0 " + char.accent } : undefined}
              aria-pressed={active}
              aria-label={"Show " + char.name}
            >
              <span
                className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-sm border sm:h-14 sm:w-14"
                style={{ borderColor: active ? char.accent : "#3a4136" }}
              >
                <CompasArtwork characterId={char.id} cutout={false} className="h-full w-full" alt={char.name} />
              </span>
              {char.shortLabel}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[9px] uppercase tracking-widest text-muted-fg">
        Official on-chain art · Compas by HARTO
      </p>
    </div>
  );
}
