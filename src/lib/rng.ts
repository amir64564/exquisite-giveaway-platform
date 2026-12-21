export interface WeightedCandidate {
  memberId: string;
  tickets: number;
}

/**
 * Cryptographically unbiased random integer in [0, maxExclusive).
 * Uses Web Crypto API (works in browser and Node 20+).
 */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) throw new Error("maxExclusive must be positive");
  const range = 0x100000000;
  const limit = range - (range % maxExclusive);
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
}

/**
 * Weighted random draw without replacement (no duplicates when preventDuplicates = true).
 * Each candidate's probability is proportional to their ticket count.
 */
export function runWeightedDraw(
  candidates: WeightedCandidate[],
  winnerCount: number,
  preventDuplicates = true
): WeightedCandidate[] {
  const pool = candidates.filter((c) => c.tickets > 0).map((c) => ({ ...c }));
  const winners: WeightedCandidate[] = [];
  const target = preventDuplicates ? Math.min(winnerCount, pool.length) : winnerCount;

  for (let i = 0; i < target; i++) {
    const totalWeight = pool.reduce((sum, c) => sum + c.tickets, 0);
    if (totalWeight <= 0) break;

    let roll = secureRandomInt(totalWeight);
    let chosenIdx = 0;
    for (let j = 0; j < pool.length; j++) {
      if (roll < pool[j].tickets) {
        chosenIdx = j;
        break;
      }
      roll -= pool[j].tickets;
    }

    winners.push(pool[chosenIdx]);
    if (preventDuplicates) {
      pool.splice(chosenIdx, 1);
    }
  }

  return winners;
}

/**
 * Produces a deterministic audit hash for draw records (SHA-256 via Web Crypto).
 */
export async function computeAuditHash(payload: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 16);
  }
  // Fallback deterministic hex
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
