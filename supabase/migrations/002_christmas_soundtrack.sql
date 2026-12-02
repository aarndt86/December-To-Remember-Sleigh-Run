-- Migration 002: Add Christmas Soundtrack settings (Postgres / Supabase parity)

ALTER TABLE public.display_settings
  ADD COLUMN IF NOT EXISTS music_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS music_volume REAL NOT NULL DEFAULT 0.35;
