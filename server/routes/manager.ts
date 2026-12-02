import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { CompetitionMode, EntryType, TeamId } from '../../shared/types.js';
import { createRequireManager, type AuthedRequest } from '../auth.js';
import { HttpError, type CompetitionService } from '../competition.js';
import type { RealtimeHub } from '../sse.js';

function parseMode(raw: unknown): CompetitionMode {
  return raw === 'demo' ? 'demo' : 'live';
}

export function createManagerRouter(
  db: DatabaseSync,
  service: CompetitionService,
  hub: RealtimeHub,
): Router {
  const router = Router();
  const requireManager = createRequireManager(db);

  router.use(requireManager);

  const handleError = (err: unknown, res: import('express').Response) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, ...err.details });
      return;
    }
    console.error('[manager-api]', err);
    res.status(500).json({ error: 'Unexpected server error.' });
  };

  router.get('/state', (req, res) => {
    try {
      const mode = parseMode(req.query.mode);
      res.json(service.getSnapshot(mode, true));
    } catch (err) {
      handleError(err, res);
    }
  });

  router.get('/stream', (req, res) => {
    const mode = parseMode(req.query.mode);
    const snapshot = service.getSnapshot(mode, true);
    hub.subscribe(mode, true, res, snapshot);
  });

  router.post('/sales', (req: AuthedRequest, res) => {
    try {
      const mode = parseMode(req.body?.mode);
      const { repId, sellingDay, amountCents, note, clientMutationId } = req.body ?? {};
      const result = service.addSale({
        mode,
        repId: String(repId ?? ''),
        sellingDay: Number(sellingDay),
        amountCents: Number(amountCents),
        note: typeof note === 'string' ? note : undefined,
        clientMutationId: typeof clientMutationId === 'string' ? clientMutationId : undefined,
        manager: req.manager!,
      });
      res.status(result.duplicate ? 200 : 201).json(result);
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/daily-totals', (req: AuthedRequest, res) => {
    try {
      const mode = parseMode(req.body?.mode);
      const { sellingDay, rows, reason, clientMutationId } = req.body ?? {};
      const result = service.setDailyTotalsBatch({
        mode,
        sellingDay: Number(sellingDay),
        rows: Array.isArray(rows) ? rows : [],
        reason: typeof reason === 'string' ? reason : undefined,
        clientMutationId: typeof clientMutationId === 'string' ? clientMutationId : undefined,
        manager: req.manager!,
      });
      res.status(result.duplicate ? 200 : 201).json(result);
    } catch (err) {
      handleError(err, res);
    }
  });

  router.get('/ledger', (req, res) => {
    try {
      const mode = parseMode(req.query.mode);
      const repId = typeof req.query.repId === 'string' && req.query.repId ? req.query.repId : undefined;
      const teamId =
        req.query.teamId === 'team_rudolph' || req.query.teamId === 'team_blitzen'
          ? (req.query.teamId as TeamId)
          : undefined;
      const sellingDay = req.query.sellingDay ? Number(req.query.sellingDay) : undefined;
      const entryType =
        typeof req.query.entryType === 'string' && req.query.entryType
          ? (req.query.entryType as EntryType)
          : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;

      const entries = service.getLedger({ mode, repId, teamId, sellingDay, entryType, search });
      res.json({ entries });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/ledger/:id/adjust', (req: AuthedRequest, res) => {
    try {
      const parentEntryId = Number(req.params.id);
      const mode = parseMode(req.body?.mode);
      const action = req.body?.action === 'rescind' ? 'rescind' : 'correct';
      const newEffectiveAmountCents =
        req.body?.newEffectiveAmountCents !== undefined && req.body?.newEffectiveAmountCents !== null
          ? Number(req.body.newEffectiveAmountCents)
          : undefined;
      const reason = String(req.body?.reason ?? '');
      const allowNegativeDayTotal = Boolean(req.body?.allowNegativeDayTotal);
      const clientMutationId =
        typeof req.body?.clientMutationId === 'string' ? req.body.clientMutationId : undefined;

      const result = service.correctOrRescindEntry({
        mode,
        parentEntryId,
        action,
        newEffectiveAmountCents,
        reason,
        allowNegativeDayTotal,
        clientMutationId,
        manager: req.manager!,
      });
      res.status(result.duplicate ? 200 : 201).json(result);
    } catch (err) {
      handleError(err, res);
    }
  });

  router.get('/export.csv', (req, res) => {
    try {
      const mode = parseMode(req.query.mode);
      const csv = service.exportLedgerCsv(mode);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="sleigh-run-${mode}-ledger.csv"`,
      );
      res.send(csv);
    } catch (err) {
      handleError(err, res);
    }
  });

  router.put('/selling-days', (req, res) => {
    try {
      const days = req.body?.sellingDays;
      const snapshot = service.updateSellingDays(days);
      res.json({ snapshot });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.put('/challenges/:dayNumber', (req, res) => {
    try {
      const dayNumber = Number(req.params.dayNumber);
      const updated = service.updateChallenge(dayNumber, {
        title: req.body?.title,
        description: req.body?.description,
        dailyPrize: req.body?.dailyPrize,
        targetValue: req.body?.targetValue !== undefined ? Number(req.body.targetValue) : undefined,
        secondaryValue:
          req.body?.secondaryValue !== undefined
            ? req.body.secondaryValue === null
              ? null
              : Number(req.body.secondaryValue)
            : undefined,
      });
      res.json({ challenge: updated });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.put('/reps/:repId', (req, res) => {
    try {
      const repId = String(req.params.repId ?? '');
      const displayName = String(req.body?.displayName ?? '');
      const rep = service.updateRepName(repId, displayName);
      res.json({ rep });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.put('/settings', (req, res) => {
    try {
      const settings = service.updateSettings(req.body ?? {});
      res.json({ settings });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/demo/reset', (_req, res) => {
    try {
      const snapshot = service.resetDemo();
      res.json({ snapshot });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/demo/scenario', (req: AuthedRequest, res) => {
    try {
      const scenario = req.body?.scenario;
      if (
        scenario !== 'tier_split_210_250' &&
        scenario !== 'near_tier_1_unlock' &&
        scenario !== 'day6_roll_call_demo'
      ) {
        res.status(400).json({ error: 'Invalid demo scenario.' });
        return;
      }
      const snapshot = service.loadDemoScenario(scenario, req.manager!);
      res.json({ snapshot });
    } catch (err) {
      handleError(err, res);
    }
  });

  return router;
}
