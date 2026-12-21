"use client";

import React from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { useStore } from "@/lib/store";

export function Footer() {
  const { currentUser, resetDemoData } = useStore();
  const isAdmin = currentUser?.accessRole === "ADMIN";
  const isCmOrAdmin = currentUser?.accessRole === "CM" || isAdmin;

  return (
    <footer className="mt-16 border-t border-border bg-surface/80">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-xs text-muted-fg sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <div className="font-pixel text-xs uppercase text-cream">
            EXQUISITE · HARTO ATELIER
          </div>
          <p className="mt-1 text-[11px]">
            Separate Giveaway Platform inspired by{" "}
            <a
              href="https://exquisites.es/"
              target="_blank"
              rel="noreferrer"
              className="text-cream underline decoration-border hover:text-terracotta"
            >
              exquisites.es
            </a>{" "}
            &amp;{" "}
            <a
              href="https://opensea.io/collection/compas-by-harto"
              target="_blank"
              rel="noreferrer"
              className="text-cream underline decoration-border hover:text-terracotta"
            >
              Compas by HARTO
            </a>
            . Never asks for private keys or seed phrases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/giveaways" className="hover:text-cream">
            Giveaways
          </Link>
          <Link href="/winners" className="hover:text-cream">
            Winners
          </Link>
          {isCmOrAdmin && (
            <Link href="/cm" className="text-amber hover:text-cream">
              CM Panel
            </Link>
          )}
          {isAdmin && (
            <Link href="/admin" className="text-terracotta hover:text-cream">
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              resetDemoData();
            }}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1 text-[11px] text-cream hover:border-terracotta"
            title="Reset local demo state to initial seed data"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Demo
          </button>
        </div>
      </div>
    </footer>
  );
}
