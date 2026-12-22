"use client";

import React from "react";
import { Minus, Plus } from "lucide-react";

export const inputClass =
  "w-full min-w-0 rounded border border-border bg-surface px-3 py-2 text-xs text-cream placeholder:text-muted-fg/70 focus:border-terracotta focus:outline-none";

export const chipClass = (active: boolean) =>
  `inline-flex min-h-8 items-center justify-center gap-1.5 rounded border px-3 py-1 text-xs transition-colors ${
    active ? "border-terracotta bg-terracotta/15 text-cream" : "border-border bg-surface text-muted-fg hover:text-cream"
  }`;

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <div className="text-xs font-semibold text-cream">{label}</div>
      {hint && <p className="text-[11px] leading-relaxed text-muted-fg">{hint}</p>}
      {children}
    </div>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start justify-between gap-4 py-3 text-left"
    >
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-cream">{label}</span>
        {hint && <span className="mt-1 block text-[11px] leading-relaxed text-muted-fg">{hint}</span>}
      </span>
      <span
        aria-hidden
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors ${
          checked ? "border-terracotta bg-terracotta" : "border-border bg-muted"
        }`}
      >
        <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-cream ${checked ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export function Counter({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const button = "flex h-9 w-9 shrink-0 items-center justify-center rounded border border-border bg-surface text-cream hover:border-cream";
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label={`Decrease ${label}`} className={button} onClick={() => onChange(Math.max(0, value - 1))}>
        <Minus className="h-4 w-4" />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value || ""}
        placeholder="0"
        onChange={(e) => onChange(Math.min(10000, Number(e.target.value.replace(/\D/g, ""))))}
        className={`${inputClass} h-9 !w-16 text-center tabular-nums`}
      />
      <button type="button" aria-label={`Increase ${label}`} className={button} onClick={() => onChange(value + 1)}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
