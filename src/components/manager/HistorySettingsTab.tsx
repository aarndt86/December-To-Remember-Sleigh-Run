import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FlaskConical,
  RotateCcw,
  Save,
  Search,
  Undo2,
  Users,
} from 'lucide-react';
import { INITIAL_SELLING_DAYS } from '../../../shared/constants';
import {
  formatChicagoTimestamp,
  formatCurrency,
  formatSellingDate,
  parseDollarInputToCents,
} from '../../../shared/formatting';
import type {
  CompetitionMode,
  CompetitionSnapshot,
  EntryType,
  LedgerEntryRecord,
  SellingDayRecord,
  TeamId,
} from '../../../shared/types';
import { api, ApiError, createMutationId } from '../../lib/api';
import { GoldStockingStarSvg } from '../svg/BroadcastArt';

interface HistorySettingsTabProps {
  snapshot: CompetitionSnapshot;
  mode: CompetitionMode;
  onModeChange: (mode: CompetitionMode) => void;
  onSnapshotUpdated: (snap: CompetitionSnapshot) => void;
  onRefresh: () => void;
}

const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  sale: 'Individual Sale',
  daily_total_adjustment: 'Daily Total',
  sale_correction: 'Sale Correction',
  sale_rescission: 'Rescission',
  daily_total_correction: 'Daily Total Correction',
};

