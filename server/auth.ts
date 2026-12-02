import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { ManagerSessionUser } from '../shared/types.js';
import { verifyPassword } from './db.js';

export const SESSION_COOKIE_NAME = 'sleigh_run_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET ?? 'branson-sleigh-run-local-dev-secret';
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export interface AuthedRequest extends Request {
  manager?: ManagerSessionUser;
}

export function authenticateManager(
  db: DatabaseSync,
  username: string,
  password: string,
): { user: ManagerSessionUser; token: string; expiresAt: string } | null {
  const normalized = username.trim().toLowerCase();
  const row = db
    .prepare('SELECT id, username, display_name, password_hash FROM managers WHERE username = ?')
    .get(normalized) as
    | { id: string; username: string; display_name: string; password_hash: string }
    | undefined;

  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  db.prepare(
    'INSERT INTO manager_sessions (token_hash, manager_id, expires_at) VALUES (?, ?, ?)',
  ).run(tokenHash, row.id, expiresAt);

  return {
    user: {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
    },
    token,
    expiresAt,
  };
}

export function resolveSessionUser(db: DatabaseSync, token: string | undefined): ManagerSessionUser | null {
  if (!token || typeof token !== 'string') return null;
  const tokenHash = hashSessionToken(token);
  const nowIso = new Date().toISOString();

  const row = db
    .prepare(
      `SELECT m.id, m.username, m.display_name, s.expires_at
       FROM manager_sessions s
       JOIN managers m ON m.id = s.manager_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash) as
    | { id: string; username: string; display_name: string; expires_at: string }
    | undefined;

  if (!row) return null;
  if (row.expires_at <= nowIso) {
    db.prepare('DELETE FROM manager_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
  };
}

export function revokeSession(db: DatabaseSync, token: string | undefined): void {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  db.prepare('DELETE FROM manager_sessions WHERE token_hash = ?').run(tokenHash);
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

export function createRequireManager(db: DatabaseSync) {
  return function requireManager(req: AuthedRequest, res: Response, next: NextFunction): void {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const user = resolveSessionUser(db, token);
    if (!user) {
      res.status(401).json({ error: 'Manager sign-in required.' });
      return;
    }
    req.manager = user;
    next();
  };
}
