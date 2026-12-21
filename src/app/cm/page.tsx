"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useStore } from "@/lib/store";
import { CmOperationsView } from "@/components/cm/CmOperationsView";

export default function CmPage() {
  const { currentUser } = useStore();
  const allowed =
    currentUser?.accessRole === "CM" || currentUser?.accessRole === "ADMIN";

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl panel rounded-md border-alert/50 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded border border-alert/60 bg-alert/15 text-alert">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="mt-4 section-eyebrow text-alert">403 // ACCESS RESTRICTED</div>
        <h1 className="mt-1 font-pixel text-2xl uppercase text-cream">
          Authorized Team Only
        </h1>
        <p className="mt-3 text-xs leading-relaxed text-muted-fg">
          This section is restricted to authorized EXQUISITE Admin &amp; CM team members. Regular
          community members cannot view private CM operations or entrant wallet records.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/" className="brutal-btn brutal-btn-cream text-xs">
            Return to Overview
          </Link>
          <Link href="/giveaways" className="brutal-btn brutal-btn-ghost text-xs">
            Browse Giveaways
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div data-compas-section="CM">
      <CmOperationsView />
    </div>
  );
}
