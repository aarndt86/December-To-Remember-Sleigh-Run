import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  evaluateAllChallenges,
} from '../shared/challenges.js';
import {
  formatCurrency,
  getChicagoDateString,
} from '../shared/formatting.js';
import {
  computeStandings,
  resolveScheduleStatus,
} from '../shared/scoring.js';
import type {
  AdventChallengeConfig,
  CompetitionMode,
  CompetitionSnapshot,
  DailyTotalConflict,
  DailyTotalRowInput,
  DisplayEventRecord,
  DisplayEventType,
  DisplaySettings,
  EntryType,
  LedgerEntryRecord,
  ManagerSessionUser,
  PrizeTierLevel,
  RepRecord,
  SellingDayRecord,
  TeamId,
  TeamRecord,
} from '../shared/types.js';
import type { RealtimeHub } from './sse.js';

export class HttpError extends Error {
  status: number;
  details?: Record<string, unknown>;

  constructor(status: number, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export interface CompetitionServiceOptions {
  clockFn?: () => Date;
}

export class CompetitionService {
  private db: DatabaseSync;
  private hub: RealtimeHub;
  private clockFn: () => Date;

  constructor(db: DatabaseSync, hub: RealtimeHub, options: CompetitionServiceOptions = {}) {
    this.db = db;
    this.hub = hub;
    this.clockFn = options.clockFn ?? (() => new Date());
  }

  public setClockFn(fn: () => Date): void {
    this.clockFn = fn;
  }

  private withTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure if already rolled back
      }
      throw err;
    }
  }

  private readTeams(): TeamRecord[] {
    const rows = this.db
      .prepare('SELECT id, name, short_name, sort_order FROM teams ORDER BY sort_order ASC')
      .all() as Array<{ id: TeamId; name: string; short_name: string; sort_order: number }>;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      shortName: r.short_name,
      sortOrder: r.sort_order,
    }));
  }

  private readReps(): RepRecord[] {
    const rows = this.db
      .prepare('SELECT id, team_id, display_name, sort_order FROM reps ORDER BY team_id ASC, sort_order ASC')
      .all() as Array<{ id: string; team_id: TeamId; display_name: string; sort_order: number }>;
    return rows.map((r) => ({
      id: r.id,
      teamId: r.team_id,
      displayName: r.display_name,
      sortOrder: r.sort_order,
    }));
  }

  private readSellingDays(): SellingDayRecord[] {
    const rows = this.db
      .prepare('SELECT day_number, selling_date FROM selling_days ORDER BY day_number ASC')
      .all() as Array<{ day_number: number; selling_date: string }>;
    return rows.map((r) => ({
      dayNumber: r.day_number,
      sellingDate: r.selling_date,
    }));
  }

  private readChallengeConfigs(): AdventChallengeConfig[] {
    const rows = this.db
      .prepare(
        `SELECT day_number, title, description, rule_type, target_value, secondary_value, daily_prize
         FROM advent_challenges ORDER BY day_number ASC`,
      )
      .all() as Array<{
      day_number: number;
      title: string;
      description: string;
      rule_type: AdventChallengeConfig['ruleType'];
      target_value: number;
      secondary_value: number | null;
      daily_prize: string;
    }>;
    return rows.map((r) => ({
      dayNumber: r.day_number,
      title: r.title,
      description: r.description,
      ruleType: r.rule_type,
      targetValue: r.target_value,
      secondaryValue: r.secondary_value,
      dailyPrize: r.daily_prize ?? '',
    }));
  }

  private readSettingsRow(): { settings: DisplaySettings; version: number } {
    const row = this.db
      .prepare(
        `SELECT audio_enabled, music_enabled, music_volume, reduced_motion, snowfall_enabled, tv_scene, tv_selected_door, demo_clock_date, state_version
         FROM display_settings WHERE id = 1`,
      )
      .get() as {
      audio_enabled: number;
      music_enabled: number;
      music_volume: number;
      reduced_motion: number;
      snowfall_enabled: number;
      tv_scene: DisplaySettings['tvScene'];
      tv_selected_door: number | null;
      demo_clock_date: string | null;
      state_version: number;
    };

    return {
      settings: {
        audioEnabled: Boolean(row.audio_enabled),
        musicEnabled: Boolean(row.music_enabled),
        musicVolume: typeof row.music_volume === 'number' ? row.music_volume : 0.35,
        reducedMotion: Boolean(row.reduced_motion),
        snowfallEnabled: Boolean(row.snowfall_enabled),
        tvScene: row.tv_scene,
        tvSelectedDoor: row.tv_selected_door,
        demoClockDate: row.demo_clock_date,
      },
      version: row.state_version,
    };
  }

  private bumpVersion(): number {
    this.db
      .prepare(
        `UPDATE display_settings
         SET state_version = state_version + 1,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = 1`,
      )
      .run();
    const row = this.db.prepare('SELECT state_version FROM display_settings WHERE id = 1').get() as {
      state_version: number;
    };
    return row.state_version;
  }

  private getLatestEventId(mode: CompetitionMode): number {
    const row = this.db
      .prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM display_events WHERE mode = ?')
      .get(mode) as { max_id: number };
    return row.max_id;
  }

  private insertDisplayEvent(
    mode: CompetitionMode,
    eventType: DisplayEventType,
    payload: Record<string, unknown>,
  ): DisplayEventRecord {
    const nowIso = new Date().toISOString();
    const info = this.db
      .prepare(
        'INSERT INTO display_events (mode, event_type, payload_json, created_at) VALUES (?, ?, ?, ?)',
      )
      .run(mode, eventType, JSON.stringify(payload), nowIso);

    return {
      id: Number(info.lastInsertRowid),
      mode,
      eventType,
      payload,
      createdAt: nowIso,
    };
  }

  private hasMilestone(mode: CompetitionMode, key: string): boolean {
    const row = this.db
      .prepare('SELECT 1 FROM milestone_awards WHERE mode = ? AND milestone_key = ?')
      .get(mode, key);
    return Boolean(row);
  }

  private recordMilestone(mode: CompetitionMode, key: string): boolean {
    if (this.hasMilestone(mode, key)) return false;
    this.db
      .prepare('INSERT INTO milestone_awards (mode, milestone_key) VALUES (?, ?)')
      .run(mode, key);
    return true;
  }

  private getRepDayTotalCents(mode: CompetitionMode, repId: string, sellingDay: number): number {
    const row = this.db
      .prepare(
        'SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger_entries WHERE mode = ? AND rep_id = ? AND selling_day = ?',
      )
      .get(mode, repId, sellingDay) as { total: number };
    return row.total;
  }

  private broadcastMode(mode: CompetitionMode, events: DisplayEventRecord[]): void {
    const pub = this.getSnapshot(mode, false);
    const priv = this.getSnapshot(mode, true);
    this.hub.broadcast(mode, pub, priv, events);
  }

  public getSnapshot(mode: CompetitionMode, includePrivateFutureDetails: boolean): CompetitionSnapshot {
    const teams = this.readTeams();
    const reps = this.readReps();
    const sellingDays = this.readSellingDays();
    const challengeConfigs = this.readChallengeConfigs();
    const { settings, version } = this.readSettingsRow();

    const realChicagoDate = getChicagoDateString(this.clockFn());
    const useSimulatedClock = mode === 'demo' && Boolean(settings.demoClockDate);
    const currentDate = useSimulatedClock && settings.demoClockDate ? settings.demoClockDate : realChicagoDate;

    const schedule = resolveScheduleStatus(sellingDays, currentDate, useSimulatedClock);

    const ledgerRows = this.db
      .prepare('SELECT rep_id, selling_day, amount_cents FROM ledger_entries WHERE mode = ?')
      .all(mode) as Array<{ rep_id: string; selling_day: number; amount_cents: number }>;

    const simpleLedger = ledgerRows.map((r) => ({
      repId: r.rep_id,
      sellingDay: r.selling_day,
      amountCents: r.amount_cents,
    }));

    const { teams: teamStandings, office } = computeStandings(
      teams,
      reps,
      simpleLedger,
      schedule.effectivePaceDay,
    );

    const challenges = evaluateAllChallenges(
      challengeConfigs,
      sellingDays,
      teamStandings,
      schedule,
      includePrivateFutureDetails,
    );

    const activeChallenge =
      schedule.referenceChallengeDay !== null
        ? challenges.find((c) => c.dayNumber === schedule.referenceChallengeDay) ?? null
        : null;

    // On public display, never expose private demo clock setting if live, keep settings clean
    const publicSettings: DisplaySettings = includePrivateFutureDetails
      ? settings
      : {
          ...settings,
          demoClockDate: mode === 'demo' ? settings.demoClockDate : null,
        };

    return {
      mode,
      generatedAt: new Date().toISOString(),
      latestEventId: this.getLatestEventId(mode),
      schedule,
      sellingDays,
      office,
      teams: teamStandings,
      challenges,
      activeChallenge,
      settings: publicSettings,
      version,
    };
  }

  public getEventsSince(mode: CompetitionMode, afterId: number): DisplayEventRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, mode, event_type, payload_json, created_at
         FROM display_events
         WHERE mode = ? AND id > ?
         ORDER BY id ASC
         LIMIT 100`,
      )
      .all(mode, afterId) as Array<{
      id: number;
      mode: CompetitionMode;
      event_type: DisplayEventType;
      payload_json: string;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      mode: r.mode,
      eventType: r.event_type,
      payload: JSON.parse(r.payload_json) as Record<string, unknown>,
      createdAt: r.created_at,
    }));
  }

  private detectAndEmitMilestoneEvents(
    mode: CompetitionMode,
    before: CompetitionSnapshot,
    after: CompetitionSnapshot,
  ): DisplayEventRecord[] {
    const emitted: DisplayEventRecord[] = [];

    // 1. Lead change
    if (
      before.office.leadTeamId !== after.office.leadTeamId &&
      after.office.leadTeamId !== null
    ) {
      const leadingTeam = after.teams.find((t) => t.id === after.office.leadTeamId);
      emitted.push(
        this.insertDisplayEvent(mode, 'lead_change', {
          leadTeamId: after.office.leadTeamId,
          leadTeamName: leadingTeam?.name ?? '',
          leadAmountCents: after.office.leadAmountCents,
          leadStatusText: after.office.leadStatusText,
        }),
      );
    }

    // 2. Team prize tier unlocks (if crossing multiple tiers in one save, celebrate highest newly reached tier + full package)
    for (const afterTeam of after.teams) {
      let highestNewTier: PrizeTierLevel = 0;
      for (let tier = 1; tier <= afterTeam.tierLevel; tier += 1) {
        const key = `${afterTeam.id}:tier_${tier}`;
        if (this.recordMilestone(mode, key)) {
          highestNewTier = tier as PrizeTierLevel;
        }
      }
      if (highestNewTier > 0) {
        const headline =
          highestNewTier === 1
            ? `${afterTeam.name} earned their December to Remember polos!`
            : highestNewTier === 2
              ? `${afterTeam.name} earned their backpacks!`
              : `${afterTeam.name} earned team night out!`;
        emitted.push(
          this.insertDisplayEvent(mode, 'team_tier_unlocked', {
            teamId: afterTeam.id,
            teamName: afterTeam.name,
            shortName: afterTeam.shortName,
            tierLevel: highestNewTier,
            headline,
            earnedItems: afterTeam.earnedItems,
            tierStatusText: afterTeam.tierStatusText,
            teamTotalCents: afterTeam.totalCents,
          }),
        );
      }
    }

    // 3. Individual $500K Club unlocks
    for (const afterTeam of after.teams) {
      for (const rep of afterTeam.reps) {
        if (rep.reached500k) {
          const key = `${rep.id}:500k`;
          if (this.recordMilestone(mode, key)) {
            emitted.push(
              this.insertDisplayEvent(mode, 'rep_500k_unlocked', {
                repId: rep.id,
                repName: rep.displayName,
                teamId: afterTeam.id,
                teamName: afterTeam.name,
                totalCents: rep.totalCents,
                headline: `${rep.displayName} joins Santa's $500K Club.`,
              }),
            );
          }
        }
      }
    }

    // 4. All 10 reps reach $500K
    if (after.office.all10Reps500k && this.recordMilestone(mode, 'office:all10_500k')) {
      emitted.push(
        this.insertDisplayEvent(mode, 'all_reps_500k_unlocked', {
          headline: "All 10 Branson reps joined Santa's $500K Club!",
        }),
      );
    }

    // 5. $5M office milestone
    if (after.office.reached5m && this.recordMilestone(mode, 'office:5m')) {
      emitted.push(
        this.insertDisplayEvent(mode, 'office_5m_unlocked', {
          officeTotalCents: after.office.totalCents,
          headline: 'Branson brought Santa home!',
        }),
      );
    }

    // 6. Active today's challenge completion
    if (
      after.schedule.phase === 'selling_day' &&
      after.activeChallenge &&
      after.activeChallenge.completed &&
      !(before.activeChallenge?.dayNumber === after.activeChallenge.dayNumber && before.activeChallenge.completed)
    ) {
      const key = `challenge:day_${after.activeChallenge.dayNumber}`;
      if (this.recordMilestone(mode, key)) {
        emitted.push(
          this.insertDisplayEvent(mode, 'challenge_completed', {
            dayNumber: after.activeChallenge.dayNumber,
            title: after.activeChallenge.title,
            headline: `${after.activeChallenge.title} complete!`,
            dailyPrize: after.activeChallenge.dailyPrize,
          }),
        );
      }
    }

    return emitted;
  }

  public addSale(params: {
    mode: CompetitionMode;
    repId: string;
    sellingDay: number;
    amountCents: number;
    note?: string;
    clientMutationId?: string;
    manager: ManagerSessionUser;
  }): { snapshot: CompetitionSnapshot; entryId: number; duplicate: boolean; events: DisplayEventRecord[] } {
    const { mode, repId, sellingDay, amountCents, note, clientMutationId, manager } = params;

    if (!Number.isInteger(amountCents) || amountCents <= 0) {
      throw new HttpError(400, 'Sale amount must be a positive dollar value.');
    }
    if (!Number.isInteger(sellingDay) || sellingDay < 1 || sellingDay > 22) {
      throw new HttpError(400, 'Selling day must be between 1 and 22.');
    }

    const result = this.withTransaction(() => {
      if (clientMutationId) {
        const existing = this.db
          .prepare('SELECT response_json FROM idempotency_keys WHERE mode = ? AND client_mutation_id = ?')
          .get(mode, clientMutationId) as { response_json: string } | undefined;
        if (existing) {
          const parsed = JSON.parse(existing.response_json) as { entryId: number };
          return {
            entryId: parsed.entryId,
            duplicate: true,
            events: [] as DisplayEventRecord[],
          };
        }
      }

      const repRow = this.db
        .prepare(
          `SELECT r.id, r.display_name, r.team_id, t.name AS team_name
           FROM reps r JOIN teams t ON t.id = r.team_id
           WHERE r.id = ?`,
        )
        .get(repId) as { id: string; display_name: string; team_id: TeamId; team_name: string } | undefined;

      if (!repRow) {
        throw new HttpError(404, 'Selected rep not found.');
      }

      const before = this.getSnapshot(mode, true);
      const nowIso = new Date().toISOString();

      const info = this.db
        .prepare(
          `INSERT INTO ledger_entries
            (mode, rep_id, selling_day, entry_type, amount_cents, client_mutation_id, manager_id, manager_name, note, created_at)
           VALUES (?, ?, ?, 'sale', ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          mode,
          repId,
          sellingDay,
          amountCents,
          clientMutationId ?? null,
          manager.id,
          manager.displayName,
          note?.trim() || null,
          nowIso,
        );

      const entryId = Number(info.lastInsertRowid);
      this.bumpVersion();

      const after = this.getSnapshot(mode, true);
      const afterTeam = after.teams.find((t) => t.id === repRow.team_id);
      const afterRep = afterTeam?.reps.find((r) => r.id === repRow.id);

      const events: DisplayEventRecord[] = [];
      events.push(
        this.insertDisplayEvent(mode, 'sale_added', {
          entryId,
          repId: repRow.id,
          repName: repRow.display_name,
          teamId: repRow.team_id,
          teamName: repRow.team_name,
          sellingDay,
          amountCents,
          newRepTotalCents: afterRep?.totalCents ?? 0,
          newTeamTotalCents: afterTeam?.totalCents ?? 0,
          headline: `${repRow.display_name} delivers ${formatCurrency(amountCents)} for ${repRow.team_name}!`,
        }),
      );

      events.push(...this.detectAndEmitMilestoneEvents(mode, before, after));

      if (clientMutationId) {
        this.db
          .prepare('INSERT INTO idempotency_keys (mode, client_mutation_id, response_json) VALUES (?, ?, ?)')
          .run(mode, clientMutationId, JSON.stringify({ entryId }));
      }

      return { entryId, duplicate: false, events };
    });

    if (!result.duplicate) {
      this.broadcastMode(mode, result.events);
    }

    return {
      snapshot: this.getSnapshot(mode, true),
      entryId: result.entryId,
      duplicate: result.duplicate,
      events: result.events,
    };
  }

  public setDailyTotalsBatch(params: {
    mode: CompetitionMode;
    sellingDay: number;
    rows: DailyTotalRowInput[];
    reason?: string;
    clientMutationId?: string;
    manager: ManagerSessionUser;
  }): {
    snapshot: CompetitionSnapshot;
    batchId: string | null;
    appliedCount: number;
    duplicate: boolean;
    events: DisplayEventRecord[];
  } {
    const { mode, sellingDay, rows, reason, clientMutationId, manager } = params;

    if (!Number.isInteger(sellingDay) || sellingDay < 1 || sellingDay > 22) {
      throw new HttpError(400, 'Selling day must be between 1 and 22.');
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new HttpError(400, 'No rep totals provided.');
    }

    const result = this.withTransaction(() => {
      if (clientMutationId) {
        const existing = this.db
          .prepare('SELECT response_json FROM idempotency_keys WHERE mode = ? AND client_mutation_id = ?')
          .get(mode, clientMutationId) as { response_json: string } | undefined;
        if (existing) {
          const parsed = JSON.parse(existing.response_json) as {
            batchId: string | null;
            appliedCount: number;
          };
          return {
            batchId: parsed.batchId,
            appliedCount: parsed.appliedCount,
            duplicate: true,
            events: [] as DisplayEventRecord[],
          };
        }
      }

      const repInfoRows = this.db
        .prepare(
          `SELECT r.id, r.display_name, r.team_id, t.name AS team_name
           FROM reps r JOIN teams t ON t.id = r.team_id`,
        )
        .all() as Array<{ id: string; display_name: string; team_id: TeamId; team_name: string }>;
      const repMap = new Map(repInfoRows.map((r) => [r.id, r]));

      const conflicts: DailyTotalConflict[] = [];
      const changes: Array<{
        repId: string;
        repName: string;
        teamId: TeamId;
        teamName: string;
        previousCents: number;
        newTotalCents: number;
        deltaCents: number;
      }> = [];

      for (const row of rows) {
        const rep = repMap.get(row.repId);
        if (!rep) {
          throw new HttpError(404, `Rep ${row.repId} not found.`);
        }
        if (!Number.isInteger(row.newDailyTotalCents) || row.newDailyTotalCents < 0) {
          throw new HttpError(400, `Daily total for ${rep.display_name} must be $0 or greater.`);
        }

        const actualCurrent = this.getRepDayTotalCents(mode, row.repId, sellingDay);
        if (actualCurrent !== row.expectedCurrentDayTotalCents) {
          conflicts.push({
            repId: row.repId,
            repName: rep.display_name,
            expectedCurrentDayTotalCents: row.expectedCurrentDayTotalCents,
            actualCurrentDayTotalCents: actualCurrent,
            requestedNewTotalCents: row.newDailyTotalCents,
            updatedDeltaCents: row.newDailyTotalCents - actualCurrent,
          });
        }

        const delta = row.newDailyTotalCents - actualCurrent;
        if (delta !== 0) {
          changes.push({
            repId: rep.id,
            repName: rep.display_name,
            teamId: rep.team_id,
            teamName: rep.team_name,
            previousCents: actualCurrent,
            newTotalCents: row.newDailyTotalCents,
            deltaCents: delta,
          });
        }
      }

      if (conflicts.length > 0) {
        throw new HttpError(
          409,
          'One or more reps received new volume while this sheet was open. Please review the refreshed differences before saving.',
          { conflictType: 'stale_daily_total', conflicts },
        );
      }

      const hasReduction = changes.some((c) => c.deltaCents < 0);
      if (hasReduction && (!reason || reason.trim().length < 2)) {
        throw new HttpError(400, 'A reason is required when reducing a rep daily total.');
      }

      if (changes.length === 0) {
        if (clientMutationId) {
          this.db
            .prepare('INSERT INTO idempotency_keys (mode, client_mutation_id, response_json) VALUES (?, ?, ?)')
            .run(mode, clientMutationId, JSON.stringify({ batchId: null, appliedCount: 0 }));
        }
        return { batchId: null, appliedCount: 0, duplicate: false, events: [] as DisplayEventRecord[] };
      }

      const before = this.getSnapshot(mode, true);
      const batchId = crypto.randomUUID();
      const nowIso = new Date().toISOString();

      const insertStmt = this.db.prepare(
        `INSERT INTO ledger_entries
          (mode, rep_id, selling_day, entry_type, amount_cents, target_daily_total_cents, batch_id, manager_id, manager_name, reason, created_at)
         VALUES (?, ?, ?, 'daily_total_adjustment', ?, ?, ?, ?, ?, ?, ?)`,
      );

      for (const ch of changes) {
        insertStmt.run(
          mode,
          ch.repId,
          sellingDay,
          ch.deltaCents,
          ch.newTotalCents,
          batchId,
          manager.id,
          manager.displayName,
          ch.deltaCents < 0 ? reason?.trim() || null : reason?.trim() || null,
          nowIso,
        );
      }

      this.bumpVersion();
      const after = this.getSnapshot(mode, true);

      const events: DisplayEventRecord[] = [];
      const netOfficeDelta = changes.reduce((acc, c) => acc + c.deltaCents, 0);

      if (changes.length === 1) {
        const c = changes[0];
        if (c.deltaCents > 0) {
          events.push(
            this.insertDisplayEvent(mode, 'daily_total_updated', {
              batchId,
              sellingDay,
              repId: c.repId,
              repName: c.repName,
              teamId: c.teamId,
              teamName: c.teamName,
              previousCents: c.previousCents,
              newTotalCents: c.newTotalCents,
              deltaCents: c.deltaCents,
              headline: `${c.repName}'s Day ${sellingDay} volume is now ${formatCurrency(c.newTotalCents)}.`,
            }),
          );
        } else {
          // Pure downward reduction acts as quiet update
          events.push(
            this.insertDisplayEvent(mode, 'correction_applied', {
              batchId,
              sellingDay,
              affectedRepIds: [c.repId],
            }),
          );
        }
      } else {
        const affectedTeamIds = [...new Set(changes.map((c) => c.teamId))];
        const teamLabel =
          affectedTeamIds.length === 1
            ? changes[0].teamName
            : 'Branson Sales Floor';
        if (netOfficeDelta > 0) {
          events.push(
            this.insertDisplayEvent(mode, 'daily_total_batch', {
              batchId,
              sellingDay,
              affectedRepIds: changes.map((c) => c.repId),
              affectedRepNames: changes.map((c) => c.repName),
              affectedTeamIds,
              netDeltaCents: netOfficeDelta,
              headline: `Day ${sellingDay} production updated for ${teamLabel} (${formatCurrency(netOfficeDelta, { showSign: true })})`,
              items: changes.map((c) => ({
                repId: c.repId,
                repName: c.repName,
                teamId: c.teamId,
                newTotalCents: c.newTotalCents,
                deltaCents: c.deltaCents,
              })),
            }),
          );
        } else {
          events.push(
            this.insertDisplayEvent(mode, 'correction_applied', {
              batchId,
              sellingDay,
              affectedRepIds: changes.map((c) => c.repId),
            }),
          );
        }
      }

      if (changes.some((c) => c.deltaCents > 0)) {
        events.push(...this.detectAndEmitMilestoneEvents(mode, before, after));
      }

      if (clientMutationId) {
        this.db
          .prepare('INSERT INTO idempotency_keys (mode, client_mutation_id, response_json) VALUES (?, ?, ?)')
          .run(mode, clientMutationId, JSON.stringify({ batchId, appliedCount: changes.length }));
      }

      return { batchId, appliedCount: changes.length, duplicate: false, events };
    });

    if (!result.duplicate && result.appliedCount > 0) {
      this.broadcastMode(mode, result.events);
    }

    return {
      snapshot: this.getSnapshot(mode, true),
      batchId: result.batchId,
      appliedCount: result.appliedCount,
      duplicate: result.duplicate,
      events: result.events,
    };
  }

  public correctOrRescindEntry(params: {
    mode: CompetitionMode;
    parentEntryId: number;
    action: 'correct' | 'rescind';
    newEffectiveAmountCents?: number;
    reason: string;
    allowNegativeDayTotal?: boolean;
    clientMutationId?: string;
    manager: ManagerSessionUser;
  }): { snapshot: CompetitionSnapshot; adjustmentEntryId: number; duplicate: boolean } {
    const {
      mode,
      parentEntryId,
      action,
      newEffectiveAmountCents,
      reason,
      allowNegativeDayTotal,
      clientMutationId,
      manager,
    } = params;

    if (!reason || reason.trim().length < 2) {
      throw new HttpError(400, 'Please enter a reason for this correction or rescission.');
    }

    const result = this.withTransaction(() => {
      if (clientMutationId) {
        const existing = this.db
          .prepare('SELECT response_json FROM idempotency_keys WHERE mode = ? AND client_mutation_id = ?')
          .get(mode, clientMutationId) as { response_json: string } | undefined;
        if (existing) {
          const parsed = JSON.parse(existing.response_json) as { adjustmentEntryId: number };
          return {
            adjustmentEntryId: parsed.adjustmentEntryId,
            duplicate: true,
            events: [] as DisplayEventRecord[],
          };
        }
      }

      const parent = this.db
        .prepare(
          `SELECT e.id, e.mode, e.rep_id, e.selling_day, e.entry_type, e.amount_cents, r.display_name AS rep_name
           FROM ledger_entries e
           JOIN reps r ON r.id = e.rep_id
           WHERE e.id = ? AND e.mode = ?`,
        )
        .get(parentEntryId, mode) as
        | {
            id: number;
            mode: CompetitionMode;
            rep_id: string;
            selling_day: number;
            entry_type: EntryType;
            amount_cents: number;
            rep_name: string;
          }
        | undefined;

      if (!parent) {
        throw new HttpError(404, 'Ledger entry not found.');
      }

      if (parent.entry_type !== 'sale' && parent.entry_type !== 'daily_total_adjustment') {
        throw new HttpError(400, 'Only original sale or daily-total entries can be corrected or rescinded.');
      }

      if (action === 'rescind' && parent.entry_type !== 'sale') {
        throw new HttpError(400, 'Only individual sale entries can be rescinded. Use Correct for daily-total adjustments.');
      }

      const childSumRow = this.db
        .prepare(
          'SELECT COALESCE(SUM(amount_cents), 0) AS sum_cents FROM ledger_entries WHERE mode = ? AND parent_entry_id = ?',
        )
        .get(mode, parent.id) as { sum_cents: number };

      const currentEffectiveCents = parent.amount_cents + childSumRow.sum_cents;

      let deltaCents: number;
      let newEntryType: EntryType;

      if (action === 'rescind') {
        if (currentEffectiveCents === 0) {
          throw new HttpError(400, 'This sale has already been fully rescinded.');
        }
        deltaCents = -currentEffectiveCents;
        newEntryType = 'sale_rescission';
      } else {
        if (newEffectiveAmountCents === undefined || !Number.isInteger(newEffectiveAmountCents)) {
          throw new HttpError(400, 'A valid corrected amount is required.');
        }
        if (parent.entry_type === 'sale' && newEffectiveAmountCents < 0) {
          throw new HttpError(400, 'Corrected sale amount cannot be negative.');
        }
        deltaCents = newEffectiveAmountCents - currentEffectiveCents;
        if (deltaCents === 0) {
          throw new HttpError(400, 'The corrected amount matches the current amount (no change).');
        }
        newEntryType = parent.entry_type === 'sale' ? 'sale_correction' : 'daily_total_correction';
      }

      const currentDayTotalCents = this.getRepDayTotalCents(mode, parent.rep_id, parent.selling_day);
      const projectedDayTotalCents = currentDayTotalCents + deltaCents;

      if (projectedDayTotalCents < 0 && !allowNegativeDayTotal) {
        throw new HttpError(
          409,
          `This ${action === 'rescind' ? 'rescission' : 'correction'} would make ${parent.rep_name}'s Day ${parent.selling_day} total negative (${formatCurrency(projectedDayTotalCents)}). Review the conflict before proceeding.`,
          {
            conflictType: 'negative_daily_total',
            repId: parent.rep_id,
            repName: parent.rep_name,
            sellingDay: parent.selling_day,
            currentDayTotalCents,
            deltaCents,
            projectedDayTotalCents,
          },
        );
      }

      const nowIso = new Date().toISOString();
      const info = this.db
        .prepare(
          `INSERT INTO ledger_entries
            (mode, rep_id, selling_day, entry_type, amount_cents, parent_entry_id, client_mutation_id, manager_id, manager_name, reason, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          mode,
          parent.rep_id,
          parent.selling_day,
          newEntryType,
          deltaCents,
          parent.id,
          clientMutationId ?? null,
          manager.id,
          manager.displayName,
          reason.trim(),
          nowIso,
        );

      const adjustmentEntryId = Number(info.lastInsertRowid);
      this.bumpVersion();

      // Corrections update TV numbers silently without announcing a new sale or replaying celebrations
      const evt = this.insertDisplayEvent(mode, 'correction_applied', {
        parentEntryId: parent.id,
        adjustmentEntryId,
        repId: parent.rep_id,
        sellingDay: parent.selling_day,
        deltaCents,
      });

      if (clientMutationId) {
        this.db
          .prepare('INSERT INTO idempotency_keys (mode, client_mutation_id, response_json) VALUES (?, ?, ?)')
          .run(mode, clientMutationId, JSON.stringify({ adjustmentEntryId }));
      }

      return { adjustmentEntryId, duplicate: false, events: [evt] };
    });

    if (!result.duplicate) {
      this.broadcastMode(mode, result.events);
    }

    return {
      snapshot: this.getSnapshot(mode, true),
      adjustmentEntryId: result.adjustmentEntryId,
      duplicate: result.duplicate,
    };
  }

  public getLedger(params: {
    mode: CompetitionMode;
    repId?: string;
    teamId?: TeamId;
    sellingDay?: number;
    entryType?: EntryType;
    search?: string;
  }): LedgerEntryRecord[] {
    const conditions: string[] = ['e.mode = ?'];
    const values: Array<string | number> = [params.mode];

    if (params.repId) {
      conditions.push('e.rep_id = ?');
      values.push(params.repId);
    }
    if (params.teamId) {
      conditions.push('r.team_id = ?');
      values.push(params.teamId);
    }
    if (params.sellingDay) {
      conditions.push('e.selling_day = ?');
      values.push(params.sellingDay);
    }
    if (params.entryType) {
      conditions.push('e.entry_type = ?');
      values.push(params.entryType);
    }
    if (params.search && params.search.trim()) {
      const q = `%${params.search.trim().toLowerCase()}%`;
      conditions.push(
        `(LOWER(r.display_name) LIKE ? OR LOWER(t.name) LIKE ? OR LOWER(COALESCE(e.reason, '')) LIKE ? OR LOWER(COALESCE(e.note, '')) LIKE ? OR LOWER(e.manager_name) LIKE ?)`,
      );
      values.push(q, q, q, q, q);
    }

    const rows = this.db
      .prepare(
        `SELECT
           e.id, e.mode, e.rep_id, r.team_id, r.display_name AS rep_name, t.name AS team_name,
           e.selling_day, e.entry_type, e.amount_cents, e.target_daily_total_cents,
           e.parent_entry_id, e.batch_id, e.client_mutation_id, e.manager_id,
           e.manager_name, e.reason, e.note, e.created_at
         FROM ledger_entries e
         JOIN reps r ON r.id = e.rep_id
         JOIN teams t ON t.id = r.team_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY e.created_at DESC, e.id DESC`,
      )
      .all(...values) as Array<{
      id: number;
      mode: CompetitionMode;
      rep_id: string;
      team_id: TeamId;
      rep_name: string;
      team_name: string;
      selling_day: number;
      entry_type: EntryType;
      amount_cents: number;
      target_daily_total_cents: number | null;
      parent_entry_id: number | null;
      batch_id: string | null;
      client_mutation_id: string | null;
      manager_id: string;
      manager_name: string;
      reason: string | null;
      note: string | null;
      created_at: string;
    }>;

    // Fetch all children for computing effective amounts accurately even under filters
    const allChildRows = this.db
      .prepare(
        `SELECT
           e.id, e.mode, e.rep_id, r.team_id, r.display_name AS rep_name, t.name AS team_name,
           e.selling_day, e.entry_type, e.amount_cents, e.target_daily_total_cents,
           e.parent_entry_id, e.batch_id, e.client_mutation_id, e.manager_id,
           e.manager_name, e.reason, e.note, e.created_at
         FROM ledger_entries e
         JOIN reps r ON r.id = e.rep_id
         JOIN teams t ON t.id = r.team_id
         WHERE e.mode = ? AND e.parent_entry_id IS NOT NULL
         ORDER BY e.created_at ASC, e.id ASC`,
      )
      .all(params.mode) as typeof rows;

    const childrenByParent = new Map<number, LedgerEntryRecord[]>();
    for (const c of allChildRows) {
      if (c.parent_entry_id === null) continue;
      const mapped: LedgerEntryRecord = {
        id: c.id,
        mode: c.mode,
        repId: c.rep_id,
        teamId: c.team_id,
        repName: c.rep_name,
        teamName: c.team_name,
        sellingDay: c.selling_day,
        entryType: c.entry_type,
        amountCents: c.amount_cents,
        targetDailyTotalCents: c.target_daily_total_cents,
        parentEntryId: c.parent_entry_id,
        batchId: c.batch_id,
        clientMutationId: c.client_mutation_id,
        managerId: c.manager_id,
        managerName: c.manager_name,
        reason: c.reason,
        note: c.note,
        createdAt: c.created_at,
      };
      const list = childrenByParent.get(c.parent_entry_id) ?? [];
      list.push(mapped);
      childrenByParent.set(c.parent_entry_id, list);
    }

    return rows.map((r) => {
      const children = childrenByParent.get(r.id) ?? [];
      const effectiveAmountCents =
        r.parent_entry_id === null
          ? r.amount_cents + children.reduce((acc, ch) => acc + ch.amountCents, 0)
          : undefined;
      return {
        id: r.id,
        mode: r.mode,
        repId: r.rep_id,
        teamId: r.team_id,
        repName: r.rep_name,
        teamName: r.team_name,
        sellingDay: r.selling_day,
        entryType: r.entry_type,
        amountCents: r.amount_cents,
        targetDailyTotalCents: r.target_daily_total_cents,
        parentEntryId: r.parent_entry_id,
        batchId: r.batch_id,
        clientMutationId: r.client_mutation_id,
        managerId: r.manager_id,
        managerName: r.manager_name,
        reason: r.reason,
        note: r.note,
        createdAt: r.created_at,
        effectiveAmountCents,
        childAdjustments: children.length > 0 ? children : undefined,
      };
    });
  }

  public exportLedgerCsv(mode: CompetitionMode): string {
    const entries = this.getLedger({ mode });
    const sellingDays = new Map(this.readSellingDays().map((d) => [d.dayNumber, d.sellingDate]));
    const headers = [
      'Entry ID',
      'Mode',
      'Timestamp (UTC)',
      'Selling Day',
      'Selling Date',
      'Team',
      'Rep ID',
      'Rep Name',
      'Entry Type',
      'Amount ($)',
      'Target Daily Total ($)',
      'Parent Entry ID',
      'Manager',
      'Reason',
      'Note',
    ];

    const escapeCsv = (val: string | number | null | undefined): string => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [headers.join(',')];
    for (const e of entries) {
      lines.push(
        [
          e.id,
          e.mode,
          e.createdAt,
          e.sellingDay,
          sellingDays.get(e.sellingDay) ?? '',
          e.teamName,
          e.repId,
          e.repName,
          e.entryType,
          (e.amountCents / 100).toFixed(2),
          e.targetDailyTotalCents !== null ? (e.targetDailyTotalCents / 100).toFixed(2) : '',
          e.parentEntryId ?? '',
          e.managerName,
          e.reason ?? '',
          e.note ?? '',
        ]
          .map(escapeCsv)
          .join(','),
      );
    }
    return lines.join('\r\n');
  }

  public updateSellingDays(days: SellingDayRecord[]): CompetitionSnapshot {
    if (!Array.isArray(days) || days.length !== 22) {
      throw new HttpError(400, 'Exactly 22 selling dates are required.');
    }

    const sorted = [...days].sort((a, b) => a.dayNumber - b.dayNumber);
    const seenDates = new Set<string>();
    for (let i = 0; i < 22; i += 1) {
      const d = sorted[i];
      if (d.dayNumber !== i + 1) {
        throw new HttpError(400, 'Selling days must be numbered 1 through 22.');
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.sellingDate)) {
        throw new HttpError(400, `Invalid date format for Day ${d.dayNumber}: ${d.sellingDate}`);
      }
      if (seenDates.has(d.sellingDate)) {
        throw new HttpError(400, `Duplicate date ${d.sellingDate} found in schedule.`);
      }
      if (i > 0 && d.sellingDate <= sorted[i - 1].sellingDate) {
        throw new HttpError(400, `Day ${d.dayNumber} (${d.sellingDate}) must be after Day ${i} (${sorted[i - 1].sellingDate}).`);
      }
      seenDates.add(d.sellingDate);
    }

    const events = this.withTransaction(() => {
      // Clear dates temporarily to avoid UNIQUE constraint collision during swap
      this.db.exec('DELETE FROM selling_days');
      const stmt = this.db.prepare('INSERT INTO selling_days (day_number, selling_date) VALUES (?, ?)');
      for (const d of sorted) {
        stmt.run(d.dayNumber, d.sellingDate);
      }
      this.bumpVersion();
      return {
        live: this.insertDisplayEvent('live', 'settings_updated', { scope: 'selling_days' }),
        demo: this.insertDisplayEvent('demo', 'settings_updated', { scope: 'selling_days' }),
      };
    });

    this.broadcastMode('live', [events.live]);
    this.broadcastMode('demo', [events.demo]);
    return this.getSnapshot('live', true);
  }

  public updateChallenge(
    dayNumber: number,
    patch: { title?: string; description?: string; dailyPrize?: string; targetValue?: number; secondaryValue?: number | null },
  ): AdventChallengeConfig {
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 22) {
      throw new HttpError(400, 'Challenge day must be between 1 and 22.');
    }

    const updated = this.withTransaction(() => {
      const existing = this.db
        .prepare(
          'SELECT day_number, title, description, rule_type, target_value, secondary_value, daily_prize FROM advent_challenges WHERE day_number = ?',
        )
        .get(dayNumber) as
        | {
            day_number: number;
            title: string;
            description: string;
            rule_type: AdventChallengeConfig['ruleType'];
            target_value: number;
            secondary_value: number | null;
            daily_prize: string;
          }
        | undefined;

      if (!existing) {
        throw new HttpError(404, 'Challenge not found.');
      }

      const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
      const nextDesc = patch.description !== undefined ? patch.description.trim() : existing.description;
      const nextPrize = patch.dailyPrize !== undefined ? patch.dailyPrize.trim() : existing.daily_prize;
      const nextTarget = patch.targetValue !== undefined ? patch.targetValue : existing.target_value;
      const nextSecondary =
        patch.secondaryValue !== undefined ? patch.secondaryValue : existing.secondary_value;

      if (!nextTitle) throw new HttpError(400, 'Challenge title cannot be empty.');
      if (!nextDesc) throw new HttpError(400, 'Challenge description cannot be empty.');
      if (!Number.isInteger(nextTarget) || nextTarget <= 0) {
        throw new HttpError(400, 'Target value must be a positive integer.');
      }

      this.db
        .prepare(
          `UPDATE advent_challenges
           SET title = ?, description = ?, daily_prize = ?, target_value = ?, secondary_value = ?
           WHERE day_number = ?`,
        )
        .run(nextTitle, nextDesc, nextPrize, nextTarget, nextSecondary, dayNumber);

      this.bumpVersion();
      const liveEvt = this.insertDisplayEvent('live', 'settings_updated', { scope: 'challenge', dayNumber });
      const demoEvt = this.insertDisplayEvent('demo', 'settings_updated', { scope: 'challenge', dayNumber });

      return {
        config: {
          dayNumber,
          title: nextTitle,
          description: nextDesc,
          ruleType: existing.rule_type,
          targetValue: nextTarget,
          secondaryValue: nextSecondary,
          dailyPrize: nextPrize,
        },
        liveEvt,
        demoEvt,
      };
    });

    this.broadcastMode('live', [updated.liveEvt]);
    this.broadcastMode('demo', [updated.demoEvt]);
    return updated.config;
  }

  public updateRepName(repId: string, displayName: string): RepRecord {
    const trimmed = displayName.trim();
    if (!trimmed || trimmed.length > 40) {
      throw new HttpError(400, 'Display name must be between 1 and 40 characters.');
    }

    const res = this.withTransaction(() => {
      const existing = this.db
        .prepare('SELECT id, team_id, sort_order FROM reps WHERE id = ?')
        .get(repId) as { id: string; team_id: TeamId; sort_order: number } | undefined;
      if (!existing) {
        throw new HttpError(404, 'Rep not found.');
      }

      this.db.prepare('UPDATE reps SET display_name = ? WHERE id = ?').run(trimmed, repId);
      this.bumpVersion();
      const liveEvt = this.insertDisplayEvent('live', 'settings_updated', { scope: 'roster', repId });
      const demoEvt = this.insertDisplayEvent('demo', 'settings_updated', { scope: 'roster', repId });
      return {
        rep: { id: existing.id, teamId: existing.team_id, displayName: trimmed, sortOrder: existing.sort_order },
        liveEvt,
        demoEvt,
      };
    });

    this.broadcastMode('live', [res.liveEvt]);
    this.broadcastMode('demo', [res.demoEvt]);
    return res.rep;
  }

  public updateSettings(patch: Partial<DisplaySettings>): DisplaySettings {
    const result = this.withTransaction(() => {
      const { settings: current } = this.readSettingsRow();
      const next: DisplaySettings = {
        audioEnabled: patch.audioEnabled !== undefined ? Boolean(patch.audioEnabled) : current.audioEnabled,
        musicEnabled: patch.musicEnabled !== undefined ? Boolean(patch.musicEnabled) : current.musicEnabled,
        musicVolume:
          patch.musicVolume !== undefined && Number.isFinite(Number(patch.musicVolume))
            ? Math.max(0.05, Math.min(1, Number(patch.musicVolume)))
            : current.musicVolume,
        reducedMotion: patch.reducedMotion !== undefined ? Boolean(patch.reducedMotion) : current.reducedMotion,
        snowfallEnabled: patch.snowfallEnabled !== undefined ? Boolean(patch.snowfallEnabled) : current.snowfallEnabled,
        tvScene: patch.tvScene !== undefined ? patch.tvScene : current.tvScene,
        tvSelectedDoor: patch.tvSelectedDoor !== undefined ? patch.tvSelectedDoor : current.tvSelectedDoor,
        demoClockDate: patch.demoClockDate !== undefined ? patch.demoClockDate : current.demoClockDate,
      };

      if (next.tvScene !== 'race' && next.tvScene !== 'calendar') {
        throw new HttpError(400, 'Invalid TV scene.');
      }
      if (next.demoClockDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(next.demoClockDate)) {
        throw new HttpError(400, 'Demo clock date must be YYYY-MM-DD or null.');
      }

      this.db
        .prepare(
          `UPDATE display_settings
           SET audio_enabled = ?, music_enabled = ?, music_volume = ?, reduced_motion = ?, snowfall_enabled = ?, tv_scene = ?, tv_selected_door = ?, demo_clock_date = ?,
               state_version = state_version + 1,
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = 1`,
        )
        .run(
          next.audioEnabled ? 1 : 0,
          next.musicEnabled ? 1 : 0,
          next.musicVolume,
          next.reducedMotion ? 1 : 0,
          next.snowfallEnabled ? 1 : 0,
          next.tvScene,
          next.tvSelectedDoor,
          next.demoClockDate,
        );

      const liveEvt = this.insertDisplayEvent('live', 'settings_updated', { scope: 'display' });
      const demoEvt = this.insertDisplayEvent('demo', 'settings_updated', { scope: 'display' });
      return { next, liveEvt, demoEvt };
    });

    this.broadcastMode('live', [result.liveEvt]);
    this.broadcastMode('demo', [result.demoEvt]);
    return result.next;
  }

  public resetDemo(): CompetitionSnapshot {
    const evt = this.withTransaction(() => {
      this.db.prepare("DELETE FROM ledger_entries WHERE mode = 'demo'").run();
      this.db.prepare("DELETE FROM idempotency_keys WHERE mode = 'demo'").run();
      this.db.prepare("DELETE FROM milestone_awards WHERE mode = 'demo'").run();
      this.db.prepare("DELETE FROM display_events WHERE mode = 'demo'").run();
      this.db.prepare('UPDATE display_settings SET demo_clock_date = NULL WHERE id = 1').run();
      this.bumpVersion();
      return this.insertDisplayEvent('demo', 'demo_reset', { scenario: 'zero' });
    });

    this.broadcastMode('demo', [evt]);
    return this.getSnapshot('demo', true);
  }

  public loadDemoScenario(
    scenario: 'tier_split_210_250' | 'near_tier_1_unlock' | 'day6_roll_call_demo',
    manager: ManagerSessionUser,
  ): CompetitionSnapshot {
    this.resetDemo();

    const sellingDays = this.readSellingDays();
    const day6Date = sellingDays.find((d) => d.dayNumber === 6)?.sellingDate ?? '2026-12-08';

    if (scenario === 'tier_split_210_250') {
      // Santa's Little Helpers (4 reps, $2.0M goal) = $1,700,000 (85% -> Tier 1 Polos, $100K to backpacks)
      // Snow Balls (6 reps, $3.0M goal) = $3,000,000 (100% -> Tier 3 Full Package)
      // Note: Carson is at $400K (< $500K) to demonstrate he still receives Snow Balls' Tier 3 package while not yet holding a gold $500K star!
      this.setDailyTotalsBatch({
        mode: 'demo',
        sellingDay: 11,
        manager,
        rows: [
          { repId: 'rep_brooke', newDailyTotalCents: 46_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_anne', newDailyTotalCents: 44_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_lulu', newDailyTotalCents: 42_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_aimee', newDailyTotalCents: 38_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_rob', newDailyTotalCents: 55_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_austin', newDailyTotalCents: 55_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_matt', newDailyTotalCents: 50_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_cronin', newDailyTotalCents: 50_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_gaines', newDailyTotalCents: 50_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_carson', newDailyTotalCents: 40_000_000, expectedCurrentDayTotalCents: 0 },
        ],
      });
    } else if (scenario === 'near_tier_1_unlock') {
      // Santa's Little Helpers at $1,580,000 (one $25K sale unlocks 80% / $1.6M Tier 1 Polos live!), Snow Balls at $2,350,000
      this.setDailyTotalsBatch({
        mode: 'demo',
        sellingDay: 10,
        manager,
        rows: [
          { repId: 'rep_brooke', newDailyTotalCents: 42_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_anne', newDailyTotalCents: 40_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_lulu', newDailyTotalCents: 38_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_aimee', newDailyTotalCents: 38_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_rob', newDailyTotalCents: 41_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_austin', newDailyTotalCents: 40_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_matt', newDailyTotalCents: 39_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_cronin', newDailyTotalCents: 39_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_gaines', newDailyTotalCents: 39_000_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_carson', newDailyTotalCents: 37_000_000, expectedCurrentDayTotalCents: 0 },
        ],
      });
    } else if (scenario === 'day6_roll_call_demo') {
      // Set demo test clock to Day 6 and populate 2 Santa's Little Helpers + 3 Snow Balls on Day 6
      this.updateSettings({ demoClockDate: day6Date });
      this.setDailyTotalsBatch({
        mode: 'demo',
        sellingDay: 6,
        manager,
        rows: [
          { repId: 'rep_brooke', newDailyTotalCents: 2_800_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_anne', newDailyTotalCents: 3_100_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_austin', newDailyTotalCents: 3_500_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_rob', newDailyTotalCents: 2_900_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_matt', newDailyTotalCents: 2_600_000, expectedCurrentDayTotalCents: 0 },
        ],
      });
    }

    return this.getSnapshot('demo', true);
  }
}
