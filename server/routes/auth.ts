import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  authenticateManager,
  clearSessionCookie,
  resolveSessionUser,
  revokeSession,
  SESSION_COOKIE_NAME,
  setSessionCookie,
} from '../auth.js';

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/me', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const user = resolveSessionUser(db, token);
    res.json({ user });
  });

  router.post('/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const auth = authenticateManager(db, username, password);
    if (!auth) {
      res.status(401).json({ error: 'Invalid manager credentials.' });
      return;
    }

    setSessionCookie(res, auth.token);
    res.json({ user: auth.user });
  });

  router.post('/logout', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    revokeSession(db, token);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  return router;
}
