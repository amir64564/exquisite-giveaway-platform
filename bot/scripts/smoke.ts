/** Smoke tests for role gate / multiplier math, CSPRNG weighted draw, audit hash, wallet validation. */
import assert from "node:assert/strict";
import { evaluateMember, type TicketRules } from "../src/roles.js";
import { computeAuditHash, drawByAllocation, weightedDrawWithoutReplacement } from "../src/draw.js";
import { renderGiveawayEmbed } from "../src/embeds.js";
import type { GiveawayRow } from "../src/roles.js";
import { validatePublicWallet, maskWallet } from "../src/wallet.js";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log("  ✓", name);
}

const roles = {
  holder: { roleId: "r-holder", name: "Compas Holder", bonus: 5 },
  og: { roleId: "r-og", name: "Exquisite OG", bonus: 4 },
  hive: { roleId: "r-hive", name: "Active Hive", bonus: 3 },
  verified: { roleId: "r-verified", name: "Verified" },
};

const base: TicketRules = {
  baseTickets: 1,
  requiredRoles: [roles.verified],
  requiredRoleMode: "ALL",
  roleMultipliers: [roles.holder, roles.og, roles.hive],
  multiplierMode: "STACKING",
  maxTickets: null,
};

console.log("roles.ts — gate + multiplier math");
test("STACKING: base 1 + 5 + 4 + 3 = 13", () => {
  const ev = evaluateMember({ inGuild: true, isBlacklisted: false, roleIds: ["r-verified", "r-holder", "r-og", "r-hive"] }, base);
  assert.equal(ev.eligible, true);
  assert.equal(ev.totalTickets, 13);
});
test("HIGHEST_ONLY: base 1 + max(5,4,3) = 6", () => {
  const ev = evaluateMember({ inGuild: true, isBlacklisted: false, roleIds: ["r-verified", "r-holder", "r-og", "r-hive"] }, { ...base, multiplierMode: "HIGHEST_ONLY" });
  assert.equal(ev.totalTickets, 6);
  assert.equal(ev.matchedRoles.length, 1);
});
test("max_tickets cap 10 on 13 -> 10", () => {
  const ev = evaluateMember({ inGuild: true, isBlacklisted: false, roleIds: ["r-verified", "r-holder", "r-og", "r-hive"] }, { ...base, maxTickets: 10 });
  assert.equal(ev.totalTickets, 10);
  assert.equal(ev.capped, true);
});
test("no bonus roles -> base 1", () => {
  const ev = evaluateMember({ inGuild: true, isBlacklisted: false, roleIds: ["r-verified"] }, base);
  assert.equal(ev.totalTickets, 1);
});
test("ALL gate reports exact missing role names", () => {
  const ev = evaluateMember(
    { inGuild: true, isBlacklisted: false, roleIds: ["r-verified"] },
    { ...base, requiredRoles: [roles.verified, { roleId: "r-holder", name: "Compas Holder" }, { roleId: "r-og", name: "Exquisite OG" }] }
  );
  assert.equal(ev.eligible, false);
  assert.deepEqual(ev.missingRoles.map((r) => r.name), ["Compas Holder", "Exquisite OG"]);
  assert.equal(ev.totalTickets, 0);
});
test("ANY gate passes with one of the required roles", () => {
  const rules = { ...base, requiredRoleMode: "ANY" as const, requiredRoles: [{ roleId: "r-holder", name: "Compas Holder" }, { roleId: "r-og", name: "Exquisite OG" }] };
  assert.equal(evaluateMember({ inGuild: true, isBlacklisted: false, roleIds: ["r-og"] }, rules).eligible, true);
  const none = evaluateMember({ inGuild: true, isBlacklisted: false, roleIds: ["r-verified"] }, rules);
  assert.equal(none.eligible, false);
  assert.match(none.reasons.join(" "), /at least ONE/);
});
test("left server / blacklisted -> ineligible", () => {
  assert.equal(evaluateMember({ inGuild: false, isBlacklisted: false, roleIds: ["r-verified"] }, base).eligible, false);
  assert.equal(evaluateMember({ inGuild: true, isBlacklisted: true, roleIds: ["r-verified"] }, base).eligible, false);
});

