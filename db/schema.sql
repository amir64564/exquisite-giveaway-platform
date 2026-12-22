-- ============================================================================
-- EXQUISITE Giveaway Platform — Modular PostgreSQL Schema (PostgreSQL 16+)
-- Security: NEVER stores private keys or seed phrases. OAuth tokens encrypted.
-- Access Control: 3-tier RBAC (MEMBER, CM, ADMIN) + per-feature team permissions.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Platform Users (Discord OAuth2 + One-Time Public Wallet + Auto-Join Consent + 3-tier RBAC)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discord_id TEXT NOT NULL UNIQUE,
  discord_username TEXT NOT NULL,
  display_name TEXT,
  avatar_hash TEXT,
  public_wallet_address TEXT UNIQUE, -- 42-char EVM 0x address (public only)
  wallet_saved_at TIMESTAMPTZ,
  auto_join_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  auto_join_consented_at TIMESTAMPTZ,
  access_role TEXT NOT NULL DEFAULT 'MEMBER' CHECK (access_role IN ('MEMBER', 'CM', 'ADMIN')),
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_blacklisted BOOLEAN NOT NULL DEFAULT FALSE,
  blacklist_reason TEXT,
  last_roles_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Encrypted Discord OAuth2 Tokens (AES-256-GCM ciphertext stored at rest)
