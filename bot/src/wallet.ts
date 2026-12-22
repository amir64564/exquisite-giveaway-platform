/**
 * Public wallet validation for Discord wallet modal / /my-wallet.
 * Accepts PUBLIC EVM (0x + 40 hex) or Solana (base58, 32-44 chars) addresses only.
 * Explicitly rejects seed phrases and private keys so secrets are never stored.
 */

export type WalletChain = "EVM" | "SOL" | "BTC";

/** Wallet family a giveaway's blockchain needs. null (older giveaways) accepts whatever is saved. */
export function chainFor(blockchain: string | null | undefined): WalletChain | null {
  if (blockchain === "ETH" || blockchain === "BASE") return "EVM";
  if (blockchain === "SOL" || blockchain === "BTC") return blockchain;
  return null;
}

export interface WalletCheck {
  valid: boolean;
  normalized?: string;
  chain?: WalletChain;
  error?: string;
}

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const BTC_RE = /^(bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/;

export function validatePublicWallet(rawInput: string, expected: WalletChain | null = null): WalletCheck {
  const check = detectWallet(rawInput, expected);
  if (check.valid && expected && check.chain !== expected) {
    const name = { EVM: "EVM (0x...)", SOL: "Solana", BTC: "Bitcoin" }[expected];
    return { valid: false, error: `This giveaway needs a public ${name} address.` };
  }
  return check;
}

function detectWallet(rawInput: string, expected: WalletChain | null): WalletCheck {
  const raw = (rawInput ?? "").trim();
  if (!raw) return { valid: false, error: "Please paste your public wallet address (EVM 0x... or Solana)." };

  if (raw.split(/\s+/).length >= 6) {
    return {
      valid: false,
      error: "Security block: that looks like a seed phrase. Never share seed phrases or private keys - only your PUBLIC address.",
    };
  }
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(raw) || /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(raw)) {
    return {
      valid: false,
      error: "Security block: that looks like a private key. Never share private keys - only your PUBLIC address.",
    };
  }

  if (/^0x/i.test(raw)) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(raw)) {
      return { valid: false, error: "Invalid EVM address. It must be 0x followed by exactly 40 hexadecimal characters." };
    }
    return { valid: true, normalized: raw.toLowerCase(), chain: "EVM" };
  }

  if ((expected === "BTC" || raw.startsWith("bc1")) && BTC_RE.test(raw)) {
    return { valid: true, normalized: raw, chain: "BTC" };
  }

  if (BASE58_RE.test(raw)) {
    return { valid: true, normalized: raw, chain: "SOL" };
  }

  return { valid: false, error: "Invalid wallet. Paste a public EVM address (0x + 40 hex) or a Solana address." };
}

export function maskWallet(addr: string | null | undefined): string {
  if (!addr) return "Not saved";
  if (addr.length < 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}