export const HistorySettingsTab: React.FC<HistorySettingsTabProps> = ({
  snapshot,
  mode,
  onModeChange,
  onSnapshotUpdated,
  onRefresh,
}) => {
  // Ledger search & filters
  const [ledger, setLedger] = useState<LedgerEntryRecord[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [search, setSearch] = useState('');
  const [filterTeam, setFilterTeam] = useState<TeamId | ''>('');
  const [filterRep, setFilterRep] = useState('');
  const [filterDay, setFilterDay] = useState<number | ''>('');
  const [filterType, setFilterType] = useState<EntryType | ''>('');

  const loadLedger = useCallback(async () => {
    setLoadingLedger(true);
    try {
      const res = await api.getLedger({
        mode,
        search: search || undefined,
        teamId: filterTeam || undefined,
        repId: filterRep || undefined,
        sellingDay: filterDay || undefined,
        entryType: filterType || undefined,
      });
      setLedger(res.entries);
    } finally {
      setLoadingLedger(false);
    }
  }, [mode, search, filterTeam, filterRep, filterDay, filterType]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger, snapshot.version]);

  // Correction / Rescission Modal state
  const [adjustModal, setAdjustModal] = useState<{
    entry: LedgerEntryRecord;
    action: 'correct' | 'rescind';
  } | null>(null);
  const [adjustAmountRaw, setAdjustAmountRaw] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustMutationId, setAdjustMutationId] = useState('');
  const [adjustSaving, setAdjustSaving] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [negativeConflict, setNegativeConflict] = useState<{
    repName: string;
    sellingDay: number;
    currentDayTotalCents: number;
    deltaCents: number;
    projectedDayTotalCents: number;
  } | null>(null);

  const openAdjustModal = (entry: LedgerEntryRecord, action: 'correct' | 'rescind') => {
    setAdjustModal({ entry, action });
    const eff = entry.effectiveAmountCents ?? entry.amountCents;
    setAdjustAmountRaw(action === 'correct' ? String(eff / 100) : '0');
    setAdjustReason('');
    setAdjustMutationId(createMutationId());
    setAdjustError(null);
    setNegativeConflict(null);
  };

  const computeAdjustNetChange = (): number | null => {
    if (!adjustModal) return null;
    const eff = adjustModal.entry.effectiveAmountCents ?? adjustModal.entry.amountCents;
    if (adjustModal.action === 'rescind') return -eff;
    const parsed = parseDollarInputToCents(adjustAmountRaw);
    if (parsed === null) return null;
    return parsed - eff;
  };

  const submitAdjustment = async (allowNegativeDayTotal = false) => {
    if (!adjustModal) return;
    if (adjustReason.trim().length < 2) {
      setAdjustError('Please enter a reason for this adjustment.');
      return;
    }

    let newEffectiveAmountCents: number | undefined;
    if (adjustModal.action === 'correct') {
      const parsed = parseDollarInputToCents(adjustAmountRaw);
      if (parsed === null) {
        setAdjustError('Enter a valid dollar amount.');
        return;
      }
      newEffectiveAmountCents = parsed;
    }

    setAdjustSaving(true);
    setAdjustError(null);

    try {
      const res = await api.adjustLedgerEntry(adjustModal.entry.id, {
        mode,
        action: adjustModal.action,
        newEffectiveAmountCents,
        reason: adjustReason.trim(),
        allowNegativeDayTotal,
        clientMutationId: adjustMutationId,
      });
      onSnapshotUpdated(res.snapshot);
      setAdjustModal(null);
      setNegativeConflict(null);
      loadLedger();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data.conflictType === 'negative_daily_total') {
        setNegativeConflict({
          repName: String(err.data.repName ?? ''),
          sellingDay: Number(err.data.sellingDay ?? 1),
          currentDayTotalCents: Number(err.data.currentDayTotalCents ?? 0),
          deltaCents: Number(err.data.deltaCents ?? 0),
          projectedDayTotalCents: Number(err.data.projectedDayTotalCents ?? 0),
        });
        setAdjustMutationId(createMutationId());
      } else {
        setAdjustError(err instanceof ApiError ? err.message : 'Unable to save adjustment.');
      }
    } finally {
      setAdjustSaving(false);
    }
  };

  // 22 Selling Dates editor
  const [dateDrafts, setDateDrafts] = useState<SellingDayRecord[]>(snapshot.sellingDays);
  const [dateSaving, setDateSaving] = useState(false);
  const [dateMsg, setDateMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setDateDrafts(snapshot.sellingDays);
  }, [snapshot.sellingDays]);

  const handleSaveDates = async () => {
    setDateSaving(true);
    setDateMsg(null);
    try {
      await api.updateSellingDays(dateDrafts);
      onRefresh();
      setDateMsg({ kind: 'ok', text: 'Saved all 22 selling dates (America/Chicago).' });
    } catch (err) {
      setDateMsg({ kind: 'err', text: err instanceof ApiError ? err.message : 'Unable to save selling dates.' });
    } finally {
      setDateSaving(false);
    }
  };

  // Roster display names editor
  const allReps = snapshot.teams.flatMap((t) => t.reps.map((r) => ({ ...r, teamName: t.name })));
  const [repNameDrafts, setRepNameDrafts] = useState<Record<string, string>>({});
  const [repMsg, setRepMsg] = useState<string | null>(null);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const r of allReps) map[r.id] = r.displayName;
    setRepNameDrafts(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.version]);

  const handleSaveRepName = async (repId: string) => {
    const name = (repNameDrafts[repId] ?? '').trim();
    if (!name) return;
    await api.updateRepName(repId, name);
    setRepMsg(`Updated display name to "${name}" (permanent ID ${repId} & full history preserved).`);
    onRefresh();
  };

  // Demo controls & test clock
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoMsg, setDemoMsg] = useState<string | null>(null);
  const [demoClockInput, setDemoClockInput] = useState(snapshot.settings.demoClockDate ?? '');

  useEffect(() => {
    setDemoClockInput(snapshot.settings.demoClockDate ?? '');
  }, [snapshot.settings.demoClockDate]);

  const runDemoAction = async (fn: () => Promise<void>, successText: string, skipRefresh = false) => {
    setDemoBusy(true);
    setDemoMsg(null);
    try {
      await fn();
      setDemoMsg(successText);
      if (!skipRefresh) onRefresh();
    } catch (err) {
      setDemoMsg(err instanceof ApiError ? err.message : 'Demo action failed.');
    } finally {
      setDemoBusy(false);
    }
  };

  const netChangePreview = computeAdjustNetChange();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* =========================================
          1. FINAL PRIZE SUMMARY
         ========================================= */}
      <section className="card card-gold">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={20} color="#FFE07D" />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
              Team Prize Summary ({mode === 'live' ? 'Live Competition' : 'Demo Mode'})
            </h2>
          </div>
          <a
            href={`/api/manager/export.csv?mode=${mode}`}
            className="btn btn-ghost"
            download={`sleigh-run-${mode}-ledger.csv`}
          >
            <Download size={15} />
            Export Ledger CSV
          </a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 14 }}>
          {snapshot.teams.map((team) => (
            <div
              key={team.id}
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'rgba(6, 19, 30, 0.72)',
                border: `1.5px solid ${team.id === 'team_rudolph' ? 'rgba(230, 57, 86, 0.5)' : 'rgba(31, 138, 98, 0.55)'}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontWeight: 900, fontSize: 17 }}>{team.name}</span>
                <span className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: '#FFE07D' }}>
                  {formatCurrency(team.totalCents)}
                </span>
              </div>
              <div style={{ fontWeight: 800, color: 'var(--ice-bright)', fontSize: 13.5, marginTop: 4 }}>
                {team.tierLabel} · {team.tierStatusText}
              </div>

              <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--text-muted)' }}>
                <strong>Qualifying Package (All {team.reps.length} Team Members):</strong>{' '}
                {team.earnedItems.length > 0
                  ? team.earnedItems.join(' + ')
                  : `None earned yet (${formatCurrency(Math.round(team.goalCents * 0.8))} unlocks Tier 1 Polos)`}
              </div>

              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {team.reps.map((r) => (
                  <div
                    key={r.id}
                    className="tabular-nums"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 13,
                      padding: '4px 8px',
                      borderRadius: 6,
                      background: 'rgba(255, 255, 255, 0.04)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
                      {r.displayName}
                      {r.reached500k && <GoldStockingStarSvg size={16} lit />}
                    </span>
                    <span>
                      {formatCurrency(r.totalCents)}{' '}
                      <span style={{ color: 'var(--text-dim)', fontSize: 11.5 }}>
                        {r.reached500k ? '($500K Club)' : ''}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================
          2. SEARCHABLE LEDGER & CORRECTIONS
         ========================================= */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
            Sales &amp; Adjustment Ledger ({ledger.length} entries)
          </h2>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Original records are preserved. Corrections &amp; rescissions append signed adjustments.
          </span>
        </div>

        {/* Filters */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 14 }}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
            <input
              className="input"
              placeholder="Search rep, reason, note…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: 32, fontSize: 13.5 }}
            />
          </div>

          <select className="select" value={filterTeam} onChange={(e) => setFilterTeam(e.target.value as TeamId | '')}>
            <option value="">All Teams</option>
            <option value="team_rudolph">Santa&apos;s Little Helpers</option>
            <option value="team_blitzen">Snow Balls</option>
          </select>

          <select className="select" value={filterRep} onChange={(e) => setFilterRep(e.target.value)}>
            <option value="">All 10 Reps</option>
            {allReps.map((r) => (
              <option key={r.id} value={r.id}>
                {r.displayName} ({r.teamName})
              </option>
            ))}
          </select>

          <select
            className="select"
            value={filterDay}
            onChange={(e) => setFilterDay(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">All 22 Days</option>
            {snapshot.sellingDays.map((d) => (
              <option key={d.dayNumber} value={d.dayNumber}>
                Day {d.dayNumber} ({formatSellingDate(d.sellingDate, 'short')})
              </option>
            ))}
          </select>

          <select className="select" value={filterType} onChange={(e) => setFilterType(e.target.value as EntryType | '')}>
            <option value="">All Entry Types</option>
            <option value="sale">Individual Sale</option>
            <option value="daily_total_adjustment">Daily Total</option>
            <option value="sale_correction">Sale Correction</option>
            <option value="sale_rescission">Rescission</option>
            <option value="daily_total_correction">Daily Total Correction</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Day</th>
                <th>Rep / Team</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Manager &amp; Time</th>
                <th>Reason / Note</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loadingLedger && ledger.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                    Loading ledger…
                  </td>
                </tr>
              ) : ledger.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                    No entries recorded in {mode} mode yet.
                  </td>
                </tr>
              ) : (
                ledger.map((e) => {
                  const canAdjust = e.entryType === 'sale' || e.entryType === 'daily_total_adjustment';
                  const effective = e.effectiveAmountCents ?? e.amountCents;
                  const hasChildren = Boolean(e.childAdjustments && e.childAdjustments.length > 0);

                  return (
                    <tr key={e.id}>
                      <td className="tabular-nums" style={{ color: 'var(--text-dim)', fontSize: 12.5 }}>
                        #{e.id}
                        {e.parentEntryId ? <div style={{ fontSize: 11 }}>↳ #{e.parentEntryId}</div> : null}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>Day {e.sellingDay}</td>
                      <td>
                        <div style={{ fontWeight: 800 }}>{e.repName}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{e.teamName}</div>
                      </td>
                      <td>
                        <span className={`badge ${e.entryType === 'sale_rescission' ? 'badge-rudolph' : 'badge-ice'}`}>
                          {ENTRY_TYPE_LABELS[e.entryType]}
                        </span>
                      </td>
                      <td className="tabular-nums" style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
                        <span style={{ color: e.amountCents < 0 ? '#FCA5A5' : '#86EFAC' }}>
                          {formatCurrency(e.amountCents, { showSign: e.parentEntryId !== null || e.entryType === 'daily_total_adjustment' })}
                        </span>
                        {e.targetDailyTotalCents !== null && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            Set day to {formatCurrency(e.targetDailyTotalCents)}
                          </div>
                        )}
                        {hasChildren && (
                          <div style={{ fontSize: 11, color: 'var(--gold-bright)' }}>
                            Net after adj: {formatCurrency(effective)}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <div style={{ fontWeight: 700 }}>{e.managerName}</div>
                        <div style={{ color: 'var(--text-dim)' }}>{formatChicagoTimestamp(e.createdAt)}</div>
                      </td>
                      <td style={{ fontSize: 12.5, maxWidth: 220 }}>
                        {e.reason && <div style={{ color: '#FDE68A' }}>{e.reason}</div>}
                        {e.note && <div style={{ color: 'var(--text-muted)' }}>{e.note}</div>}
                        {!e.reason && !e.note && <span style={{ color: 'var(--text-dim)' }}>—</span>}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {canAdjust && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: '5px 9px', fontSize: 12 }}
                              onClick={() => openAdjustModal(e, 'correct')}
                            >
                              <Edit3 size={13} />
                              Correct
                            </button>
                            {e.entryType === 'sale' && effective > 0 && (
                              <button
                                type="button"
                                className="btn btn-danger"
                                style={{ padding: '5px 9px', fontSize: 12 }}
                                onClick={() => openAdjustModal(e, 'rescind')}
                              >
                                <Undo2 size={13} />
                                Rescind
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* =========================================
          3. DEMO MODE & REHEARSAL SANDBOX
         ========================================= */}
      <section className="card" style={{ borderColor: mode === 'demo' ? '#F59E0B' : undefined }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FlaskConical size={20} color="#FBBF24" />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>Demo Mode &amp; Rehearsal Sandbox</h2>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn ${mode === 'live' ? 'btn-green' : 'btn-ghost'}`}
              onClick={() => onModeChange('live')}
            >
              Live Mode
            </button>
            <button
              type="button"
              className={`btn ${mode === 'demo' ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => onModeChange('demo')}
            >
              Demo Mode (Isolated)
            </button>
          </div>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--text-muted)' }}>
          Demo data is 100% isolated from Live competition records. Use these presets to rehearse prize unlocks, TV casting (<code>/tv?mode=demo</code>), and automatic Advent door scheduling before going live.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            disabled={demoBusy}
            className="btn btn-ghost"
            onClick={() =>
              runDemoAction(
                async () => {
                  const res = await api.resetDemo();
                  onModeChange('demo');
                  onSnapshotUpdated(res.snapshot);
                },
                'Demo mode reset cleanly to $0.',
                true,
              )
            }
          >
            <RotateCcw size={15} />
            Reset Demo to $0
          </button>

          <button
            type="button"
            disabled={demoBusy}
            className="btn btn-ghost"
            onClick={() =>
              runDemoAction(
                async () => {
                  const res = await api.loadDemoScenario('tier_split_210_250');
                  onModeChange('demo');
                  onSnapshotUpdated(res.snapshot);
                },
                "Loaded Demo: Santa's Little Helpers $1.70M (Tier 1 Polos) vs Snow Balls $3.00M (Tier 3 Full Package).",
                true,
              )
            }
          >
            Load Helpers $1.70M / Snow Balls $3.00M
          </button>

          <button
            type="button"
            disabled={demoBusy}
            className="btn btn-ghost"
            onClick={() =>
              runDemoAction(
                async () => {
                  const res = await api.loadDemoScenario('near_tier_1_unlock');
                  onModeChange('demo');
                  onSnapshotUpdated(res.snapshot);
                },
                "Loaded Demo: Santa's Little Helpers at $1.58M — add a $25,000 sale to rehearse the Tier 1 Polo gift-box reveal!",
                true,
              )
            }
          >
            Load Near Tier 1 Unlock ($1.58M)
          </button>

          <button
            type="button"
            disabled={demoBusy}
            className="btn btn-ghost"
            onClick={() =>
              runDemoAction(
                async () => {
                  const res = await api.loadDemoScenario('day6_roll_call_demo');
                  onModeChange('demo');
                  onSnapshotUpdated(res.snapshot);
                },
                "Loaded Day 6 Reindeer Roll Call Demo (2 Santa's Little Helpers + 3 Snow Balls on Day 6).",
                true,
              )
            }
          >
            Load Day 6 Reindeer Roll Call Test
          </button>
        </div>

        {/* Demo Mode Test Clock */}
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: 'rgba(6, 19, 30, 0.65)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Clock size={16} color="#93D5FA" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>Demo Test Clock (America/Chicago):</span>
          <input
            type="date"
            className="input"
            style={{ width: 170, padding: '6px 10px', fontSize: 13.5 }}
            value={demoClockInput}
            onChange={(e) => setDemoClockInput(e.target.value)}
          />
          <button
            type="button"
            disabled={demoBusy || !demoClockInput}
            className="btn btn-gold"
            style={{ padding: '7px 14px', fontSize: 13 }}
            onClick={() =>
              runDemoAction(async () => {
                onModeChange('demo');
                await api.updateSettings({ demoClockDate: demoClockInput });
              }, `Demo test clock set to ${demoClockInput}.`)
            }
          >
            Apply Demo Date
          </button>
          <button
            type="button"
            disabled={demoBusy}
            className="btn btn-ghost"
            style={{ padding: '7px 14px', fontSize: 13 }}
            onClick={() =>
              runDemoAction(async () => {
                setDemoClockInput('');
                await api.updateSettings({ demoClockDate: null });
              }, 'Demo clock reset to real America/Chicago date.')
            }
          >
            Use Real Clock
          </button>
        </div>

        {demoMsg && (
          <div style={{ marginTop: 10, fontSize: 13.5, fontWeight: 700, color: '#FDE68A' }}>
            {demoMsg}
          </div>
        )}
      </section>

      {/* =========================================
          4. 22 SELLING DATES SCHEDULE
         ========================================= */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarDays size={20} color="#FFE07D" />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>22 Selling Dates Schedule (America/Chicago)</h2>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDateDrafts(INITIAL_SELLING_DAYS)}
            >
              Reset Default Dec 2026 Dates
            </button>
            <button type="button" className="btn btn-gold" disabled={dateSaving} onClick={handleSaveDates}>
              <Save size={15} />
              {dateSaving ? 'Saving…' : 'Save 22 Selling Dates'}
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 10 }}>
          {dateDrafts.map((d, idx) => (
            <div
              key={d.dayNumber}
              style={{
                padding: '8px 10px',
                borderRadius: 10,
                background: 'rgba(6, 19, 30, 0.65)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--gold-bright)', marginBottom: 4 }}>
                Selling Day {d.dayNumber}
              </label>
              <input
                type="date"
                className="input"
                style={{ padding: '6px 8px', fontSize: 13.5 }}
                value={d.sellingDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setDateDrafts((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, sellingDate: val } : row)),
                  );
                }}
              />
            </div>
          ))}
        </div>

        {dateMsg && (
          <div
            style={{
              marginTop: 10,
              fontSize: 13.5,
              fontWeight: 700,
              color: dateMsg.kind === 'ok' ? '#86EFAC' : '#FCA5A5',
            }}
          >
            {dateMsg.text}
          </div>
        )}
      </section>

      {/* =========================================
          5. ROSTER DISPLAY NAMES (PERMANENT REP IDS)
         ========================================= */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Users size={20} color="#93D5FA" />
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>Roster Display Names</h2>
        </div>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-muted)' }}>
          Each rep has a permanent internal ID so editing a display name preserves all ledger and prize history.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 10 }}>
          {allReps.map((rep) => (
            <div
              key={rep.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 10,
                background: 'rgba(6, 19, 30, 0.65)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 3 }}>
                  {rep.teamName} · <code>{rep.id}</code>
                </div>
                <input
                  className="input"
                  style={{ padding: '6px 8px', fontSize: 14 }}
                  value={repNameDrafts[rep.id] ?? rep.displayName}
                  onChange={(e) =>
                    setRepNameDrafts((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                />
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '7px 10px', marginTop: 14 }}
                onClick={() => handleSaveRepName(rep.id)}
              >
                Save
              </button>
            </div>
          ))}
        </div>

        {repMsg && (
          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6, color: '#86EFAC', fontSize: 13.5, fontWeight: 700 }}>
            <CheckCircle2 size={16} />
            <span>{repMsg}</span>
          </div>
        )}
      </section>

      {/* =========================================
          CORRECTION / RESCISSION MODAL
         ========================================= */}
      {adjustModal && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(4, 12, 20, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div className="card card-gold" style={{ maxWidth: 480, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 19, fontWeight: 900 }}>
              {adjustModal.action === 'rescind' ? 'Rescind Sale' : 'Correct Entry'} #{adjustModal.entry.id}
            </h3>

            <div style={{ fontSize: 13.5, color: 'var(--ice-bright)' }}>
              <strong>{adjustModal.entry.repName}</strong> ({adjustModal.entry.teamName}) · Selling Day{' '}
              {adjustModal.entry.sellingDay} · Current Effective Amount:{' '}
              <strong>
                {formatCurrency(adjustModal.entry.effectiveAmountCents ?? adjustModal.entry.amountCents)}
              </strong>
            </div>

            {adjustModal.action === 'correct' && (
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 5 }}>
                  New Corrected Amount ($)
                </label>
                <input
                  className="input tabular-nums"
                  type="text"
                  inputMode="decimal"
                  value={adjustAmountRaw}
                  onChange={(e) => {
                    setAdjustAmountRaw(e.target.value);
                    setNegativeConflict(null);
                  }}
                />
              </div>
            )}

            {/* Resulting Net Change Preview */}
            <div
              className="tabular-nums"
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(6, 19, 30, 0.78)',
                border: '1px solid var(--border-gold)',
                fontWeight: 800,
                fontSize: 14.5,
              }}
            >
              Resulting Net Change:{' '}
              <span style={{ color: (netChangePreview ?? 0) < 0 ? '#FCA5A5' : '#86EFAC' }}>
                {netChangePreview !== null ? formatCurrency(netChangePreview, { showSign: true }) : 'Enter a valid amount'}
              </span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 5 }}>
                Reason (Required)
              </label>
              <input
                className="input"
                type="text"
                placeholder={adjustModal.action === 'rescind' ? 'e.g., Contract rescinded by guest' : 'e.g., Typo on deal sheet'}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
              />
            </div>

            {/* Negative Daily Total Conflict Review */}
            {negativeConflict && (
              <div
                role="alert"
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'rgba(217, 119, 6, 0.24)',
                  border: '1.5px solid #F59E0B',
                  color: '#FEF3C7',
                  fontSize: 13,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 900 }}>
                  <AlertTriangle size={16} />
                  <span>Negative Daily Total Conflict</span>
                </div>
                <div>
                  {negativeConflict.repName}&apos;s current Day {negativeConflict.sellingDay} total is{' '}
                  <strong>{formatCurrency(negativeConflict.currentDayTotalCents)}</strong>. Applying{' '}
                  <strong>{formatCurrency(negativeConflict.deltaCents, { showSign: true })}</strong> would result in{' '}
                  <strong>{formatCurrency(negativeConflict.projectedDayTotalCents)}</strong> for that day.
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={adjustSaving}
                  onClick={() => submitAdjustment(true)}
                >
                  Confirm Negative Day Total Override
                </button>
              </div>
            )}

            {adjustError && (
              <div style={{ color: '#FCA5A5', fontSize: 13.5, fontWeight: 700 }}>{adjustError}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setAdjustModal(null)}>
                Cancel
              </button>
              {!negativeConflict && (
                <button
                  type="button"
                  className={adjustModal.action === 'rescind' ? 'btn btn-danger' : 'btn btn-gold'}
                  disabled={adjustSaving}
                  onClick={() => submitAdjustment(false)}
                >
                  {adjustSaving
                    ? 'Saving…'
                    : adjustModal.action === 'rescind'
                      ? 'Confirm Rescission'
                      : 'Save Correction'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
