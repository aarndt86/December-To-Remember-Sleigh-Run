-- Migration 002: Add Christmas Soundtrack settings to display_settings (non-destructive)

ALTER TABLE display_settings ADD COLUMN music_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE display_settings ADD COLUMN music_volume REAL NOT NULL DEFAULT 0.35;
