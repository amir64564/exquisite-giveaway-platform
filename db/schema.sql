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
