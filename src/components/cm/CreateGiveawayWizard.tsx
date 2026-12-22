"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Eye, Plus, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { CHAINS, PRESET_ROLES, buildBotPayload, cleanHandle, type GuildRole } from "@/lib/giveawayConfig";
import { DiscordPreview } from "./DiscordPreview";
import { ImagePicker } from "./ImagePicker";
import { Counter, Field, Toggle, chipClass, inputClass } from "./wizardUi";
import {
  emptyForm,
  findRole,
  hoursFromNow,
  isSnowflake,
  parseImport,
  stepError,
  templatePatch,
  toGiveaway,
  totalWinners,
  type WizardForm,
} from "./wizardForm";

const STEPS = ["Details", "Requirements", "Discord", "Advanced"];
const DISCORD_DEFAULTS_KEY = "exquisite_discord_defaults_v1";

interface Guild {
  name: string;
  channels: GuildRole[];
  roles: GuildRole[];
}

export function CreateGiveawayWizard({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const { roles: storeRoles, createGiveaway } = useStore();
  const [form, setForm] = useState<WizardForm>(emptyForm);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [guild, setGuild] = useState<Guild | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importNote, setImportNote] = useState("");
  const [fetching, setFetching] = useState(false);
  const [fetchNote, setFetchNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [newHandle, setNewHandle] = useState("");
  const [editDiscord, setEditDiscord] = useState(false);
  const [channelNote, setChannelNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [creating, setCreating] = useState(false);
  const [result, setResult] = useState<{ title: string; slug: string; ok: boolean; message: string } | null>(null);

  const set = (patch: Partial<WizardForm>) => {
    setError("");
    setForm((f) => ({ ...f, ...patch }));
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DISCORD_DEFAULTS_KEY);
      if (raw) setForm((f) => ({ ...f, ...(JSON.parse(raw) as Partial<WizardForm>) }));
    } catch {
      /* ignore */
    }
    fetch("/api/bot/guild", { cache: "no-store" })
      .then((r) => r.json())
      .then((meta: Guild & { ok: boolean }) => {
        if (!meta.ok) return;
        setGuild(meta);
        // Swap any placeholder roles already chosen for the server's real ones.
        const real = <T extends GuildRole>(r: T): T => ({ ...r, ...findRole(r.name, meta.roles) });
        setForm((f) => ({ ...f, gate: f.gate.map(real), bonuses: f.bonuses.map(real) }));
      })
      .catch(() => undefined);
  }, []);

  const roleOptions: GuildRole[] = guild?.roles ?? PRESET_ROLES;
  const channels = guild?.channels ?? [];
  const preview = toGiveaway(form, storeRoles, guild?.name);
  // Roles still on a placeholder id once the server's list has loaded do not exist there.
  const missingGate = guild ? form.gate.filter((r) => r.id.startsWith("preset-")).map((r) => r.name) : [];
  const pingRole = form.pingRoleId
    ? { id: form.pingRoleId, name: roleOptions.find((r) => r.id === form.pingRoleId)?.name ?? "role" }
    : undefined;
  const channelName = (id: string, fallback: string) => {
    if (!id) return fallback;
    const found = channels.find((c) => c.id === id);
    return found ? `#${found.name}` : id;
  };

  const goTo = (next: number) => {
    // Moving forward must not skip past an invalid step.
    for (let i = 0; i < next; i++) {
      const problem = stepError(form, i);
      if (problem) {
        setStep(i);
        setError(problem);
        return;
      }
    }
    setError("");
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  const fetchProject = async () => {
    const handle = cleanHandle(form.handleInput);
    if (!handle) return setFetchNote({ ok: false, text: "Enter @handle or x.com/handle" });
    setFetching(true);
    setFetchNote(null);
    try {
      const res = await fetch(`/api/x/profile?handle=${handle}`);
      const data = await res.json();
      if (!data.ok) return setFetchNote({ ok: false, text: data.error });
      setError("");
      setForm((f) => ({
        ...f,
        project: data,
        handleInput: `@${data.handle}`,
        imageSource: "PROJECT",
        imageUrl: data.avatarUrl,
        bannerSource: data.bannerUrl ? "PROJECT" : "NONE",
        bannerUrl: data.bannerUrl ?? "",
        follows: [...new Set([data.handle, ...f.follows.filter((h) => h !== f.project?.handle), "exquisite_exe"])],
      }));
      setFetchNote({
        ok: true,
        text: data.verified ? "Profile loaded" : "Only the avatar could be loaded; check the handle is correct",
      });
    } catch {
      setFetchNote({ ok: false, text: "Profile lookup failed. Try again." });
    } finally {
      setFetching(false);
    }
  };

  const runImport = async () => {
    setImportNote("");
    let text = importText.trim();
    if (!text) return;
    if (text.startsWith("https://docs.google.com/")) {
      const res = await fetch(`/api/import-doc?url=${encodeURIComponent(text)}`).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (!data?.ok) return setImportNote(data?.error ?? "Could not read the doc.");
      text = data.text;
    }
    const patch = parseImport(text);
    set(patch);
    setImportNote(Object.keys(patch).length ? "Filled from your text. Check each field." : "Nothing recognised.");
  };

  const addHandle = () => {
    const handle = cleanHandle(newHandle);
    if (!handle) return setError("Enter a valid X handle.");
    set({ follows: [...new Set([...form.follows, handle])] });
    setNewHandle("");
  };

  const toggleGate = (role: GuildRole) =>
    set({ gate: form.gate.some((r) => r.id === role.id) ? form.gate.filter((r) => r.id !== role.id) : [...form.gate, role] });

  const checkChannel = () => {
    if (!isSnowflake(form.channelId)) return setChannelNote("A channel ID is 15 to 22 digits.");
    if (!guild) return setChannelNote("Format looks right. The bot is offline, so access was not checked.");
    const found = channels.find((c) => c.id === form.channelId);
    setChannelNote(found ? `Found #${found.name}` : "No text channel with that ID in the server.");
  };

  const saveDiscord = () => {
    const problem = stepError(form, 2);
    if (problem) return setError(problem);
    const { postToDiscord, channelId, pingRoleId, winnerChannelId } = form;
    try {
      window.localStorage.setItem(
        DISCORD_DEFAULTS_KEY,
        JSON.stringify({ postToDiscord, channelId, pingRoleId, winnerChannelId })
      );
    } catch {
      return setError("This browser would not save the settings.");
    }
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  const reset = () => {
    setForm(emptyForm());
    setStep(0);
    setResult(null);
    setFetchNote(null);
  };

  const create = async () => {
    for (let i = 0; i < STEPS.length; i++) {
      const problem = stepError(form, i);
      if (problem) {
        setStep(i);
        return setError(problem);
      }
    }
    setCreating(true);
    const { id: _id, slug: _slug, createdAt: _c, updatedAt: _u, ...input } = toGiveaway(form, storeRoles, guild?.name);
    const created = createGiveaway(input);
    let ok = true;
    let message = "Saved. It was not posted to Discord.";
    if (form.postToDiscord) {
      try {
        const res = await fetch("/api/bot/publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "publish",
            channelId: created.discordChannelId || null,
            giveaway: buildBotPayload(created, storeRoles),
          }),
        });
        const data = await res.json();
        ok = Boolean(data.ok) && data.mode !== "demo";
        message = data.message ?? data.error ?? "Discord posting failed.";
      } catch {
        ok = false;
        message = "Saved, but the Discord request failed. Post it from CM Panel.";
      }
    }
    setCreating(false);
    setResult({ title: created.title, slug: created.slug, ok, message });
  };

  if (result) {
    return (
      <div className="panel mx-auto max-w-xl space-y-4 rounded-md p-6" role="status">
        <h2 className="font-pixel text-xl uppercase text-cream">Giveaway created</h2>
        <p className="text-xs text-cream">{result.title}</p>
        <p className={`text-xs leading-relaxed ${result.ok ? "text-lime" : "text-amber"}`}>{result.message}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={`/giveaways?g=${result.slug}`} className="brutal-btn brutal-btn-primary text-xs">
            View giveaway
          </Link>
          <button type="button" onClick={reset} className="brutal-btn brutal-btn-ghost text-xs">
            Create another
          </button>
        </div>
      </div>
    );
  }

  const section = "panel space-y-4 rounded-md p-4 sm:p-6";
  const channelSelect = (value: string, onChange: (id: string) => void, empty: string) => (
    <select value={channels.some((c) => c.id === value) ? value : ""} onChange={(e) => onChange(e.target.value)} className={inputClass}>
      <option value="">{empty}</option>
      {channels.map((c) => (
        <option key={c.id} value={c.id}>
          #{c.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {!embedded && <div className="section-eyebrow">§ CM // NEW GIVEAWAY</div>}
          <h1 className="mt-1 font-pixel text-2xl uppercase text-cream">Create Giveaway</h1>
        </div>
        <button type="button" onClick={() => setShowPreview((v) => !v)} className={`${chipClass(showPreview)} lg:hidden`}>
          <Eye className="h-4 w-4" /> {showPreview ? "Hide preview" : "Preview card"}
        </button>
      </div>

      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((name, i) => (
          <li key={name} className="min-w-0">
            <button
              type="button"
              onClick={() => goTo(i)}
              aria-current={i === step ? "step" : undefined}
              className={`w-full border-t-2 pt-2 text-left text-[11px] sm:text-xs ${
                i === step ? "border-terracotta text-cream" : i < step ? "border-terracotta/50 text-muted-fg" : "border-border text-muted-fg"
              }`}
            >
              <span className="tabular-nums">{i + 1}.</span>{" "}
              <span className="block truncate sm:inline">{name}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <div className="text-[11px] text-muted-fg">
            STEP {step + 1} OF {STEPS.length}
          </div>

          {showPreview && (
            <div className="lg:hidden">
              <DiscordPreview giveaway={preview} pingRole={form.postToDiscord ? pingRole : undefined} />
            </div>
          )}

          {step === 0 && (
            <div className={section}>
              <Field label="Team template">
                <button
                  type="button"
                  onClick={() => set(templatePatch(roleOptions))}
                  className="w-full rounded border border-border bg-surface p-3 text-left hover:border-terracotta"
                >
                  <span className="block text-xs font-semibold text-cream">EXQUISITE X</span>
                  <span className="mt-1 block text-[11px] text-muted-fg">
                    24h · #giveaways · Nouvelle Vague gate · stacking bonus roles · follow @exquisite_exe
                  </span>
                </button>
              </Field>

              <div>
                <button
                  type="button"
                  onClick={() => setShowImport((v) => !v)}
                  aria-expanded={showImport}
                  className="flex items-center gap-2 text-xs text-muted-fg hover:text-cream"
                >
                  <ChevronDown className={`h-4 w-4 ${showImport ? "rotate-180" : ""}`} /> Import details
                </button>
                {showImport && (
                  <div className="mt-2 space-y-2">
                    <textarea
                      rows={4}
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder="Paste collab notes, or a Google Doc link shared with anyone"
                      className={inputClass}
                    />
                    <button type="button" onClick={runImport} className={chipClass(false)}>
                      Fill fields
                    </button>
                    {importNote && <p className="text-[11px] text-amber">{importNote}</p>}
                  </div>
                )}
              </div>

              <Field label="Title (required)">
                <input maxLength={100} value={form.title} onChange={(e) => set({ title: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Description (optional)">
                <textarea rows={3} maxLength={1500} value={form.description} onChange={(e) => set({ description: e.target.value })} className={inputClass} />
              </Field>

              <Field label="Project X handle">
                <div className="flex gap-2">
                  <input
                    value={form.handleInput}
                    onChange={(e) => set({ handleInput: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && fetchProject()}
                    placeholder="@handle or x.com/handle"
                    className={inputClass}
                  />
                  <button type="button" onClick={fetchProject} disabled={fetching} className={`${chipClass(false)} shrink-0`}>
                    {fetching ? "Fetching" : "Fetch"}
                  </button>
                </div>
                {fetchNote && <p className={`text-[11px] ${fetchNote.ok ? "text-lime" : "text-alert"}`}>{fetchNote.text}</p>}
              </Field>

              <ImagePicker
                label="Banner"
                hint="Wide image, about 3:1"
                width={1200}
                height={400}
                projectUrl={form.project?.bannerUrl ?? null}
                source={form.bannerSource}
                url={form.bannerUrl}
                onChange={(bannerSource, bannerUrl) => set({ bannerSource, bannerUrl })}
              />
              <ImagePicker
                label="PFP / Image"
                hint="Square image"
                width={400}
                height={400}
                projectUrl={form.project?.avatarUrl ?? null}
                source={form.imageSource}
                url={form.imageUrl}
                onChange={(imageSource, imageUrl) => set({ imageSource, imageUrl })}
              />

              <Field label="Ends at">
                <input type="datetime-local" value={form.endsAt} onChange={(e) => set({ endsAt: e.target.value })} className={inputClass} />
                <div className="grid grid-cols-4 gap-2">
                  {[
                    ["+12H", 12],
                    ["+1D", 24],
                    ["+2D", 48],
                    ["+3D", 72],
                  ].map(([text, hours]) => (
                    <button key={text} type="button" onClick={() => set({ endsAt: hoursFromNow(Number(hours)) })} className={chipClass(false)}>
                      {text}
                    </button>
                  ))}
                </div>
              </Field>

              <div>
                <div className="text-xs font-semibold text-cream">Winners &amp; allocations</div>
                <Toggle label="Everyone who enters wins" checked={form.everyoneWins} onChange={(everyoneWins) => set({ everyoneWins })} />
                {!form.everyoneWins && (
                  <>
                    <Toggle label="Split into GTD / FCFS Allocations" checked={form.split} onChange={(split) => set({ split })} />
                    {!form.split ? (
                      <Counter label="Winners" value={form.spots} onChange={(spots) => set({ spots })} />
                    ) : (
                      <div className="space-y-2">
                        {form.allocations.map((a, i) => {
                          const update = (patch: Partial<typeof a>) =>
                            set({ allocations: form.allocations.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                          return (
                            <div key={i} className="flex items-center gap-2">
                              <input
                                aria-label="Allocation name"
                                maxLength={16}
                                value={a.label}
                                onChange={(e) => update({ label: e.target.value })}
                                className={`${inputClass} h-9 flex-1`}
                              />
                              <Counter label={a.label || "allocation"} value={a.spots} onChange={(spots) => update({ spots })} />
                              <button
                                type="button"
                                aria-label={`Remove ${a.label}`}
                                disabled={form.allocations.length === 1}
                                onClick={() => set({ allocations: form.allocations.filter((_, j) => j !== i) })}
                                className="shrink-0 text-muted-fg hover:text-alert disabled:invisible"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => set({ allocations: [...form.allocations, { label: "WL", spots: 1 }] })}
                          className={chipClass(false)}
                        >
                          <Plus className="h-4 w-4" /> Add Allocation
                        </button>
                        <p className="text-xs tabular-nums text-cream">Total winners: {totalWinners(form)}</p>
                        <Toggle
                          label="Allow same user to win multiple allocations"
                          checked={form.multipleAllocations}
                          onChange={(multipleAllocations) => set({ multipleAllocations })}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <Field
                label="Blockchain wallet"
                hint={form.blockchain === "SOL" || form.blockchain === "BTC" ? "Members enter this one in Discord, where the bot asks for the wallet." : undefined}
              >
                <div className="grid grid-cols-2 gap-2">
                  {CHAINS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={form.blockchain === c.id}
                      onClick={() => set({ blockchain: c.id })}
                      className={`${chipClass(form.blockchain === c.id)} !justify-start !py-2 text-left`}
                    >
                      <span aria-hidden className="w-5 text-center">{c.icon}</span>
                      <span>
                        <span className="block text-cream">{c.label}</span>
                        <span className="block text-[10px] text-muted-fg">{c.hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {step === 1 && (
            <>
              <div className={section}>
                <div>
                  <h2 className="text-sm font-semibold text-cream">Discord server: {guild?.name ?? "EXQUISITE"}</h2>
                  {!guild && (
                    <p className="mt-1 text-[11px] text-amber">
                      Bot not connected. These are preset role names; the bot matches them by name when it posts.
                    </p>
                  )}
                </div>
                {missingGate.length > 0 && (
                  <p role="alert" className="text-[11px] text-alert">
                    {missingGate.join(", ")}: not a role in {guild?.name}, so nobody could enter. Remove it or pick another.
                  </p>
                )}
                <Field label="Gated role (required to enter)">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => set({ gate: [] })} className={chipClass(form.gate.length === 0)}>
                      Open to all
                    </button>
                    {form.gate.map((r) => (
                      <button key={r.id} type="button" onClick={() => toggleGate(r)} className={chipClass(true)}>
                        @{r.name} <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                  <select
                    value=""
                    onChange={(e) => {
                      const role = roleOptions.find((r) => r.id === e.target.value);
                      if (role) toggleGate({ id: role.id, name: role.name });
                    }}
                    className={inputClass}
                  >
                    <option value="">Add a required role</option>
                    {roleOptions
                      .filter((r) => !form.gate.some((g) => g.id === r.id))
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                  {form.gate.length > 1 && (
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => set({ gateMode: "ALL" })} className={chipClass(form.gateMode === "ALL")}>
                        ALL of these
                      </button>
                      <button type="button" onClick={() => set({ gateMode: "ANY" })} className={chipClass(form.gateMode === "ANY")}>
                        ANY one of these
                      </button>
                    </div>
                  )}
                </Field>

                <Field label="Extra tickets (bonus, not required to enter)">
                  <div className="divide-y divide-border/60">
                    {form.bonuses.map((r) => (
                      <div key={r.id} className="flex items-center gap-2 py-1">
                        <span className="min-w-0 flex-1 truncate text-xs text-cream">@{r.name}</span>
                        <span className="text-xs text-muted-fg">+</span>
                        <input
                          aria-label={`Bonus for ${r.name}`}
                          inputMode="numeric"
                          value={r.bonus || ""}
                          onChange={(e) =>
                            set({
                              bonuses: form.bonuses.map((b) =>
                                b.id === r.id ? { ...b, bonus: Math.min(1000, Number(e.target.value.replace(/\D/g, ""))) } : b
                              ),
                            })
                          }
                          className={`${inputClass} !w-16 text-center tabular-nums`}
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${r.name}`}
                          onClick={() => set({ bonuses: form.bonuses.filter((b) => b.id !== r.id) })}
                          className="p-1 text-muted-fg hover:text-alert"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <select
                    value=""
                    onChange={(e) => {
                      const role = roleOptions.find((r) => r.id === e.target.value);
                      if (role) set({ bonuses: [...form.bonuses, { id: role.id, name: role.name, bonus: 1 }] });
                    }}
                    className={inputClass}
                  >
                    <option value="">Add a bonus role</option>
                    {roleOptions
                      .filter((r) => !form.bonuses.some((b) => b.id === r.id))
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Bonus mode">
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => set({ multiplierMode: "STACKING" })} className={chipClass(form.multiplierMode === "STACKING")}>
                        Stacking
                      </button>
                      <button type="button" onClick={() => set({ multiplierMode: "HIGHEST_ONLY" })} className={chipClass(form.multiplierMode === "HIGHEST_ONLY")}>
                        Highest role only
                      </button>
                    </div>
                  </Field>
                  <Field label="Max ticket cap (optional)">
                    <input
                      inputMode="numeric"
                      placeholder="No cap"
                      value={form.maxTickets || ""}
                      onChange={(e) => set({ maxTickets: Number(e.target.value.replace(/\D/g, "")) })}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>

              <div className={section}>
                <div>
                  <h2 className="text-sm font-semibold text-cream">X / Twitter</h2>
                  <p className="mt-1 text-[11px] text-muted-fg">Listed on the card. X actions are not checked automatically.</p>
                </div>
                <Field label="Follow accounts">
                  <div className="flex flex-wrap gap-2">
                    {form.follows.map((h) => (
                      <button
                        key={h}
                        type="button"
                        aria-label={`Remove @${h}`}
                        onClick={() => set({ follows: form.follows.filter((x) => x !== h) })}
                        className={chipClass(true)}
                      >
                        <Check className="h-3 w-3 text-lime" /> @{h} <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newHandle}
                      onChange={(e) => setNewHandle(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addHandle()}
                      placeholder="@handle"
                      className={inputClass}
                    />
                    <button type="button" onClick={addHandle} className={`${chipClass(false)} shrink-0`}>
                      Add
                    </button>
                  </div>
                </Field>
                <Field label="Tweet URL or ID">
                  <input value={form.tweetUrl} onChange={(e) => set({ tweetUrl: e.target.value })} className={inputClass} />
                  <div className="flex gap-4 text-xs text-cream">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" className="accent-terracotta" checked={form.likeTweet} onChange={(e) => set({ likeTweet: e.target.checked })} />
                      Like
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" className="accent-terracotta" checked={form.repostTweet} onChange={(e) => set({ repostTweet: e.target.checked })} />
                      Repost
                    </label>
                  </div>
                </Field>
                <div>
                  <Toggle
                    label="X / Twitter account required"
                    checked={form.requireX ?? Boolean(form.follows.length || form.tweetUrl.trim())}
                    onChange={(requireX) => set({ requireX })}
                  />
                  <Toggle label="Blue Verified" checked={form.blueVerified} onChange={(blueVerified) => set({ blueVerified })} />
                </div>
                <Field label="Min followers (optional)">
                  <input
                    inputMode="numeric"
                    placeholder="None"
                    value={form.minFollowers || ""}
                    onChange={(e) => set({ minFollowers: Number(e.target.value.replace(/\D/g, "")) })}
                    className={inputClass}
                  />
                </Field>
              </div>
            </>
          )}

          {step === 2 && (
            <div className={section}>
              <Toggle
                label="Skip: don't post to Discord"
                checked={!form.postToDiscord}
                onChange={(skip) => set({ postToDiscord: !skip })}
              />
              {form.postToDiscord && (
                <>
                  <div className="rounded border border-border bg-surface p-3">
                    <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
                      <dt className="text-muted-fg">Post channel</dt>
                      <dd className="truncate text-cream">{channelName(form.channelId, "Bot default (#giveaways)")}</dd>
                      <dt className="text-muted-fg">Winner channel</dt>
                      <dd className="truncate text-cream">{channelName(form.winnerChannelId, "Same as post channel")}</dd>
                      <dt className="text-muted-fg">Ping roles</dt>
                      <dd className="truncate text-cream">{pingRole ? `@${pingRole.name}` : "None"}</dd>
                    </dl>
                    <button type="button" onClick={() => setEditDiscord((v) => !v)} aria-expanded={editDiscord} className={`${chipClass(editDiscord)} mt-3`}>
                      Change
                    </button>
                  </div>

                  {editDiscord && (
                    <div className="space-y-4">
                      {!guild && (
                        <p className="text-[11px] text-amber">Bot not connected, so lists are empty. Paste IDs instead.</p>
                      )}
                      <Field label="Discord server">
                        <select className={inputClass} value="server" onChange={() => undefined}>
                          <option value="server">{guild?.name ?? "EXQUISITE"}</option>
                        </select>
                      </Field>
                      <Field label="Channel to post">
                        {channelSelect(form.channelId, (channelId) => set({ channelId }), "Bot default channel")}
                        <div className="flex gap-2">
                          <input
                            inputMode="numeric"
                            placeholder="Channel ID"
                            value={form.channelId}
                            onChange={(e) => {
                              set({ channelId: e.target.value.trim() });
                              setChannelNote("");
                            }}
                            className={inputClass}
                          />
                          <button type="button" onClick={checkChannel} className={`${chipClass(false)} shrink-0`}>
                            Check
                          </button>
                        </div>
                        {channelNote && <p className="text-[11px] text-muted-fg">{channelNote}</p>}
                      </Field>
                      <Field label="Role to ping (optional)" hint="For example @Giveaway">
                        <select
                          value={roleOptions.some((r) => r.id === form.pingRoleId) && guild ? form.pingRoleId : ""}
                          onChange={(e) => set({ pingRoleId: e.target.value })}
                          className={inputClass}
                        >
                          <option value="">No ping</option>
                          {(guild?.roles ?? []).map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        <input
                          inputMode="numeric"
                          placeholder="Role ID"
                          value={form.pingRoleId}
                          onChange={(e) => set({ pingRoleId: e.target.value.trim() })}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Winner channel (optional)" hint="For example #winners">
                        {channelSelect(form.winnerChannelId, (winnerChannelId) => set({ winnerChannelId }), "Same as post channel")}
                        <input
                          inputMode="numeric"
                          placeholder="Channel ID"
                          value={form.winnerChannelId}
                          onChange={(e) => set({ winnerChannelId: e.target.value.trim() })}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                  )}
                </>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={saveDiscord} className="brutal-btn brutal-btn-ghost text-xs">
                  Save Discord Settings
                </button>
                <span role="status" className="text-xs text-lime">
                  {saved ? "[ok] Discord settings saved" : ""}
                </span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className={`${section} divide-y divide-border/60 !space-y-0`}>
              <Toggle
                label="Auto-draw winners when raffle ends"
                hint="The bot draws Discord entries. Needs the card posted to Discord."
                checked={form.autoDraw}
                onChange={(autoDraw) => set({ autoDraw })}
              />
              <Toggle
                label="Keep team members out of winners"
                hint="CM and Admin accounts cannot be drawn."
                checked={form.excludeTeam}
                onChange={(excludeTeam) => set({ excludeTeam })}
              />
              <div>
                <Toggle
                  label="Give winners a Discord role"
                  hint="The role must sit below the bot's role."
                  checked={form.giveRole}
                  onChange={(giveRole) => set({ giveRole })}
                />
                {form.giveRole && (
                  <div className="grid gap-2 pb-3 sm:grid-cols-2">
                    {guild && (
                      <select value={form.winnerRoleId} onChange={(e) => set({ winnerRoleId: e.target.value })} className={inputClass}>
                        <option value="">Choose a role</option>
                        {guild.roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <input placeholder="Role ID" value={form.winnerRoleId} onChange={(e) => set({ winnerRoleId: e.target.value.trim() })} className={inputClass} />
                  </div>
                )}
              </div>
              <Toggle
                label="Make Discord tasks optional"
                hint="Drops the join-server line. Gated roles still apply."
                checked={form.discordTasksOptional}
                onChange={(discordTasksOptional) => set({ discordTasksOptional })}
              />
              <div>
                <Toggle label="CM note" hint="Internal only, never posted." checked={form.useCmNote} onChange={(useCmNote) => set({ useCmNote })} />
                {form.useCmNote && (
                  <textarea rows={2} placeholder="Note or Discord ticket URL" value={form.cmNote} onChange={(e) => set({ cmNote: e.target.value })} className={`${inputClass} mb-3`} />
                )}
              </div>
              <div>
                <Toggle
                  label="Auto-send winner sheet to Collab Manager (Discord DM)"
                  hint="CSV with wallets, sent after the draw to a CM or Admin only."
                  checked={form.sendWinnerSheet}
                  onChange={(sendWinnerSheet) => set({ sendWinnerSheet })}
                />
                {form.sendWinnerSheet && (
                  <input inputMode="numeric" placeholder="Collab Manager Discord user ID" value={form.cmDiscordId} onChange={(e) => set({ cmDiscordId: e.target.value.trim() })} className={`${inputClass} mb-3`} />
                )}
              </div>
              <div>
                <Toggle label="Private winner info" hint="Sent to each winner by DM." checked={form.usePrivateInfo} onChange={(usePrivateInfo) => set({ usePrivateInfo })} />
                {form.usePrivateInfo && (
                  <textarea rows={2} maxLength={1500} value={form.privateWinnerInfo} onChange={(e) => set({ privateWinnerInfo: e.target.value })} className={`${inputClass} mb-3`} />
                )}
              </div>
              <div>
                <Toggle label="Public note in winners announcement" hint="Shown under the winner list." checked={form.usePublicNote} onChange={(usePublicNote) => set({ usePublicNote })} />
                {form.usePublicNote && (
                  <textarea rows={2} maxLength={600} value={form.publicNote} onChange={(e) => set({ publicNote: e.target.value })} className={`${inputClass} mb-3`} />
                )}
              </div>
              <Toggle
                label="Private entry list"
                hint="Hides the entry count from members."
                checked={form.privateEntryList}
                onChange={(privateEntryList) => set({ privateEntryList })}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="rounded border border-alert/60 bg-alert/10 px-3 py-2 text-xs text-alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => goTo(step - 1)} disabled={step === 0} className="brutal-btn brutal-btn-ghost text-xs disabled:invisible">
              Back
            </button>
            {step < STEPS.length - 1 && (
              <button type="button" onClick={() => goTo(step + 1)} className="brutal-btn brutal-btn-primary text-xs">
                Next: {STEPS[step + 1]}
              </button>
            )}
          </div>
          {step === STEPS.length - 1 && (
            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
              <button type="button" onClick={() => (embedded ? reset() : router.push("/cm"))} className="brutal-btn brutal-btn-ghost text-xs">
                Cancel
              </button>
              <button type="button" onClick={create} disabled={creating} className="brutal-btn brutal-btn-primary text-xs disabled:opacity-60">
                {creating ? "Creating" : "Create Giveaway"}
              </button>
            </div>
          )}
        </div>

        <aside className="sticky top-20 hidden space-y-2 lg:block">
          <div className="text-[11px] text-muted-fg">Live Discord preview</div>
          <div className="max-h-[calc(100vh-7rem)] overflow-y-auto">
            <DiscordPreview giveaway={preview} pingRole={form.postToDiscord ? pingRole : undefined} />
          </div>
        </aside>
      </div>
    </div>
  );
}