console.log("draw.ts — CSPRNG weighted draw without replacement");
test("never returns duplicates and respects count", () => {
  const pool = Array.from({ length: 20 }, (_, i) => ({ discordId: `u${i}`, tickets: (i % 5) + 1 }));
  for (let k = 0; k < 200; k++) {
    const w = weightedDrawWithoutReplacement(pool, 5);
    assert.equal(w.length, 5);
    assert.equal(new Set(w.map((x) => x.discordId)).size, 5);
  }
});
test("winner count larger than pool returns whole pool once", () => {
  const w = weightedDrawWithoutReplacement([{ discordId: "a", tickets: 2 }, { discordId: "b", tickets: 1 }], 5);
  assert.equal(w.length, 2);
});
test("zero-ticket candidates are never selected", () => {
  for (let k = 0; k < 100; k++) {
    const w = weightedDrawWithoutReplacement([{ discordId: "zero", tickets: 0 }, { discordId: "one", tickets: 1 }], 1);
    assert.equal(w[0].discordId, "one");
  }
});
test("weighting: 14 tickets wins ~14x more often than 1 ticket", () => {
  const N = 30000;
  let heavy = 0;
  for (let k = 0; k < N; k++) {
    const w = weightedDrawWithoutReplacement([{ discordId: "heavy", tickets: 14 }, { discordId: "light", tickets: 1 }], 1);
    if (w[0].discordId === "heavy") heavy++;
  }
  const ratio = heavy / (N - heavy);
  console.log(`    heavy wins ${heavy}/${N}, ratio ${ratio.toFixed(2)} (expected ~14)`);
  assert.ok(ratio > 11 && ratio < 17.5, `ratio out of range: ${ratio}`);
});
test("SHA-256 audit hash is deterministic, 64 hex chars, order independent for pool", () => {
  const pool = [{ discordId: "b", tickets: 2 }, { discordId: "a", tickets: 1 }];
  const h1 = computeAuditHash("g1", pool, "2026-12-21T00:00:00.000Z", ["a"]);
  const h2 = computeAuditHash("g1", [...pool].reverse(), "2026-12-21T00:00:00.000Z", ["a"]);
  const h3 = computeAuditHash("g1", pool, "2026-12-21T00:00:01.000Z", ["a"]);
  assert.match(h1, /^[0-9a-f]{64}$/);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

console.log("wallet.ts — public wallet validation");
test("EVM ok + normalized lowercase", () => {
  const v = validatePublicWallet(" 0x52908400098527886E0F7030069857D2E4169EE7 ");
  assert.equal(v.valid, true);
  assert.equal(v.normalized, "0x52908400098527886e0f7030069857d2e4169ee7");
});
test("Solana ok", () => {
  assert.equal(validatePublicWallet("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU").chain, "SOL");
});
test("rejects private key & seed phrase & garbage", () => {
  assert.equal(validatePublicWallet("0x" + "a".repeat(64)).valid, false);
  assert.equal(validatePublicWallet("one two three four five six seven eight nine ten eleven twelve").valid, false);
  assert.equal(validatePublicWallet("0x123").valid, false);
});
test("mask", () => assert.equal(maskWallet("0x52908400098527886E0F7030069857D2E4169EE7"), "0x5290...9EE7"));

console.log("wizard — allocations, chains, embed");
const entrants = ["a", "b", "c", "d"].map((discordId) => ({ discordId, tickets: 1 }));
const tiers = [{ label: "GTD", spots: 2 }, { label: "FCFS", spots: 2 }];
test("tiers are labelled and nobody wins twice", () => {
  const w = drawByAllocation(entrants, 4, tiers);
  assert.deepEqual(w.map((x) => x.allocation), ["GTD", "GTD", "FCFS", "FCFS"]);
  assert.equal(new Set(w.map((x) => x.discordId)).size, 4);
});
test("multiple allocations lets every tier draw from the full pool", () => {
  assert.equal(drawByAllocation(entrants, 8, [{ label: "GTD", spots: 4 }, { label: "FCFS", spots: 4 }], { multipleAllocations: true }).length, 8);
});
test("everyone wins ignores spot count", () => {
  assert.equal(drawByAllocation(entrants, 1, [], { everyoneWins: true }).length, 4);
});
test("chain-specific wallet validation", () => {
  assert.equal(validatePublicWallet("bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq", "BTC").chain, "BTC");
  assert.equal(validatePublicWallet("0x52908400098527886E0F7030069857D2E4169EE7", "SOL").valid, false);
  assert.equal(validatePublicWallet("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", "EVM").valid, false);
});
test("embed checklist, winners and chain", () => {
  const row = {
    id: "00000000-0000-0000-0000-000000000000", title: "EXQUISITE X", description: "", prize_summary: "45 spots",
    status: "LIVE", ends_at: new Date(Date.now() + 86400_000), spots: 45, allocations: [{ label: "GTD", spots: 15 }, { label: "FCFS", spots: 30 }],
    blockchain: "ETH", auto_draw: true, external_id: "gw-test", banner_url: null, image_url: null,
    advanced_options: { cmNote: "internal only" },
    x_requirements: { followHandles: ["exquisite_exe"], tweetUrl: "https://x.com/exquisite_exe/status/123456", likeTweet: true, requireXAccount: true },
  } as unknown as GiveawayRow;
  const json = renderGiveawayEmbed(row, {
    ...base,
    requiredRoles: [{ roleId: "123456789012345678", name: "Nouvelle Vague" }],
    roleMultipliers: [{ roleId: "223456789012345678", name: "EXE Coded", bonus: 3 }, { roleId: "role-x", name: "EXE", bonus: 1 }],
  }, 7).toJSON();
  assert.equal(json.description, [
    "✅ Join **EXQUISITE**",
    "✅ Have <@&123456789012345678> (1x) in **EXQUISITE**",
    "✅ Bonus entries (stack): <@&223456789012345678> (+3), @EXE (+1)",
    "✅ Follow [@exquisite_exe](https://x.com/exquisite_exe) on X",
    "✅ Like [this tweet](https://x.com/exquisite_exe/status/123456)",
    "✅ X / Twitter account required",
  ].join("\n"));
  assert.deepEqual(json.fields?.map((f) => f.name), ["RAFFLE END IN", "WINNERS", "BLOCKCHAIN", "ENTRIES"]);
  assert.equal(json.fields?.[1].value, "45 (15 GTD · 30 FCFS)");
  assert.ok(!JSON.stringify(json).includes("internal only"));
});

console.log(`\nAll ${passed} smoke tests passed.`);
