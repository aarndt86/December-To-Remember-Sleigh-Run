import { Router } from 'express';
import type { CompetitionMode } from '../../shared/types.js';
import type { CompetitionService } from '../competition.js';
import type { RealtimeHub } from '../sse.js';

function parseMode(raw: unknown): CompetitionMode {
  return raw === 'demo' ? 'demo' : 'live';
}

export function createDisplayRouter(service: CompetitionService, hub: RealtimeHub): Router {
  const router = Router();

  // Strictly read-only public state for /tv — future door details/prizes & manager metadata are stripped
  router.get('/state', (req, res) => {
    const mode = parseMode(req.query.mode);
    const snapshot = service.getSnapshot(mode, false);
    res.json(snapshot);
  });

  router.get('/events', (req, res) => {
    const mode = parseMode(req.query.mode);
    const afterId = Math.max(0, Number.parseInt(String(req.query.afterId ?? '0'), 10) || 0);
    const events = service.getEventsSince(mode, afterId);
    res.json({ events });
  });

  router.get('/stream', (req, res) => {
    const mode = parseMode(req.query.mode);
    const snapshot = service.getSnapshot(mode, false);
    hub.subscribe(mode, false, res, snapshot);
  });

  return router;
}
