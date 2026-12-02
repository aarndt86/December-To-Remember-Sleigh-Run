-- December to Remember: Santa's $5 Million Sleigh Run
-- Optional Supabase / PostgreSQL Seed (Girls vs Guys — 4 vs 6)

INSERT INTO public.teams (id, name, short_name, sort_order) VALUES
  ('team_rudolph', 'Santa''s Little Helpers', 'Santa''s Little Helpers', 1),
  ('team_blitzen', 'Snow Balls', 'Snow Balls', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.reps (id, team_id, display_name, sort_order) VALUES
  ('rep_brooke', 'team_rudolph', 'Brooke', 1),
  ('rep_anne', 'team_rudolph', 'Anne', 2),
  ('rep_lulu', 'team_rudolph', 'Lulu', 3),
  ('rep_aimee', 'team_rudolph', 'Aimee', 4),
  ('rep_rob', 'team_blitzen', 'Rob', 1),
  ('rep_austin', 'team_blitzen', 'Austin', 2),
  ('rep_matt', 'team_blitzen', 'Matt', 3),
  ('rep_cronin', 'team_blitzen', 'Cronin', 4),
  ('rep_gaines', 'team_blitzen', 'Gaines', 5),
  ('rep_carson', 'team_blitzen', 'Carson', 6)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.selling_days (day_number, selling_date) VALUES
  (1, '2026-12-01'), (2, '2026-12-02'), (3, '2026-12-03'), (4, '2026-12-04'),
  (5, '2026-12-07'), (6, '2026-12-08'), (7, '2026-12-09'), (8, '2026-12-10'),
  (9, '2026-12-11'), (10, '2026-12-14'), (11, '2026-12-15'), (12, '2026-12-16'),
  (13, '2026-12-17'), (14, '2026-12-18'), (15, '2026-12-21'), (16, '2026-12-22'),
  (17, '2026-12-23'), (18, '2026-12-24'), (19, '2026-12-28'), (20, '2026-12-29'),
  (21, '2026-12-30'), (22, '2026-12-31')
ON CONFLICT (day_number) DO NOTHING;

INSERT INTO public.advent_challenges (day_number, title, description, rule_type, target_value, secondary_value, daily_prize) VALUES
  (1,  'Light the Lodge',       'Office writes $200,000 today.',                                   'office_day_volume',                    20000000,  NULL,    ''),
  (2,  'Six Stockings',         '6 distinct reps record positive volume today.',                   'distinct_reps_positive_day',           6,         NULL,    ''),
  (3,  'Double Sleigh',         'Both teams write at least $100,000 each today.',                  'both_teams_day_volume',                10000000,  NULL,    ''),
  (4,  'Santa''s Big Delivery', 'One rep reaches $40,000 today.',                                  'reps_min_day_volume',                  1,         4000000, ''),
  (5,  'First Checkpoint',      'Office reaches $1,136,364 cumulative.',                           'office_cumulative_volume',             113636400, NULL,    ''),
  (6,  'Reindeer Roll Call',    'At least 3 reps on each team record positive volume today.',      'each_team_distinct_reps_positive_day', 3,         NULL,    ''),
  (7,  'Stack the Sleigh',      'At least 4 reps reach $25,000 each today.',                       'reps_min_day_volume',                  4,         2500000, ''),
  (8,  'Frost Line',            'Office writes $225,000 today.',                                   'office_day_volume',                    22500000,  NULL,    ''),
  (9,  'Two-Team Takeoff',      'Each team has a rep reach $30,000 today.',                        'each_team_rep_min_day_volume',         3000000,   NULL,    ''),
  (10, 'Fill the Mantel',       '7 distinct reps record positive volume today.',                   'distinct_reps_positive_day',           7,         NULL,    ''),
  (11, 'Halfway to the Pole',   'Office reaches $2,500,000 cumulative.',                           'office_cumulative_volume',             250000000, NULL,    ''),
  (12, 'Double Delivery',       '2 distinct reps reach $35,000 each today.',                       'reps_min_day_volume',                  2,         3500000, ''),
  (13, 'Lucky Thirteen',        'Office writes $230,000 today.',                                   'office_day_volume',                    23000000,  NULL,    ''),
  (14, 'Sleigh Bell Rally',     'Both teams write at least $110,000 each today.',                  'both_teams_day_volume',                11000000,  NULL,    ''),
  (15, 'North Pole Express',    'Office writes $250,000 today.',                                   'office_day_volume',                    25000000,  NULL,    ''),
  (16, 'The Sixteenth Mile',    'Office reaches $3,636,364 cumulative.',                           'office_cumulative_volume',             363636400, NULL,    ''),
  (17, 'All Hands on Deck',     'At least 4 reps on each team record positive volume today.',      'each_team_distinct_reps_positive_day', 4,         NULL,    ''),
  (18, 'Heavy Sleigh',          'One rep reaches $50,000 today.',                                  'reps_min_day_volume',                  1,         5000000, ''),
  (19, 'Christmas Crew',        '8 distinct reps record positive volume today.',                   'distinct_reps_positive_day',           8,         NULL,    ''),
  (20, 'Final Approach',        'Office reaches $4,545,455 cumulative.',                           'office_cumulative_volume',             454545500, NULL,    ''),
  (21, 'Christmas Eve Push',    'Both teams write at least $115,000 each today.',                  'both_teams_day_volume',                11500000,  NULL,    ''),
  (22, 'Bring Santa Home',      'Office reaches $5,000,000 cumulative.',                           'office_cumulative_volume',             500000000, NULL,    '')
ON CONFLICT (day_number) DO NOTHING;

INSERT INTO public.display_settings (id, audio_enabled, reduced_motion, snowfall_enabled, tv_scene)
VALUES (1, FALSE, FALSE, TRUE, 'race')
ON CONFLICT (id) DO NOTHING;