CREATE TABLE IF NOT EXISTS oauth_tokens (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  access_token_enc TEXT NOT NULL,
  refresh_token_enc TEXT NOT NULL,
  scopes TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Synced Discord Guild Members (maintained by persistent discord.js bot)
CREATE TABLE IF NOT EXISTS guild_members (
  discord_id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  username TEXT NOT NULL,
  nickname TEXT,
  joined_guild_at TIMESTAMPTZ,
  in_guild BOOLEAN NOT NULL DEFAULT TRUE,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Synced Discord Roles
CREATE TABLE IF NOT EXISTS discord_roles (
  role_id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#9aa08e',
  position INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Member <-> Role Join Table (updated on GUILD_MEMBER_UPDATE)
CREATE TABLE IF NOT EXISTS member_roles (
  discord_id TEXT NOT NULL REFERENCES guild_members(discord_id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES discord_roles(role_id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (discord_id, role_id)
);

-- 6. Global Role Ticket Multipliers & Auto-Join Eligibility
CREATE TABLE IF NOT EXISTS role_ticket_rules (
  role_id TEXT PRIMARY KEY REFERENCES discord_roles(role_id) ON DELETE CASCADE,
  ticket_bonus INTEGER NOT NULL DEFAULT 0 CHECK (ticket_bonus >= 0),
  auto_join_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Giveaways
CREATE TABLE IF NOT EXISTS giveaways (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  partner TEXT NOT NULL,
  collection_tag TEXT NOT NULL DEFAULT 'EXQUISITE',
  description TEXT NOT NULL DEFAULT '',
  prize_summary TEXT NOT NULL,
  spots INTEGER NOT NULL DEFAULT 1 CHECK (spots > 0),
  status TEXT NOT NULL CHECK (status IN ('UPCOMING', 'LIVE', 'PAUSED', 'COMPLETED')),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  base_tickets INTEGER NOT NULL DEFAULT 1 CHECK (base_tickets >= 1),
  max_tickets_cap INTEGER CHECK (max_tickets_cap IS NULL OR max_tickets_cap >= 1),
  allow_auto_join BOOLEAN NOT NULL DEFAULT TRUE,
  prevent_duplicate_winners BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Per-Giveaway Mandatory Roles & Ticket Bonus Overrides
CREATE TABLE IF NOT EXISTS giveaway_role_rules (
  giveaway_id UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES discord_roles(role_id) ON DELETE CASCADE,
  is_mandatory BOOLEAN NOT NULL DEFAULT FALSE,
  ticket_bonus_override INTEGER CHECK (ticket_bonus_override IS NULL OR ticket_bonus_override >= 0),
  PRIMARY KEY (giveaway_id, role_id)
);

-- 9. Giveaway Entries (Manual + Auto-Join)
CREATE TABLE IF NOT EXISTS entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giveaway_id UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('MANUAL', 'AUTO_JOIN')),
  snapshot_tickets INTEGER NOT NULL DEFAULT 1,
  entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (giveaway_id, user_id)
);

-- 10. Draw Executions (Automatic & Manual, with Draw-Time Anti-Cheat Disqualification Audit)
CREATE TABLE IF NOT EXISTS draws (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giveaway_id UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('AUTOMATIC', 'MANUAL')),
  executed_by UUID REFERENCES users(id),
  eligible_count INTEGER NOT NULL,
  disqualified_count INTEGER NOT NULL DEFAULT 0,
  disqualified_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_ticket_pool INTEGER NOT NULL,
  winners_count INTEGER NOT NULL,
  audit_hash TEXT NOT NULL,
  notes TEXT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Draw-Time Eligibility Snapshots (immutable record of verified tickets at draw)
CREATE TABLE IF NOT EXISTS draw_snapshots (
  draw_id UUID NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verified_tickets INTEGER NOT NULL,
  verified_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (draw_id, user_id)
);

-- 12. Winners
CREATE TABLE IF NOT EXISTS winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_id UUID NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  giveaway_id UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  discord_username TEXT NOT NULL,
  wallet_address TEXT NOT NULL,
  total_tickets INTEGER NOT NULL,
  selection_method TEXT NOT NULL CHECK (selection_method IN ('AUTOMATIC', 'MANUAL')),
  status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('PENDING', 'CONFIRMED', 'DELIVERED')),
  selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Daily Member Activity Counters (populated by Discord bot, no message text stored)
CREATE TABLE IF NOT EXISTS activity_daily (
  discord_id TEXT NOT NULL REFERENCES guild_members(discord_id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  messages_count INTEGER NOT NULL DEFAULT 0,
  reactions_count INTEGER NOT NULL DEFAULT 0,
  voice_minutes INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (discord_id, activity_date)
);

-- 14. Community Task Completions
CREATE TABLE IF NOT EXISTS task_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discord_id TEXT NOT NULL REFERENCES guild_members(discord_id) ON DELETE CASCADE,
  task_key TEXT NOT NULL,
  task_label TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 10,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Immutable Admin & System Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Platform Settings & Team Permissions (key-value JSON)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entries_giveaway ON entries(giveaway_id);
CREATE INDEX IF NOT EXISTS idx_winners_giveaway ON winners(giveaway_id);
CREATE INDEX IF NOT EXISTS idx_activity_date ON activity_daily(activity_date);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_access_role ON users(access_role);

-- ============================================================================
-- 17+. DISCORD BOT EXTENSION (backward compatible, idempotent)
-- Safe to re-run on existing databases. Existing tables/columns are untouched.
-- ============================================================================

-- 17. Giveaway extensions for Discord posting, role gates, multipliers & draws
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS external_id TEXT;               -- website/demo id (e.g. 'gw-01') mapped to this row
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS discord_channel_id TEXT;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS discord_message_id TEXT;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS required_role_mode TEXT NOT NULL DEFAULT 'ALL';
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS multiplier_mode TEXT NOT NULL DEFAULT 'STACKING';
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS max_tickets INTEGER;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS auto_draw BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS draw_mode TEXT NOT NULL DEFAULT 'AUTOMATIC';
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS audit_hash TEXT;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS spot_type TEXT NOT NULL DEFAULT 'GTD';
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS required_roles JSONB NOT NULL DEFAULT '[]'::jsonb;   -- [{roleId,name}] (works before role sync)
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS role_multipliers JSONB NOT NULL DEFAULT '[]'::jsonb; -- [{roleId,name,bonus}] snapshot from website
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS drawn_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS uq_giveaways_external_id ON giveaways(external_id) WHERE external_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'giveaways_required_role_mode_chk') THEN
    ALTER TABLE giveaways ADD CONSTRAINT giveaways_required_role_mode_chk CHECK (required_role_mode IN ('ALL', 'ANY'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'giveaways_multiplier_mode_chk') THEN
    ALTER TABLE giveaways ADD CONSTRAINT giveaways_multiplier_mode_chk CHECK (multiplier_mode IN ('STACKING', 'HIGHEST_ONLY'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'giveaways_draw_mode_chk') THEN
    ALTER TABLE giveaways ADD CONSTRAINT giveaways_draw_mode_chk CHECK (draw_mode IN ('AUTOMATIC', 'MANUAL'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'giveaways_max_tickets_chk') THEN
    ALTER TABLE giveaways ADD CONSTRAINT giveaways_max_tickets_chk CHECK (max_tickets IS NULL OR max_tickets >= 1);
  END IF;
END $$;

-- Users may now save a public Solana address too (EVM or SOL). Still PUBLIC addresses only.
ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_chain TEXT;

-- 18. Discord-aware giveaway entries (Discord button / Website / Auto-Join), keyed by Discord user id
CREATE TABLE IF NOT EXISTS giveaway_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giveaway_id UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  discord_id TEXT NOT NULL,
  discord_username TEXT,
  wallet_address TEXT,
  base_tickets INTEGER NOT NULL DEFAULT 1,
  bonus_tickets INTEGER NOT NULL DEFAULT 0,
  total_tickets INTEGER NOT NULL DEFAULT 1,
  matched_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  entry_source TEXT NOT NULL DEFAULT 'DISCORD' CHECK (entry_source IN ('DISCORD', 'WEBSITE', 'AUTO_JOIN')),
  status TEXT NOT NULL DEFAULT 'ELIGIBLE' CHECK (status IN ('ELIGIBLE', 'DISQUALIFIED')),
  disqualification_reason TEXT,
  entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (giveaway_id, discord_id)
);

-- 19. Discord bot draw executions (audit trail incl. rerolls)
CREATE TABLE IF NOT EXISTS giveaway_draws (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giveaway_id UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  selection_mode TEXT NOT NULL CHECK (selection_mode IN ('AUTOMATIC', 'MANUAL', 'REROLL')),
  executed_by TEXT NOT NULL DEFAULT 'system',
  eligible_count INTEGER NOT NULL DEFAULT 0,
  disqualified_count INTEGER NOT NULL DEFAULT 0,
  disqualified_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  pool_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_ticket_pool INTEGER NOT NULL DEFAULT 0,
  winners_count INTEGER NOT NULL DEFAULT 0,
  audit_hash TEXT NOT NULL,
  drawn_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Discord bot winners (wallet kept private: CM/Admin CSV only, never posted publicly)
CREATE TABLE IF NOT EXISTS giveaway_winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giveaway_id UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  draw_id UUID REFERENCES giveaway_draws(id) ON DELETE SET NULL,
  discord_id TEXT NOT NULL,
  discord_username TEXT,
  wallet_address TEXT,
  tickets_at_draw INTEGER NOT NULL DEFAULT 1,
  selection_mode TEXT NOT NULL CHECK (selection_mode IN ('AUTOMATIC', 'MANUAL', 'REROLL')),
  audit_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,   -- FALSE once replaced by a reroll
  announced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. Website <-> Bot job queue (DB polling fallback every 5s when HTTP dispatch is unavailable)
CREATE TABLE IF NOT EXISTS bot_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL CHECK (job_type IN ('PUBLISH_GIVEAWAY', 'UPDATE_GIVEAWAY', 'DRAW_GIVEAWAY', 'REROLL_GIVEAWAY', 'SYNC_ROLES')),
  giveaway_id UUID REFERENCES giveaways(id) ON DELETE CASCADE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'DONE', 'FAILED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  result JSONB,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_giveaway_entries_giveaway ON giveaway_entries(giveaway_id, status);
CREATE INDEX IF NOT EXISTS idx_giveaway_entries_wallet ON giveaway_entries(wallet_address);
CREATE INDEX IF NOT EXISTS idx_giveaway_winners_giveaway ON giveaway_winners(giveaway_id, is_active);
CREATE INDEX IF NOT EXISTS idx_bot_jobs_pending ON bot_jobs(status, created_at);
-- 22. Wizard fields: chain, allocations, X tasks, posting targets, advanced options.
-- blockchain gets its default after the column is added so existing giveaways keep accepting any wallet.
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS blockchain TEXT;
ALTER TABLE giveaways ALTER COLUMN blockchain SET DEFAULT 'ETH';
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS allocations JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS x_requirements JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS ping_role_id TEXT;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS winner_channel_id TEXT;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS advanced_options JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS banner_url TEXT;
ALTER TABLE giveaways ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE giveaway_winners ADD COLUMN IF NOT EXISTS allocation TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS extra_wallets JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_giveaways_autodraw ON giveaways(status, ends_at) WHERE auto_draw = TRUE;
