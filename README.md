# Exquisite Giveaway Platform

Web dashboard and Discord bot for running NFT and community giveaways. Members can enter from the web app or directly inside Discord, with shared role checks, ticket multipliers, auto-join, and weighted winner draws backed by PostgreSQL.

## Stack

- **Web (`src/`):** Next.js (App Router, TypeScript, Tailwind CSS)
- **Bot (`bot/`):** Node.js, TypeScript, `discord.js` v14
- **Database (`db/schema.sql`):** PostgreSQL

## What's in the repo

```
├── src/                  # Next.js web app (giveaways, profile, auto-join, winners, CM & admin panels)
├── bot/                  # Discord bot worker (live embeds, entry buttons, wallet modal, weighted draw)
├── db/schema.sql         # PostgreSQL schema shared by web and bot
├── Dockerfile
└── docker-compose.yml
```

### Web app
- **Profile (`/profile`):** Discord OAuth2 scaffold and manual public wallet address saving (EVM or Solana, no wallet connect required).
- **Giveaways & Auto-Join (`/giveaways`, `/auto-join`):** Active and past giveaways, role-based ticket breakdown, and opt-in auto-join for eligible roles.
- **CM & Admin (`/cm`, `/admin`):** Create and edit giveaways, configure required roles and role multipliers, post live embeds to Discord, run automatic or manual draws, reroll winners, and export CSVs.
- **Winners (`/winners`):** Public winner list with selection method (`AUTOMATIC` / `MANUAL`), ticket count, and draw audit hash.

### Discord bot
- **Live posting:** Publishing a giveaway from the web dashboard posts an embed to the configured Discord channel with spots (`GTD` / `FCFS` / `WL`), countdown, required roles, multipliers, and live entry count.
- **Direct entry in Discord:** Members click **Enter Giveaway** to join. If they don't have a saved wallet yet, a modal collects their public EVM or Solana address once and checks for duplicates. **My Entries** shows a private ticket and role breakdown.
- **Role gates & multipliers:** Supports `ALL` or `ANY` required-role checks, plus `STACKING` or `HIGHEST_ONLY` role ticket multipliers with an optional max ticket cap. Member role changes sync automatically.
- **Draws & announcements:** Re-checks server membership, roles, and blacklist status at draw time, selects winners using `crypto.randomInt` without replacement, stores a SHA-256 audit hash, and announces winners in the channel without exposing wallet addresses.
- **Slash commands:** `/giveaway-post`, `/giveaway-draw`, `/giveaway-reroll`, `/sync-roles`, `/my-wallet`.

## Running locally

### Web app
```bash
npm install
npm run dev
```
Runs at `http://localhost:3000`.

### Discord bot
```bash
cd bot
npm install
npm run build
npm start
```

Run bot logic checks:
```bash
cd bot && npm test
```

## Running with Docker

```bash
cp .env.example .env.local
# add your Discord bot token, server ID, channel ID, database password, and internal secret
docker compose up -d --build
```

Services started by `docker-compose.yml`:
- `postgres` — PostgreSQL 16 (initializes `db/schema.sql` on first boot)
- `web` — Next.js app on port `3000`
- `bot` — Discord bot worker and internal HTTP bridge on port `3001`

To apply `db/schema.sql` to an existing database volume:
```bash
docker compose exec -T postgres psql -U exquisite -d exquisite_giveaways < db/schema.sql
```

## Discord bot setup

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. Under **Bot**, enable **Server Members Intent** (`Message Content` is not required) and generate a bot token (`DISCORD_BOT_TOKEN`).
3. Copy the Application ID (`DISCORD_CLIENT_ID`), target server ID (`DISCORD_GUILD_ID`), and giveaway channel ID (`DISCORD_DEFAULT_GIVEAWAY_CHANNEL_ID`).
4. Invite the bot with scopes `bot` and `applications.commands` and permissions to view channels, send messages, embed links, and read message history.
5. Set the same random `BOT_INTERNAL_SECRET` for both `web` and `bot` in `.env.local`.
