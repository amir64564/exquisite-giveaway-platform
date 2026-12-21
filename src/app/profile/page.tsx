"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ShieldAlert, ShieldCheck, Ticket, Wallet, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { isMemberAutoJoinEligible } from "@/lib/tickets";

export default function ProfilePage() {
  const {
    currentUser,
    roles,
    entries,
    giveaways,
    loginDemoMember,
    loginDemoAdmin,
    saveWalletAddress,
    toggleAutoJoin,
  } = useStore();

  const [walletInput, setWalletInput] = useState("");
  const [walletMsg, setWalletMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [autoMsg, setAutoMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setWalletInput(currentUser?.walletAddress ?? "");
    setWalletMsg(null);
    setAutoMsg(null);
  }, [currentUser?.id, currentUser?.walletAddress]);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl panel rounded-md p-8 text-center">
        <div className="section-eyebrow">§ PROFILE // DISCORD OAUTH2</div>
        <h1 className="mt-2 font-pixel text-2xl uppercase text-cream">Connect Your Discord</h1>
        <p className="mt-3 text-xs leading-relaxed text-muted-fg">
          Sign in with Discord OAuth2 to sync your EXQUISITE roles and save your public wallet
          address once. In Demo Mode, pick an account below to test immediately.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <a href="/api/auth/discord" className="brutal-btn bg-periwinkle text-cream border-periwinkle">
            Discord OAuth2
          </a>
          <button type="button" onClick={loginDemoMember} className="brutal-btn brutal-btn-cream">
            Demo Member
          </button>
          <button type="button" onClick={loginDemoAdmin} className="brutal-btn brutal-btn-primary">
            Demo Admin
          </button>
        </div>
      </div>
    );
  }

  const userRoles = roles.filter((r) => currentUser.roleIds.includes(r.id));
  const autoJoinRoles = isMemberAutoJoinEligible(currentUser, roles);
  const stackedBonus = userRoles.reduce((sum, r) => sum + r.ticketBonus, 0);
  const userEntries = entries.filter((e) => e.memberId === currentUser.id);

  const handleWalletSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveWalletAddress(currentUser.id, walletInput);
    if (res.ok) {
      setWalletMsg({
        ok: true,
        text: "Public wallet saved! It will automatically apply to all current and future giveaways.",
      });
    } else {
      setWalletMsg({ ok: false, text: res.error || "Invalid wallet address." });
    }
  };

  const handleAutoToggle = () => {
    const next = !currentUser.autoJoinEnabled;
    const res = toggleAutoJoin(currentUser.id, next);
    if (res.ok) {
      setAutoMsg({
        ok: true,
        text: next
          ? `Auto-Join enabled! ${
              res.autoEnteredCount > 0
                ? `Automatically entered ${res.autoEnteredCount} live giveaway(s).`
                : "You will be auto-entered into matching live drops."
            }`
          : "Auto-Join disabled. You can re-enable anytime.",
      });
    } else {
      setAutoMsg({ ok: false, text: res.error || "Could not update Auto-Join." });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="section-eyebrow">§ PROFILE // ONE-TIME SETUP</div>
        <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">Member Profile</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Discord + Wallet */}
        <div className="space-y-6 lg:col-span-7">
          <div className="panel rounded-md p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded border border-border font-pixel text-base text-bg"
                  style={{ backgroundColor: currentUser.avatarColor }}
                >
                  {currentUser.avatarInitials}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-cream">@{currentUser.discordUsername}</h2>
                    {currentUser.isAdmin && (
                      <span className="rounded bg-terracotta px-1.5 py-0.5 text-[10px] font-bold text-bg">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-fg">
                    Discord ID: {currentUser.discordId} · Connected via OAuth2
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded border border-lime/50 bg-lime/10 px-2.5 py-1 text-[10px] font-bold uppercase text-lime">
                <CheckCircle2 className="h-3.5 w-3.5" /> Synced
              </span>
            </div>

            <div className="mt-5 border-t border-border pt-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-cream">
                <Wallet className="h-4 w-4 text-terracotta" />
                One-Time Public Wallet Address (No WalletConnect)
              </div>
              <p className="mt-1 text-xs text-muted-fg">
                Copy and paste your public Ethereum (0x...) address once. It stays saved on your
                profile for every giveaway.
              </p>

              <form onSubmit={handleWalletSave} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={walletInput}
                  onChange={(e) => setWalletInput(e.target.value)}
                  placeholder="0x70d76a49b4fda77343b3e7480c93ece87c7bc511"
                  className="flex-1 rounded border border-border bg-surface px-3 py-2.5 text-xs text-cream placeholder:text-muted-fg focus:border-terracotta focus:outline-none"
                />
                <button type="submit" className="brutal-btn brutal-btn-primary">
                  Save Wallet
                </button>
              </form>

              {walletMsg && (
                <div
                  className={`mt-3 rounded border px-3 py-2 text-xs ${
                    walletMsg.ok
                      ? "border-lime/50 bg-lime/10 text-lime"
                      : "border-alert/50 bg-alert/10 text-alert"
                  }`}
                >
                  {walletMsg.text}
                </div>
              )}

              <div className="mt-4 flex items-start gap-2 rounded border border-border bg-surface p-3 text-[11px] text-muted-fg">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
                <span>
                  <strong className="text-cream">Security Guarantee:</strong> Never enter private
                  keys or seed phrases. Only public 42-character <code>0x</code> addresses are
                  accepted.
                </span>
              </div>
            </div>
          </div>

          {/* Auto-Join Card */}
          <div className="panel rounded-md p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-cream">
                  <Zap className="h-4 w-4 text-lime" />
                  One-Time Auto-Join Consent
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-fg">
                  When enabled, your account automatically enters eligible EXQUISITE giveaways as
                  soon as they go live. Disable anytime with one click.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAutoToggle}
                className={`brutal-btn shrink-0 ${
                  currentUser.autoJoinEnabled ? "brutal-btn-cream" : "brutal-btn-primary"
                }`}
              >
                {currentUser.autoJoinEnabled ? "Disable Auto-Join" : "Enable Auto-Join"}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-muted-fg">
              <span>
                Status:{" "}
                <strong className={currentUser.autoJoinEnabled ? "text-lime" : "text-alert"}>
                  {currentUser.autoJoinEnabled ? "ACTIVE" : "DISABLED"}
                </strong>
              </span>
              {currentUser.autoJoinConsentedAt && (
                <span>
                  · Consent recorded: {new Date(currentUser.autoJoinConsentedAt).toLocaleString()}
                </span>
              )}
              <span>
                · Qualifying roles:{" "}
                {autoJoinRoles.length > 0
                  ? autoJoinRoles.map((r) => r.name).join(", ")
                  : "None"}
              </span>
            </div>

            {autoMsg && (
              <div
                className={`mt-3 rounded border px-3 py-2 text-xs ${
                  autoMsg.ok
                    ? "border-lime/50 bg-lime/10 text-lime"
                    : "border-alert/50 bg-alert/10 text-alert"
                }`}
              >
                {autoMsg.text}
              </div>
            )}
          </div>
        </div>

        {/* Right: Synced Discord Roles & My Entries */}
        <div className="space-y-6 lg:col-span-5">
          <div className="panel rounded-md p-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase text-cream">
                <ShieldCheck className="h-4 w-4 text-periwinkle" /> Synced Discord Roles
              </span>
              <span className="inline-flex items-center gap-1 font-pixel text-sm text-lime">
                <Ticket className="h-3.5 w-3.5" /> +{stackedBonus} BONUS
              </span>
            </div>

            <div className="mt-4 space-y-2">
              {userRoles.map((role) => (
                <div
                  key={role.id}
                  className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: role.color }}
                    />
                    <span className="font-medium text-cream">{role.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {role.autoJoinEligible && (
                      <span className="rounded bg-lime/15 px-1.5 py-0.5 text-[9px] uppercase text-lime">
                        Auto-Join
                      </span>
                    )}
                    <span className="font-bold text-terracotta">+{role.ticketBonus} tix</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel rounded-md p-6">
            <div className="text-xs font-semibold uppercase text-cream">
              Your Entered Giveaways ({userEntries.length})
            </div>
            <div className="mt-3 space-y-2">
              {userEntries.length === 0 ? (
                <p className="text-xs text-muted-fg">No entries yet.</p>
              ) : (
                userEntries.map((ent) => {
                  const g = giveaways.find((x) => x.id === ent.giveawayId);
                  return (
                    <div
                      key={ent.id}
                      className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-medium text-cream">{g?.title ?? ent.giveawayId}</div>
                        <div className="text-[10px] text-muted-fg">
                          {ent.source === "AUTO_JOIN" ? "Auto-Joined" : "Manual Entry"} ·{" "}
                          {new Date(ent.enteredAt).toLocaleDateString()}
                        </div>
                      </div>
                      <span className="font-pixel text-xs text-lime">{ent.snapshotTickets} TIX</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
