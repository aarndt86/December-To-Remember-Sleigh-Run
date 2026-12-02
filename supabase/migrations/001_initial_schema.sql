-- December to Remember: Santa's $5 Million Sleigh Run
-- Optional Supabase / PostgreSQL Migration (Parity Schema + RLS + Realtime)

CREATE TABLE IF NOT EXISTS public.teams (
  id TEXT PRIMARY KEY CHECK (id IN ('team_rudolph', 'team_blitzen')),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS public.reps (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  display_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS public.selling_days (
  day_number INTEGER PRIMARY KEY CHECK (day_number BETWEEN 1 AND 22),
  selling_date DATE NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.advent_challenges (
  day_number INTEGER PRIMARY KEY CHECK (day_number BETWEEN 1 AND 22),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  rule_type TEXT NOT NULL,
  target_value BIGINT NOT NULL,
  secondary_value BIGINT,
  daily_prize TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.display_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  audio_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  snowfall_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  tv_scene TEXT NOT NULL DEFAULT 'race' CHECK (tv_scene IN ('race', 'calendar')),
  tv_selected_door INTEGER,
  demo_clock_date DATE,
  state_version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id BIGSERIAL PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('live', 'demo')),
  rep_id TEXT NOT NULL REFERENCES public.reps(id) ON DELETE RESTRICT,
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
  amount_cents BIGINT NOT NULL,
  target_daily_total_cents BIGINT,
  parent_entry_id BIGINT REFERENCES public.ledger_entries(id) ON DELETE RESTRICT,
  batch_id UUID,
  client_mutation_id TEXT,
  manager_id UUID NOT NULL,
  manager_name TEXT NOT NULL,
  reason TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_pg_ledger_idempotency
  ON public.ledger_entries(mode, client_mutation_id)
  WHERE client_mutation_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.milestone_awards (
  mode TEXT NOT NULL CHECK (mode IN ('live', 'demo')),
  milestone_key TEXT NOT NULL,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (mode, milestone_key)
);

CREATE TABLE IF NOT EXISTS public.display_events (
  id BIGSERIAL PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('live', 'demo')),
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Public read-only view that automatically redacts future challenges based on America/Chicago date
CREATE OR REPLACE VIEW public.public_advent_challenges AS
SELECT
  ac.day_number,
  sd.selling_date,
  (sd.selling_date <= (NOW() AT TIME ZONE 'America/Chicago')::DATE) AS is_unlocked,
  CASE WHEN sd.selling_date <= (NOW() AT TIME ZONE 'America/Chicago')::DATE THEN ac.title ELSE NULL END AS title,
  CASE WHEN sd.selling_date <= (NOW() AT TIME ZONE 'America/Chicago')::DATE THEN ac.description ELSE NULL END AS description,
  CASE WHEN sd.selling_date <= (NOW() AT TIME ZONE 'America/Chicago')::DATE THEN ac.rule_type ELSE NULL END AS rule_type,
  CASE WHEN sd.selling_date <= (NOW() AT TIME ZONE 'America/Chicago')::DATE THEN ac.target_value ELSE NULL END AS target_value,
  CASE WHEN sd.selling_date <= (NOW() AT TIME ZONE 'America/Chicago')::DATE THEN ac.secondary_value ELSE NULL END AS secondary_value,
  CASE WHEN sd.selling_date <= (NOW() AT TIME ZONE 'America/Chicago')::DATE THEN ac.daily_prize ELSE NULL END AS daily_prize
FROM public.advent_challenges ac
JOIN public.selling_days sd ON sd.day_number = ac.day_number;

-- Public read-only aggregate view without manager PII or internal reasons
CREATE OR REPLACE VIEW public.public_rep_day_totals AS
SELECT
  mode,
  rep_id,
  selling_day,
  SUM(amount_cents)::BIGINT AS total_cents
FROM public.ledger_entries
GROUP BY mode, rep_id, selling_day;

-- Row Level Security: authenticated managers write; anonymous TV only reads sanitized views
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.selling_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advent_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.display_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.display_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_awards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (TRUE);
CREATE POLICY "Public read reps" ON public.reps FOR SELECT USING (TRUE);
CREATE POLICY "Public read selling_days" ON public.selling_days FOR SELECT USING (TRUE);
CREATE POLICY "Public read display_settings" ON public.display_settings FOR SELECT USING (TRUE);
CREATE POLICY "Public read display_events" ON public.display_events FOR SELECT USING (TRUE);

CREATE POLICY "Manager full access advent_challenges" ON public.advent_challenges
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Manager full access ledger_entries" ON public.ledger_entries
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Manager full access milestone_awards" ON public.milestone_awards
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Manager update reps" ON public.reps
  FOR UPDATE TO authenticated USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Manager update selling_days" ON public.selling_days
  FOR UPDATE TO authenticated USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Manager update display_settings" ON public.display_settings
  FOR UPDATE TO authenticated USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Manager insert display_events" ON public.display_events
  FOR INSERT TO authenticated WITH CHECK (TRUE);
