-- December to Remember: Santa's $5 Million Sleigh Run
-- Migration 001: Initial SQLite Schema

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS managers (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS manager_sessions (
  token_hash TEXT PRIMARY KEY,
  manager_id TEXT NOT NULL REFERENCES managers(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY CHECK (id IN ('team_rudolph', 'team_blitzen')),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reps (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  display_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS selling_days (
  day_number INTEGER PRIMARY KEY CHECK (day_number BETWEEN 1 AND 22),
  selling_date TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS advent_challenges (
  day_number INTEGER PRIMARY KEY CHECK (day_number BETWEEN 1 AND 22),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  rule_type TEXT NOT NULL,
  target_value INTEGER NOT NULL,
  secondary_value INTEGER,
  daily_prize TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS display_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  audio_enabled INTEGER NOT NULL DEFAULT 0,
  reduced_motion INTEGER NOT NULL DEFAULT 0,
  snowfall_enabled INTEGER NOT NULL DEFAULT 1,
  tv_scene TEXT NOT NULL DEFAULT 'race' CHECK (tv_scene IN ('race', 'calendar')),
  tv_selected_door INTEGER,
  demo_clock_date TEXT,
  state_version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL CHECK (mode IN ('live', 'demo')),
  rep_id TEXT NOT NULL REFERENCES reps(id) ON DELETE RESTRICT,
  selling_day INTEGER NOT NULL CHECK (selling_day BETWEEN 1 AND 22),
  entry_type TEXT NOT NULL CHECK (
    entry_type IN (
      'sale',
      'daily_total_adjustment',
      'sale_correction',
      'sale_rescission',
      'daily_total_correction'
    )
  ),
  amount_cents INTEGER NOT NULL,
  target_daily_total_cents INTEGER,
  parent_entry_id INTEGER REFERENCES ledger_entries(id) ON DELETE RESTRICT,
  batch_id TEXT,
  client_mutation_id TEXT,
  manager_id TEXT NOT NULL REFERENCES managers(id) ON DELETE RESTRICT,
  manager_name TEXT NOT NULL,
  reason TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_ledger_mode_rep_day
  ON ledger_entries(mode, rep_id, selling_day);

CREATE INDEX IF NOT EXISTS idx_ledger_mode_created
  ON ledger_entries(mode, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_ledger_parent
  ON ledger_entries(parent_entry_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_idempotency
  ON ledger_entries(mode, client_mutation_id)
  WHERE client_mutation_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS idempotency_keys (
  mode TEXT NOT NULL CHECK (mode IN ('live', 'demo')),
  client_mutation_id TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (mode, client_mutation_id)
);

CREATE TABLE IF NOT EXISTS milestone_awards (
  mode TEXT NOT NULL CHECK (mode IN ('live', 'demo')),
  milestone_key TEXT NOT NULL,
  awarded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (mode, milestone_key)
);

CREATE TABLE IF NOT EXISTS display_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL CHECK (mode IN ('live', 'demo')),
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_display_events_mode_id
  ON display_events(mode, id);
