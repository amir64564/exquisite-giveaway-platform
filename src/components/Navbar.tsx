"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { shortAddress } from "@/lib/wallet";

const PUBLIC_NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/giveaways", label: "Giveaways" },
  { href: "/auto-join", label: "Auto-Join" },
  { href: "/winners", label: "Winners" },
  { href: "/profile", label: "Profile" },
];

export function Navbar() {
  const pathname = usePathname();
  const { currentUser, loginDemoAdmin, loginDemoCm, loginDemoMember, logout } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const isAdmin = currentUser?.accessRole === "ADMIN";
  const isCmOrAdmin = currentUser?.accessRole === "CM" || isAdmin;

  const roleBadgeStyle =
    currentUser?.accessRole === "ADMIN"
      ? "border-terracotta bg-terracotta/20 text-terracotta"
      : currentUser?.accessRole === "CM"
      ? "border-amber bg-amber/20 text-amber"
      : "border-periwinkle bg-periwinkle/20 text-cream";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-bg/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center border border-terracotta bg-terracotta/15 font-pixel text-sm text-terracotta">
                EX
              </span>
              <div className="leading-none">
                <div className="font-pixel text-sm tracking-tight text-cream">EXQUISITE</div>
                <div className="text-[10px] uppercase tracking-widest text-muted-fg">
                  // GIVEAWAY PLATFORM
                </div>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex">
              {PUBLIC_NAV_LINKS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded px-2.5 py-1.5 text-xs uppercase tracking-wider transition-colors ${
                      active
                        ? "bg-muted text-cream border border-border"
                        : "text-muted-fg hover:text-cream"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              {/* STRICT 3-TIER RBAC: Only CM & ADMIN see CM PANEL; ONLY ADMIN sees ADMIN */}
              {isCmOrAdmin && (
                <Link
                  href="/cm"
                  className={`ml-1 inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    pathname.startsWith("/cm")
                      ? "border-amber bg-amber text-bg"
                      : "border-amber/60 bg-amber/10 text-amber hover:bg-amber/20"
                  }`}
                >
                  <Briefcase className="h-3.5 w-3.5" />
                  CM PANEL
                </Link>
              )}

              {isCmOrAdmin && (
                <Link
                  href="/create"
                  className={`ml-1 rounded border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider ${
                    pathname.startsWith("/create")
                      ? "border-terracotta bg-muted text-cream"
                      : "border-border text-muted-fg hover:text-cream"
                  }`}
                >
                  Create
                </Link>
              )}

              {isAdmin && (
                <Link
                  href="/admin"
                  className={`ml-1 inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    pathname.startsWith("/admin")
                      ? "border-terracotta bg-terracotta text-bg"
                      : "border-terracotta/60 bg-terracotta/10 text-terracotta hover:bg-terracotta/20"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  ADMIN
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Crisp 3-Way Demo Account Switcher */}
            <div
              className="hidden items-center rounded border border-border bg-surface p-0.5 text-[10px] font-bold uppercase xl:flex"
              title="Demo 3-Tier Access Switcher"
            >
              <button
                type="button"
                onClick={loginDemoAdmin}
                className={`rounded px-2 py-1 transition-colors ${
                  currentUser?.id === "mem-demo-admin"
                    ? "bg-terracotta text-bg"
                    : "text-muted-fg hover:text-cream"
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={loginDemoCm}
                className={`rounded px-2 py-1 transition-colors ${
                  currentUser?.id === "mem-demo-cm"
                    ? "bg-amber text-bg"
                    : "text-muted-fg hover:text-cream"
                }`}
              >
                CM
              </button>
              <button
                type="button"
                onClick={loginDemoMember}
                className={`rounded px-2 py-1 transition-colors ${
                  currentUser?.id === "mem-demo-member"
                    ? "bg-periwinkle text-cream"
                    : "text-muted-fg hover:text-cream"
                }`}
              >
                Member
              </button>
            </div>

            {currentUser ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="flex items-center gap-2 rounded border border-border bg-card px-2.5 py-1.5 text-left text-xs hover:border-cream/50"
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold text-bg"
                  style={{ backgroundColor: currentUser.avatarColor }}
                >
                  {currentUser.avatarInitials}
                </span>
                <div className="hidden leading-tight sm:block">
                  <div className="flex items-center gap-1.5 font-semibold text-cream">
                    @{currentUser.discordUsername}
                    <span className={`rounded border px-1 py-0.2 text-[9px] font-bold ${roleBadgeStyle}`}>
                      {currentUser.accessRole}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-fg">
                    {shortAddress(currentUser.walletAddress)}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-muted-fg" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="brutal-btn brutal-btn-primary px-3 py-1.5 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Connect Discord
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              className="inline-flex rounded border border-border bg-card p-2 text-cream lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenu && (
          <div className="border-t border-border bg-surface px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1.5">
              {PUBLIC_NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenu(false)}
                  className="rounded border border-border/60 bg-card px-3 py-2 text-xs uppercase text-cream"
                >
                  {item.label}
                </Link>
              ))}
              {isCmOrAdmin && (
                <Link
                  href="/cm"
                  onClick={() => setMobileMenu(false)}
                  className="rounded border border-amber/60 bg-amber/15 px-3 py-2 text-xs font-bold uppercase text-amber"
                >
                  CM PANEL
                </Link>
              )}
              {isCmOrAdmin && (
                <Link
                  href="/create"
                  onClick={() => setMobileMenu(false)}
                  className="rounded border border-border/60 bg-card px-3 py-2 text-xs uppercase text-cream"
                >
                  Create Giveaway
                </Link>
              )}
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenu(false)}
                  className="rounded border border-terracotta/60 bg-terracotta/15 px-3 py-2 text-xs font-bold uppercase text-terracotta"
                >
                  ADMIN CONTROL ROOM
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Discord OAuth2 / 3-Tier Demo Account Switcher Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="panel w-full max-w-md rounded-md p-6 shadow-brutal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="section-eyebrow">// DISCORD OAUTH2 · 3-TIER DEMO</div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-fg hover:text-cream"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-1 font-pixel text-lg uppercase text-cream">
              Switch Demo Access Tier
            </h2>
            <p className="mt-1 text-xs text-muted-fg">
              Test strict Member vs CM vs Admin visibility in 1 click, or connect real Discord
              OAuth2 when configured.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  loginDemoAdmin();
                  setModalOpen(false);
                }}
                className="flex w-full items-center justify-between rounded border border-terracotta/60 bg-terracotta/10 p-3 text-left hover:bg-terracotta/20"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-cream">
                    <ShieldCheck className="h-4 w-4 text-terracotta" />
                    Admin (@web3_amir)
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-fg">
                    Full Admin Controls + CM Operations + Team Access Manager
                  </div>
                </div>
                <span className="rounded bg-terracotta px-2 py-0.5 text-[10px] font-bold text-bg">
                  ADMIN
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  loginDemoCm();
                  setModalOpen(false);
                }}
                className="flex w-full items-center justify-between rounded border border-amber/60 bg-amber/10 p-3 text-left hover:bg-amber/20"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-cream">
                    <Briefcase className="h-4 w-4 text-amber" />
                    CM (@collab_lead)
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-fg">
                    CM Operations ONLY (Giveaways, entrants, winners &amp; CSV — no Admin settings)
                  </div>
                </div>
                <span className="rounded bg-amber px-2 py-0.5 text-[10px] font-bold text-bg">
                  CM
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  loginDemoMember();
                  setModalOpen(false);
                }}
                className="flex w-full items-center justify-between rounded border border-periwinkle/60 bg-periwinkle/15 p-3 text-left hover:bg-periwinkle/25"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-cream">
                    <User className="h-4 w-4 text-periwinkle" />
                    Member (@compas_holder)
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-fg">
                    Public collector view ONLY (No Admin/CM links or private screens)
                  </div>
                </div>
                <span className="rounded bg-periwinkle px-2 py-0.5 text-[10px] font-bold text-cream">
                  MEMBER
                </span>
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
              <a
                href="/api/auth/discord"
                className="text-[11px] text-muted-fg underline hover:text-cream"
              >
                Real Discord OAuth2 Endpoint →
              </a>
              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setModalOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-alert hover:underline"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
