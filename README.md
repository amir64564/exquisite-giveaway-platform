# EXQUISITE // Giveaway Platform (Interactive Demo + Modular Production Base)

A separate, modular NFT & Discord community Giveaway Platform inspired by **[exquisites.es](https://exquisites.es/)** and **[Compas by HARTO](https://opensea.io/collection/compas-by-harto)**.

Built to work **100% interactively out-of-the-box in Demo Mode** (zero API keys required to test every feature) while keeping production PostgreSQL, Discord OAuth2, and persistent `discord.js` worker scaffolds cleanly separated for phased rollout.

---

## Features Included

1. **User Profile & Discord Connection (`/profile`)**
   - Discord OAuth2 route scaffold (`/api/auth/discord`) + instant **Demo Member / Demo Admin** switcher.
   - One-time manual public EVM wallet address (`0x...`) setup with strict validation.
   - **No mandatory WalletConnect**. Actively blocks accidental private key or seed phrase pastes.
2. **Discord Integration & Auto-Join (`/auto-join`)**
   - Displays synced Discord roles & stackable ticket power.
   - One-time Auto-Join consent toggle with timestamp & instant opt-out.
   - Admin-configurable Auto-Join eligible roles + automatic enrollment sweeps.
3. **Role-Based Ticket System**
   - Stackable bonus tickets per Discord role + optional max ticket cap + mandatory Discord role gates.
   - Automatic live ticket calculation breakdown shown on every giveaway card.
4. **Giveaway Management (`/giveaways` & `/admin`)**
   - Upcoming, Live, Paused, and Completed giveaways.
   - Full Admin CRUD including **live giveaway editing** (dates, spots, mandatory roles, ticket settings, Auto-Join), pause, resume, and end.
5. **Two Winner Selection Methods (`/admin` → Winner Selection)**
   - **Automatic Weighted Draw:** Unbiased Web Crypto RNG weighted by verified total tickets, duplicate protection, SHA-256 audit hash, and full draw history.
   - **Manual Selection:** Search & filter eligible members with their Discord roles, tickets, and activity score; pick winners manually for limited spots.
   - Every winner is explicitly tagged `AUTOMATIC` or `MANUAL`.
6. **Dedicated Winners Page (`/winners`)**
   - Public verification table: Giveaway name, Discord username, copyable saved wallet, total tickets, selection method, selection date, fulfillment status, and complete draw history.
7. **Member Activity Dashboard (`/admin` → Members & Activity)**
   - Active vs inactive member summary, 30-day participation metrics, task completions, activity score, Discord roles, and expandable activity history.
8. **Interactive Compas Companion (`src/components/CompasCompanion.tsx`)**
   - Desktop (`>= 768px` & `!prefers-reduced-motion`): pixel-art Compas creature with mouse-tracking eyes, tilt, floating animation, scroll parallax, and section-aware reactions (`§ 01`–`§ 04`).
   - Mobile (`< 768px`) or reduced-motion: automatically falls back to a lightweight static pixel badge.

---

## Quick Start (Local Demo)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
- Click **Connect Discord** in the top-right to switch between **Demo Member (`@web3_amir`)** and **Demo Admin (`@harto_collab`)**.
- All changes persist in `localStorage` — use **Reset Demo** in the footer anytime to restore initial seed data.

---

## Deploy Preview (Vercel — 1 Minute)

1. Go to [vercel.com/new](https://vercel.com/new) and import this GitHub repository.
2. Leave default Next.js build settings (`npm run build`).
3. Deploy — Demo Mode works immediately with zero environment variables.

## Self-Host (Docker / VPS) — one command

```bash
cp .env.example .env.local   # fill in Discord + secret values (see below)
docker compose up -d --build
```

This starts three services:

| Service | What it runs | Port |
| --- | --- | --- |
| `postgres` | PostgreSQL 16, auto-applies `db/schema.sql` (website + bot tables) on first start | internal |
| `web` | Next.js website | `3000` |
| `bot` | Tessera-style Discord bot worker + internal API | `3001` (internal) |

Without a `DISCORD_BOT_TOKEN` the bot container exits and restarts until configured; the website keeps working in Demo Mode.

> Existing database volumes: `schema.sql` only auto-runs on a fresh volume. To apply the bot tables to an existing DB run:
> `docker compose exec -T postgres psql -U exquisite -d exquisite_giveaways < db/schema.sql` (idempotent).

Run the bot locally without Docker:
```bash
cd bot
npm install && npm run build
# export variables from .env.local first
npm start
npm test        # role/multiplier + weighted draw + audit hash smoke tests
```

---

## Tessera-Style Discord Bot

### Discord Developer Portal setup
1. Go to <https://discord.com/developers/applications> → **New Application** (e.g. "EXQUISITE Giveaways").
2. **Bot** tab → **Reset Token** → copy into `DISCORD_BOT_TOKEN`.
3. **Bot** tab → Privileged Gateway Intents → enable **Server Members Intent** (Message Content is NOT needed).
4. **OAuth2 → URL Generator** → scopes `bot` + `applications.commands`; bot permissions: *View Channels, Send Messages, Embed Links, Read Message History, Mention Everyone is NOT required*. Open the generated URL and add the bot to your server.
5. Enable Discord Developer Mode (User Settings → Advanced), right-click your server → **Copy Server ID** → `DISCORD_GUILD_ID`; right-click the giveaway channel → **Copy Channel ID** → `DISCORD_DEFAULT_GIVEAWAY_CHANNEL_ID`.
6. Copy **Application ID** (General Information) → `DISCORD_CLIENT_ID`.
7. Generate a random `BOT_INTERNAL_SECRET` (e.g. `openssl rand -hex 32`) and set the same value for web and bot.

### How it works
- **Website → Discord:** CM/Admin → Giveaways → *Discord Bot // Tessera-Style Live Post* panel. Choose the giveaway, Discord Channel ID, spot type (GTD/FCFS/WL), Required Role Mode (ALL/ANY), Multiplier Mode (STACKING/HIGHEST ONLY), Max Tickets cap and Auto-Draw, then click **Post to Discord**. The website calls `/api/bot/publish`, which forwards to the bot's internal API (`POST /internal/publish-giveaway`, header `x-bot-secret`). If the bot HTTP API is unreachable but `DATABASE_URL` is set, the request is queued in `bot_jobs` and the bot picks it up within ~5 s. In pure demo mode it returns a friendly demo response.
- **Discord embed:** Exquisite terracotta embed with prize, spots & type, live countdown (`<t:…:R>`), required roles, role multipliers, live entrant count and LIVE/ENDED state, plus buttons **🎉 Enter Giveaway**, **🎟️ My Entries**, **⚡ Auto-Join / Website**.
- **Enter Giveaway:** live eligibility check (server membership, blacklist, required roles with ALL/ANY). If the user has a saved public wallet the entry is created instantly; otherwise a Discord modal asks for the public EVM/Solana wallet once (private keys / seed phrases are rejected, duplicate wallets across accounts are blocked). The reply is private and shows the exact ticket breakdown.
- **Tickets:** base 1 + role bonuses. `STACKING` adds all matching role bonuses; `HIGHEST_ONLY` uses only the biggest matching bonus; optional `max_tickets` cap.
- **Auto-Join:** when a giveaway goes live, opted-in eligible members with a saved wallet are enrolled automatically and the embed count updates.
- **Role sync:** `GuildMemberAdd`, `GuildMemberUpdate`, `GuildMemberRemove` keep roles/membership fresh and recalculate or disqualify open entries.
- **Draw:** at draw time every entrant is re-verified live against Discord (left server / lost roles / blacklisted → disqualified with reason). Winners are picked with a CSPRNG (`crypto.randomInt`) weighted by tickets, without replacement. A SHA-256 audit hash of `(giveawayId | sorted pool & weights | timestamp | winnerIds)` is stored. Supports automatic timer draw (checked every 15 s), manual draw and reroll (previous winners excluded).
- **Announcement:** winners are @mentioned in the channel; wallet addresses are never posted publicly.
- **Slash commands:** `/giveaway-post`, `/giveaway-draw`, `/giveaway-reroll` (Admin/CM), `/sync-roles` (Admin/CM), `/my-wallet` (everyone).

### Bot files
```
bot/
├── src/config.ts        # env config
├── src/db.ts            # PG pool, giveaway upsert, job queue helpers
├── src/roles.ts         # role gate (ALL/ANY), multipliers (STACKING/HIGHEST_ONLY), live role sync
├── src/embeds.ts        # Tessera-style embeds, buttons, winner announcement
├── src/draw.ts          # draw-time re-verification, CSPRNG weighted draw, SHA-256 audit
├── src/giveaways.ts     # publish/refresh, entries, auto-join sweep, announcements
├── src/interactions.ts  # buttons, wallet modal, slash commands
├── src/jobs.ts          # bot_jobs polling (5s), auto-draw scheduler (15s), embed refresh
├── src/server.ts        # internal HTTP API (:3001)
├── src/index.ts         # Discord client bootstrap
├── scripts/smoke.ts     # logic smoke tests
└── Dockerfile
```

Website bridge routes: `POST /api/bot/publish`, `POST /api/bot/draw` (send `{"action":"reroll"}` to reroll), `GET /api/bot/status`.

---

## Project Structure

```
├── src/
│   ├── app/              # Next.js App Router pages & Discord OAuth2 API routes
│   ├── components/       # Navbar, Footer, GiveawayCard, CompasCompanion, Admin tabs
│   └── lib/              # types, wallet validator, ticket math, weighted RNG, store
├── db/schema.sql         # Modular 16-table PostgreSQL schema
├── bot/                  # Tessera-style discord.js bot (embeds, buttons, wallet modal, weighted draw)
├── Dockerfile
└── docker-compose.yml
```
