export interface WalletValidationResult {
  valid: boolean;
  normalized?: string;
  error?: string;
}

/**
 * Validates a public EVM wallet address pasted by a user.
 * Explicitly blocks accidental private keys or seed phrases so secrets are never accepted.
 */
export function validatePublicEvmAddress(raw: string): WalletValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: "Please paste your public Ethereum (0x...) wallet address." };
  }

  // Guard against accidental seed phrase paste (multiple words)
  const words = trimmed.split(/\s+/);
  if (words.length >= 6) {
    return {
      valid: false,
      error: "Security block: that looks like a seed phrase. Never paste seed phrases or private keys—only your public 0x address.",
    };
  }

  // Guard against accidental 64-hex private key paste
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(trimmed)) {
    return {
      valid: false,
      error: "Security block: that looks like a 64-character private key. Never paste private keys—only your 42-character public 0x address.",
    };
  }

  if (!/^0x[0-9a-fA-F]{40}$/.test(trimmed)) {
    return {
      valid: false,
      error: "Invalid EVM address. Must start with 0x followed by exactly 40 hexadecimal characters.",
    };
  }

  // Normalize lowercase prefix with preserved hex body (canonical EVM storage)
  const normalized = "0x" + trimmed.slice(2);
  return { valid: true, normalized };
}

export function shortAddress(addr: string | null | undefined): string {
  if (!addr) return "Not set";
  if (addr.length < 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}
