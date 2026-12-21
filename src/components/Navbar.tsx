"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, Sparkles, User, LogOut, Menu, X, ChevronDown } from "lucide-react";
import { useStore } from "@/lib/store";
import { shortAddress } from "@/lib/wallet";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/giveaways", label: "Giveaways" },
  { href: "/auto-join", label: "Auto-Join" },
  { href: "/winners", label: "Winners" },
  { href: "/profile", label: "Profile" },
  { href: "/admin", label: "Admin" },
];

export function Navbar() {
  const pathname = usePathname();
  const { currentUser, loginDemoMember, loginDemoAdmin, logout } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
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

            <nav className="hidden items-center gap-1 md:flex">
              {NAV_LINKS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded px-3 py-1.5 text-xs uppercase tracking-wider transition-colors ${
                      active
                        ? "border border-terracotta/70 bg-terracotta/15 text-cream"
                        : "text-muted-fg hover:bg-muted/70 hover:text-cream"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded border border-border bg-card px-2 py-1 text-[10px] uppercase tracking-wider text-lime lg:inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" />
              DEMO MODE
            </span>

            {currentUser ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="brutal-btn brutal-btn-ghost py-1.5 px-3 text-xs"
              >
                <span
                  className="inline-flex h-5 w-5 items-center justify-center rounded-sm text-[10px] font-bold text-bg"
                  style={{ backgroundColor: currentUser.avatarColor }}
                >
                  {currentUser.avatarInitials}
                </span>
                <span className="hidden sm:inline">@{currentUser.discordUsername}</span>
                {currentUser.isAdmin && (
                  <span className="rounded bg-terracotta px-1.5 py-0.5 text-[9px] font-bold text-bg">
                    ADMIN
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-muted-fg" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="brutal-btn brutal-btn-primary py-1.5 px-3 text-xs"
              >
                Connect Discord
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              className="inline-flex items-center justify-center rounded border border-border bg-card p-2 text-cream md:hidden"
              aria-label="Toggle Menu"
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t border-border bg-surface px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenu(false)}
                    className={`rounded px-3 py-2 text-xs uppercase tracking-wider ${
                      active ? "bg-terracotta/20 text-cream" : "text-muted-fg hover:text-cream"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Discord Connect & Demo Account Switcher Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="panel w-full max-w-md rounded-md p-6 shadow-brutal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="section-eyebrow">// DISCORD OAUTH2 & DEMO</div>
                <h2 className="mt-1 font-pixel text-base uppercase text-cream">
                  Connect Account
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-xs text-muted-fg hover:text-cream"
              >
                [ESC]
              </button>
            </div>

            {currentUser && (
              <div className="mb-4 rounded border border-border bg-surface p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-cream">@{currentUser.discordUsername}</span>
                  <span className="text-[10px] uppercase text-muted-fg">
                    {currentUser.isAdmin ? "Admin Session" : "Member Session"}
                  </span>
                </div>
                <div className="mt-1 text-muted-fg">
                  Wallet: <span className="text-cream">{shortAddress(currentUser.walletAddress)}</span>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <a
                href="/api/auth/discord"
                className="brutal-btn w-full bg-periwinkle text-cream border-periwinkle hover:bg-periwinkle/90"
              >
                <Sparkles className="h-4 w-4" />
                Sign in with Discord OAuth2
              </a>

              <div className="py-1 text-center text-[10px] uppercase tracking-widest text-muted-fg">
                — or test instantly in Demo Mode —
              </div>

              <button
                type="button"
                onClick={() => {
                  loginDemoMember();
                  setModalOpen(false);
                }}
                className="brutal-btn brutal-btn-cream w-full"
              >
                <User className="h-4 w-4" />
                Demo Member (@web3_amir)
              </button>

              <button
                type="button"
                onClick={() => {
                  loginDemoAdmin();
                  setModalOpen(false);
                }}
                className="brutal-btn brutal-btn-primary w-full"
              >
                <ShieldCheck className="h-4 w-4" />
                Demo Admin (@harto_collab)
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setModalOpen(false);
                  }}
                  className="brutal-btn brutal-btn-ghost w-full text-alert"
                >
                  <LogOut className="h-4 w-4" />
                  Disconnect Session
                </button>
              )}
            </div>

            <p className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-fg">
              No WalletConnect required. You save your public 0x address once in Profile. We never
              request or store private keys or seed phrases.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
