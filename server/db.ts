import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface DatabaseInitOptions {
  dbPath?: string;
  projectRoot?: string;
  defaultManagerUsername?: string;
  defaultManagerPassword?: string;
  defaultManagerDisplayName?: string;
}

export function initDatabase(options: DatabaseInitOptions = {}): DatabaseSync {
  const projectRoot = options.projectRoot ?? process.cwd();
  const dbPath =
    options.dbPath ??
    process.env.DB_PATH ??
    path.join(projectRoot, 'data', 'sleigh-run.sqlite');

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  // Run SQL migrations in order
  const migrationsDir = path.join(projectRoot, 'db', 'migrations');
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  const appliedRows = db.prepare('SELECT id FROM schema_migrations').all() as Array<{ id: string }>;
  const applied = new Set(appliedRows.map((r) => r.id));

  for (const file of migrationFiles) {
    if (!applied.has(file)) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (id) VALUES (?)').run(file);
    }
  }

  // Run idempotent SQL seeds
  const seedsDir = path.join(projectRoot, 'db', 'seeds');
  if (fs.existsSync(seedsDir)) {
    const seedFiles = fs
      .readdirSync(seedsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    for (const file of seedFiles) {
      const sql = fs.readFileSync(path.join(seedsDir, file), 'utf8');
      db.exec(sql);
    }
  }

  // Ensure primary manager account exists and stays in sync with configured credentials
  const username = (options.defaultManagerUsername ?? process.env.MANAGER_USERNAME ?? 'manager').trim().toLowerCase();
  const password = options.defaultManagerPassword ?? process.env.MANAGER_PASSWORD ?? 'change-me-in-env';
  const displayName = options.defaultManagerDisplayName ?? process.env.MANAGER_DISPLAY_NAME ?? 'Branson Sales Manager';

  const existingPrimary = db
    .prepare('SELECT id, username, display_name, password_hash FROM managers WHERE id = ?')
    .get('mgr_primary') as
    | { id: string; username: string; display_name: string; password_hash: string }
    | undefined;

  if (!existingPrimary) {
    db.prepare(
      'INSERT INTO managers (id, username, display_name, password_hash) VALUES (?, ?, ?, ?)',
    ).run('mgr_primary', username, displayName, hashPassword(password));
  } else if (
    existingPrimary.username !== username ||
    existingPrimary.display_name !== displayName ||
    !verifyPassword(password, existingPrimary.password_hash)
  ) {
    db.prepare(
      'UPDATE managers SET username = ?, display_name = ?, password_hash = ? WHERE id = ?',
    ).run(username, displayName, hashPassword(password), 'mgr_primary');
    db.prepare('DELETE FROM manager_sessions WHERE manager_id = ?').run('mgr_primary');
  }

  return db;
}
