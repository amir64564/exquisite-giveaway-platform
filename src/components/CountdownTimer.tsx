"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface CountdownTimerProps {
  targetIso: string;
  labelPrefix?: string;
  endedLabel?: string;
}

function formatDiff(ms: number): string {
  if (ms <= 0) return "00d 00h 00m 00s";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(days)}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export function CountdownTimer({
  targetIso,
  labelPrefix = "Ends in",
  endedLabel = "Ended",
}: CountdownTimerProps) {
  const [mounted, setMounted] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  useEffect(() => {
    setMounted(true);
    const targetMs = new Date(targetIso).getTime();
    const tick = () => setRemainingMs(Math.max(0, targetMs - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (!mounted) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-fg">
        <Clock className="h-3 w-3" />
        {labelPrefix} --d --h --m --s
      </span>
    );
  }

  const ended = remainingMs <= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 font-mono text-[11px] ${
        ended ? "text-muted-fg" : "text-amber"
      }`}
    >
      <Clock className="h-3 w-3" />
      {ended ? endedLabel : `${labelPrefix} ${formatDiff(remainingMs)}`}
    </span>
  );
}
