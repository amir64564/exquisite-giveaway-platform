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

## Self-Host (Docker / VPS)

```bash
cp .env.example .env.local
docker compose up -d --build
```

To run the persistent Discord role-sync & activity worker:
```bash
cd bot
npm install
DISCORD_BOT_TOKEN=... DISCORD_GUILD_ID=... DATABASE_URL=... npm start
```

---

## Project Structure

```
├── src/
│   ├── app/              # Next.js App Router pages & Discord OAuth2 API routes
│   ├── components/       # Navbar, Footer, GiveawayCard, CompasCompanion, Admin tabs
│   └── lib/              # types, wallet validator, ticket math, weighted RNG, store
├── db/schema.sql         # Modular 16-table PostgreSQL schema
├── bot/                  # Persistent discord.js worker (GuildMembers + GuildMessages)
├── Dockerfile
└── docker-compose.yml
```
