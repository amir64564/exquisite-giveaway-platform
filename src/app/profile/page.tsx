"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  XCircle,
  Zap,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { isMemberAutoJoinEligible } from "@/lib/tickets";

export default function ProfilePage() {
  const {
    currentUser,
    roles,
    saveWalletAddress,
    toggleAutoJoin,
    verifyMemberRoles,
    loginDemoMember,
  } = useStore();
  const [walletInput, setWalletInput] = useState("");
  const [walletFeedback, setWalletFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [autoFeedback, setAutoFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    setWalletInput(currentUser?.walletAddress ?? "");
  }, [currentUser?.id, currentUser?.walletAddress]);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl panel rounded-md p-8 text-center">
        <div className="section-eyebrow">§ PROFILE // DISCORD OAUTH2</div>
        <h1 className="mt-2 font-pixel text-2xl uppercase text-cream">Connect Your Discord</h1>
        <p className="mt-3 text-xs leading-relaxed text-muted-fg">
          Sign in once with Discord to sync your EXQUISITE roles and save your public EVM wallet
          address. No WalletConnect popups required.
        </p>
        <button
          type="button"
          onClick={loginDemoMember}
          className="brutal-btn brutal-btn-primary mt-6"
        >
          Connect Demo Member (@compas_holder)
        </button>
      </div>
    );
  }

  const userRoles = roles.filter((r) => currentUser.roleIds.includes(r.id));
  const autoJoinRoles = isMemberAutoJoinEligible(currentUser, roles);

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveWalletAddress(currentUser.id, walletInput);
    setWalletFeedback(
      res.ok
        ? { ok: true, msg: "Public wallet address saved! Used across all giveaways automatically." }
        : { ok: false, msg: res.error || "Invalid address." }
    );
  };

  const handleVerify = async () => {
    setVerifying(true);
    const res = await verifyMemberRoles(currentUser.id);
    setVerifying(false);
    setAutoFeedback(
      res.ok
        ? { ok: true, msg: "Live Discord membership & roles verified successfully." }
        : { ok: false, msg: res.error || "Verification failed." }
    );
  };

  const handleAutoJoinToggle = () => {
    const res = toggleAutoJoin(currentUser.id, !currentUser.autoJoinEnabled);
    setAutoFeedback(
      res.ok
        ? {
            ok: true,
            msg: !currentUser.autoJoinEnabled
              ? `Auto-Join enabled! Entered ${res.autoEnteredCount} matching live giveaway(s).`
              : "Auto-Join disabled.",
          }
        : { ok: false, msg: res.error || "Could not update Auto-Join." }
    );
  };

  return (
    <div data-compas-section="PROFILE" className="mx-auto max-w-4xl space-y-8">
      <div>
        <div className="section-eyebrow">§ 05 // ONE-TIME PROFILE SETUP</div>
        <h1 className="mt-1 font-pixel text-3xl uppercase text-cream">Collector Profile</h1>
        <p className="mt-2 text-xs text-muted-fg">
          Save your Discord account and public Ethereum wallet once. Private keys and seed phrases
          are never requested and strictly rejected.
        </p>
      </div>

      {/* Discord Identity + Live Verification */}
      <section className="panel rounded-md p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-12 w-12 items-center justify-center rounded border border-border font-pixel text-base text-bg"
              style={{ backgroundColor: currentUser.avatarColor }}
            >
              {currentUser.avatarInitials}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-pixel text-lg text-cream">@{currentUser.discordUsername}</span>
                <span className="rounded border border-border bg-surface px-2 py-0.5 text-[10px] font-bold uppercase text-amber">
                  {currentUser.accessRole}
                </span>
              </div>
              <div className="text-[11px] text-muted-fg">
                Discord ID: {currentUser.discordId} · Last verified{" "}
                {new Date(currentUser.lastRolesVerifiedAt).toLocaleString()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleVerify}
            disabled={verifying}
            className="brutal-btn brutal-btn-cream text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`} />
            {verifying ? "Verifying Live..." : "Re-verify Discord Roles"}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-semibold ${
              currentUser.inServer
                ? "border-lime/50 bg-lime/15 text-lime"
                : "border-alert/60 bg-alert/15 text-alert"
            }`}
          >
            {currentUser.inServer ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5" /> Verified in EXQUISITE Discord
              </>
            ) : (
              <>
                <XCircle className="h-3.5 w-3.5" /> Not in EXQUISITE Discord
              </>
            )}
          </span>

          {currentUser.isBlacklisted && (
            <span className="inline-flex items-center gap-1.5 rounded border border-alert bg-alert/20 px-2.5 py-1 font-bold text-alert">
              <ShieldAlert className="h-3.5 w-3.5" /> Account Blacklisted
            </span>
          )}
        </div>

        <div className="mt-4">
          <div className="text-[10px] uppercase tracking-widest text-muted-fg">
            // SYNCED DISCORD ROLES ({userRoles.length})
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {userRoles.length === 0 ? (
              <span className="text-xs text-alert">No active roles synced.</span>
            ) : (
              userRoles.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs text-cream"
                  style={{ borderColor: r.color, backgroundColor: `${r.color}20` }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
                  {r.name}
                  <span className="font-mono text-[10px] text-lime">+{r.ticketBonus}</span>
                </span>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Public Wallet Save */}
      <section className="panel rounded-md p-6">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-terracotta" />
          <h2 className="font-pixel text-lg uppercase text-cream">Manual Public Wallet Address</h2>
        </div>
        <p className="mt-1 text-xs text-muted-fg">
          Copy and paste your public Ethereum address (<code className="text-cream">0x...</code>).
          Duplicate-wallet Sybil protection is active.
        </p>

        <form onSubmit={handleSaveWallet} className="mt-4 space-y-3">
          <input
            type="text"
            value={walletInput}
            onChange={(e) => setWalletInput(e.target.value)}
            placeholder="0x..."
            className="w-full rounded border border-border bg-surface px-3.5 py-2.5 font-mono text-xs text-cream focus:border-terracotta focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-fg">
              <Shield className="h-3.5 w-3.5 text-lime" />
              Seed phrases &amp; 64-hex private keys are automatically blocked.
            </span>
            <button type="submit" className="brutal-btn brutal-btn-primary text-xs">
              <CheckCircle2 className="h-3.5 w-3.5" /> Save Public Wallet
            </button>
          </div>
        </form>

        {walletFeedback && (
          <div
            className={`mt-3 rounded border px-3 py-2 text-xs ${
              walletFeedback.ok
                ? "border-lime/50 bg-lime/10 text-lime"
                : "border-alert/60 bg-alert/10 text-alert"
            }`}
          >
            {walletFeedback.msg}
          </div>
        )}
      </section>

      {/* Auto-Join Quick Consent */}
      <section className="panel rounded-md p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-periwinkle" />
              <h2 className="font-pixel text-lg uppercase text-cream">One-Time Auto-Join Consent</h2>
            </div>
            <p className="mt-1 text-xs text-muted-fg">
              Qualifying Auto-Join roles:{" "}
              {autoJoinRoles.length > 0
                ? autoJoinRoles.map((r) => r.name).join(", ")
                : "None currently held"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoJoinToggle}
            className={`brutal-btn text-xs ${
              currentUser.autoJoinEnabled ? "brutal-btn-ghost border-alert/60 text-alert" : "brutal-btn-primary"
            }`}
          >
            {currentUser.autoJoinEnabled ? "Disable Auto-Join" : "Enable Auto-Join"}
          </button>
        </div>

        {autoFeedback && (
          <div
            className={`mt-3 rounded border px-3 py-2 text-xs ${
              autoFeedback.ok
                ? "border-lime/50 bg-lime/10 text-lime"
                : "border-alert/60 bg-alert/10 text-alert"
            }`}
          >
            {autoFeedback.msg}
          </div>
        )}
      </section>
    </div>
  );
}
