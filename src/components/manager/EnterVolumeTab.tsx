import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, DollarSign, FileSpreadsheet, PlusCircle, RefreshCw } from 'lucide-react';
import { formatCurrency, formatSellingDate, parseDollarInputToCents } from '../../../shared/formatting';
import type { CompetitionSnapshot, DailyTotalConflict, DailyTotalRowInput, RepStanding } from '../../../shared/types';
import { api, ApiError, createMutationId } from '../../lib/api';
import { BlitzenEmblemSvg, RudolphEmblemSvg } from '../svg/BroadcastArt';
import { ChallengeCard } from '../tv/ChallengeCard';

interface EnterVolumeTabProps {
  snapshot: CompetitionSnapshot;
  onSnapshotUpdated: (snap: CompetitionSnapshot) => void;
}

type EntryMode = 'add_sale' | 'set_daily_total';

export const EnterVolumeTab: React.FC<EnterVolumeTabProps> = ({ snapshot, onSnapshotUpdated }) => {
  const defaultDay = snapshot.schedule.activeSellingDay ?? snapshot.schedule.referenceChallengeDay ?? 1;

  const [entryMode, setEntryMode] = useState<EntryMode>('add_sale');
  const [selectedDay, setSelectedDay] = useState<number>(defaultDay);
  const lastDefaultDayRef = useRef<number>(defaultDay);

  // Sync selectedDay when schedule active day changes (e.g., midnight rollover or demo test clock change)
  useEffect(() => {
    if (defaultDay !== lastDefaultDayRef.current) {
      lastDefaultDayRef.current = defaultDay;
      setSelectedDay(defaultDay);
    }
  }, [defaultDay]);

  const allReps = useMemo(
    () => snapshot.teams.flatMap((t) => t.reps.map((r) => ({ ...r, teamName: t.name, teamShort: t.shortName }))),
    [snapshot.teams],
  );

  const selectedSellingDayObj = snapshot.sellingDays.find((d) => d.dayNumber === selectedDay);
  const isEditingPastOrDifferentDay =
    snapshot.schedule.activeSellingDay !== null && selectedDay !== snapshot.schedule.activeSellingDay;

  // =========================================
  // MODE A: ADD A SALE
  // =========================================
  const [selectedRepId, setSelectedRepId] = useState<string>(allReps[0]?.id ?? 'rep_brooke');
  const [saleAmountRaw, setSaleAmountRaw] = useState<string>('');
  const [saleNote, setSaleNote] = useState<string>('');
  const [saleMutationId, setSaleMutationId] = useState<string>(() => createMutationId());
  const [saleSaving, setSaleSaving] = useState<boolean>(false);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [saleSuccess, setSaleSuccess] = useState<string | null>(null);

  const selectedRep = allReps.find((r) => r.id === selectedRepId) ?? allReps[0];
  const parsedSaleCents = parseDollarInputToCents(saleAmountRaw);
  const isSaleValid = Boolean(selectedRep && parsedSaleCents !== null && parsedSaleCents > 0);

  const handleSaleAmountChange = (val: string) => {
    setSaleAmountRaw(val);
    setSaleError(null);
    setSaleSuccess(null);
    setSaleMutationId(createMutationId());
  };

  const handleSelectRep = (repId: string) => {
    setSelectedRepId(repId);
    setSaleError(null);
    setSaleSuccess(null);
    setSaleMutationId(createMutationId());
  };

  const handleSaveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRep || parsedSaleCents === null || parsedSaleCents <= 0) {
      setSaleError('Enter a positive dollar amount.');
      return;
    }

    setSaleSaving(true);
    setSaleError(null);
    setSaleSuccess(null);

    try {
      const res = await api.addSale({
        mode: snapshot.mode,
        repId: selectedRep.id,
        sellingDay: selectedDay,
        amountCents: parsedSaleCents,
        note: saleNote.trim() || undefined,
        clientMutationId: saleMutationId,
      });

      onSnapshotUpdated(res.snapshot);
      setSaleSuccess(
        `Saved! ${selectedRep.displayName} · ${selectedRep.teamName} · Added ${formatCurrency(parsedSaleCents)} for Day ${selectedDay}.`,
      );
      // Clear amount & note so next entry starts clean, generate fresh mutation id
      setSaleAmountRaw('');
      setSaleNote('');
      setSaleMutationId(createMutationId());
    } catch (err) {
      // Keep entered values AND same clientMutationId on screen so retry is completely safe!
      setSaleError(
        err instanceof ApiError
          ? err.message
          : 'Network error while saving. Your entered amount is still here — tap Save again to retry safely.',
      );
    } finally {
      setSaleSaving(false);
    }
  };

  // =========================================
  // MODE B: SET DAILY TOTAL
  // =========================================
  const [sheetInputs, setSheetInputs] = useState<Record<string, string>>({});
  const [sheetBaseTotals, setSheetBaseTotals] = useState<Record<string, number>>({});
  const [staleRepWarnings, setStaleRepWarnings] = useState<Record<string, { prev: number; current: number }>>({});
  const [showReview, setShowReview] = useState<boolean>(false);
  const [batchReason, setBatchReason] = useState<string>('');
  const [confirmZeroRemoval, setConfirmZeroRemoval] = useState<boolean>(false);
  const [batchMutationId, setBatchMutationId] = useState<string>(() => createMutationId());
  const [batchSaving, setBatchSaving] = useState<boolean>(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchSuccess, setBatchSuccess] = useState<string | null>(null);

  // Initialize / reset baseline totals when switching selling day or competition mode
  const resetSheetForDay = (day: number, snap: CompetitionSnapshot) => {
    const base: Record<string, number> = {};
    for (const t of snap.teams) {
      for (const r of t.reps) {
        base[r.id] = r.dayTotalsCents[day] ?? 0;
      }
    }
    setSheetBaseTotals(base);
    setSheetInputs({});
    setStaleRepWarnings({});
    setShowReview(false);
    setBatchReason('');
    setConfirmZeroRemoval(false);
    setBatchError(null);
    setBatchMutationId(createMutationId());
  };

  useEffect(() => {
    resetSheetForDay(selectedDay, snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay, snapshot.mode]);

  // Detect live updates arriving while the Set Daily Total sheet is open!
  useEffect(() => {
    const warnings: Record<string, { prev: number; current: number }> = {};
    let hasUntouchedUpdates = false;
    const nextBase = { ...sheetBaseTotals };

    for (const rep of allReps) {
      const liveTotal = rep.dayTotalsCents[selectedDay] ?? 0;
      const recordedBase = sheetBaseTotals[rep.id];
      if (recordedBase === undefined) {
        nextBase[rep.id] = liveTotal;
        hasUntouchedUpdates = true;
        continue;
      }
      if (liveTotal !== recordedBase) {
        const rawInput = (sheetInputs[rep.id] ?? '').trim();
        if (rawInput !== '') {
          // A new sale arrived for a rep the manager is currently editing! Refresh base & flag for review!
          warnings[rep.id] = { prev: recordedBase, current: liveTotal };
          nextBase[rep.id] = liveTotal;
          hasUntouchedUpdates = true;
        } else {
          nextBase[rep.id] = liveTotal;
          hasUntouchedUpdates = true;
        }
      }
    }

    if (hasUntouchedUpdates) {
      setSheetBaseTotals(nextBase);
      if (Object.keys(warnings).length > 0) {
        setStaleRepWarnings((prev) => ({ ...prev, ...warnings }));
        setShowReview(false);
        setBatchMutationId(createMutationId());
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.version]);

  // Compute pending changes from the sheet
  const pendingSheetRows = useMemo(() => {
    const items: Array<{
      rep: RepStanding & { teamName: string };
      currentCents: number;
      newCents: number;
      deltaCents: number;
      isExplicitZeroRemoval: boolean;
      invalid: boolean;
    }> = [];

    for (const rep of allReps) {
      const raw = (sheetInputs[rep.id] ?? '').trim();
      if (raw === '') continue; // Blank means leave rep unchanged!

      const parsed = parseDollarInputToCents(raw);
      const currentCents = rep.dayTotalsCents[selectedDay] ?? 0;
      if (parsed === null || parsed < 0) {
        items.push({
          rep,
          currentCents,
          newCents: 0,
          deltaCents: 0,
          isExplicitZeroRemoval: false,
          invalid: true,
        });
        continue;
      }

      const deltaCents = parsed - currentCents;
      items.push({
        rep,
        currentCents,
        newCents: parsed,
        deltaCents,
        isExplicitZeroRemoval: parsed === 0 && currentCents > 0,
        invalid: false,
      });
    }
    return items;
  }, [allReps, sheetInputs, selectedDay]);

  const invalidRows = pendingSheetRows.filter((r) => r.invalid);
  const nonZeroChanges = pendingSheetRows.filter((r) => !r.invalid && r.deltaCents !== 0);
  const zeroDeltaRows = pendingSheetRows.filter((r) => !r.invalid && r.deltaCents === 0);
  const hasReductions = nonZeroChanges.some((r) => r.deltaCents < 0);
  const hasExplicitZeroRemoval = nonZeroChanges.some((r) => r.isExplicitZeroRemoval);

  const handleReviewBatch = () => {
    setBatchError(null);
    setBatchSuccess(null);
    if (invalidRows.length > 0) {
      setBatchError(
        `Please enter valid non-negative dollar amounts for: ${invalidRows.map((r) => r.rep.displayName).join(', ')}`,
      );
      return;
    }
    if (nonZeroChanges.length === 0) {
      if (zeroDeltaRows.length > 0) {
        setBatchSuccess('Entered daily totals already match recorded totals — zero change needed.');
      } else {
        setBatchError('Enter a new daily total for at least one rep (blank fields stay unchanged).');
      }
      return;
    }
    setStaleRepWarnings({});
    setBatchMutationId(createMutationId());
    setShowReview(true);
  };

  const handleCommitBatch = async () => {
    if (hasReductions && batchReason.trim().length < 2) {
      setBatchError('Please enter a reason for reducing a rep’s daily total.');
      return;
    }
    if (hasExplicitZeroRemoval && !confirmZeroRemoval) {
      setBatchError('Please check the confirmation box to set a rep’s daily total to $0.');
      return;
    }

    setBatchSaving(true);
    setBatchError(null);

    const payloadRows: DailyTotalRowInput[] = nonZeroChanges.map((item) => ({
      repId: item.rep.id,
      newDailyTotalCents: item.newCents,
      expectedCurrentDayTotalCents: sheetBaseTotals[item.rep.id] ?? item.currentCents,
    }));

    try {
      const res = await api.setDailyTotals({
        mode: snapshot.mode,
        sellingDay: selectedDay,
        rows: payloadRows,
        reason: batchReason.trim() || undefined,
        clientMutationId: batchMutationId,
      });

      onSnapshotUpdated(res.snapshot);
      const summaryNames = nonZeroChanges.map((c) => c.rep.displayName).join(', ');
      setBatchSuccess(
        res.appliedCount === 0
          ? 'No changes were needed.'
          : `Saved Day ${selectedDay} totals for ${res.appliedCount} ${res.appliedCount === 1 ? 'rep' : 'reps'} (${summaryNames}).`,
      );
      resetSheetForDay(selectedDay, res.snapshot);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data.conflictType === 'stale_daily_total') {
        const conflicts = (err.data.conflicts as DailyTotalConflict[]) ?? [];
        const warnMap: Record<string, { prev: number; current: number }> = {};
        const nextBase = { ...sheetBaseTotals };
        for (const c of conflicts) {
          warnMap[c.repId] = { prev: c.expectedCurrentDayTotalCents, current: c.actualCurrentDayTotalCents };
          nextBase[c.repId] = c.actualCurrentDayTotalCents;
        }
        setSheetBaseTotals(nextBase);
        setStaleRepWarnings(warnMap);
        setShowReview(false);
        setBatchMutationId(createMutationId());
        setBatchError(err.message);
      } else {
        setBatchError(
          err instanceof ApiError
            ? err.message
            : 'Network error while saving batch. Your entered values are still here — tap Save again to retry.',
        );
      }
    } finally {
      setBatchSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* TOP: AUTOMATIC TODAY'S OPEN ADVENT DOOR */}
      <ChallengeCard
        schedule={snapshot.schedule}
        challenge={snapshot.activeChallenge}
        variant="manager"
      />

      {/* SELLING DAY SELECTOR + ENTRY MODE TOGGLE */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--gold-bright)', letterSpacing: '0.08em' }}>
              ACTIVE ENTRY SELLING DAY
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>
              Day {selectedDay} of 22 ·{' '}
              {selectedSellingDayObj
                ? formatSellingDate(selectedSellingDayObj.sellingDate, 'weekday_short')
                : ''}
            </div>
          </div>

          <div style={{ minWidth: 230 }}>
            <select
              aria-label="Select selling day for volume entry"
              className="select"
              value={selectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
            >
              {snapshot.sellingDays.map((d) => {
                const isToday = snapshot.schedule.activeSellingDay === d.dayNumber;
                return (
                  <option key={d.dayNumber} value={d.dayNumber}>
                    Day {d.dayNumber} · {formatSellingDate(d.sellingDate, 'full')}
                    {isToday ? ' (Today)' : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {isEditingPastOrDifferentDay && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              borderRadius: 10,
              background: 'rgba(143, 211, 244, 0.12)',
              border: '1px solid rgba(143, 211, 244, 0.35)',
              fontSize: 13,
              color: 'var(--ice-bright)',
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={16} />
            <span>
              Entering volume for Day {selectedDay}. The office TV stays automatically on Today (Day{' '}
              {snapshot.schedule.activeSellingDay}).
            </span>
          </div>
        )}

        {/* Two Clearly Labeled Entry Mode Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
          <button
            type="button"
            onClick={() => setEntryMode('add_sale')}
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              textAlign: 'left',
              cursor: 'pointer',
              border: `2px solid ${entryMode === 'add_sale' ? 'var(--gold)' : 'var(--border-subtle)'}`,
              background:
                entryMode === 'add_sale'
                  ? 'linear-gradient(135deg, rgba(196, 30, 58, 0.35), rgba(14, 38, 56, 0.92))'
                  : 'rgba(6, 19, 30, 0.7)',
              color: 'var(--snow)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900, fontSize: 15 }}>
              <PlusCircle size={18} color="#FFE07D" />
              <span>A. ADD A SALE</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              Add this amount to the rep&apos;s volume
            </div>
          </button>

          <button
            type="button"
            onClick={() => setEntryMode('set_daily_total')}
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              textAlign: 'left',
              cursor: 'pointer',
              border: `2px solid ${entryMode === 'set_daily_total' ? 'var(--gold)' : 'var(--border-subtle)'}`,
              background:
                entryMode === 'set_daily_total'
                  ? 'linear-gradient(135deg, rgba(17, 94, 66, 0.4), rgba(14, 38, 56, 0.92))'
                  : 'rgba(6, 19, 30, 0.7)',
              color: 'var(--snow)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900, fontSize: 15 }}>
              <FileSpreadsheet size={18} color="#FFE07D" />
              <span>B. SET DAILY TOTAL</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              Set the rep&apos;s total for this selling day
            </div>
          </button>
        </div>
      </div>

      {/* =========================================
          MODE A: ADD A SALE
         ========================================= */}
      {entryMode === 'add_sale' && (
        <form onSubmit={handleSaveSale} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* 10 Rep Tap Targets Grouped Under Team Names */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
            {snapshot.teams.map((team) => {
              const isRudolph = team.id === 'team_rudolph';
              return (
                <div
                  key={team.id}
                  style={{
                    background: 'rgba(6, 19, 30, 0.55)',
                    borderRadius: 14,
                    padding: 14,
                    border: `1.5px solid ${isRudolph ? 'rgba(230, 57, 86, 0.4)' : 'rgba(31, 138, 98, 0.45)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {isRudolph ? <RudolphEmblemSvg size={28} /> : <BlitzenEmblemSvg size={28} />}
                      <span style={{ fontWeight: 900, fontSize: 16 }}>{team.name}</span>
                    </div>
                    <span className="tabular-nums" style={{ fontWeight: 800, color: 'var(--gold-bright)', fontSize: 14 }}>
                      {formatCurrency(team.totalCents)}
                    </span>
                  </div>

                  <div className="rep-tap-grid">
                    {team.reps.map((rep) => {
                      const isSelected = rep.id === selectedRepId;
                      const dayVol = rep.dayTotalsCents[selectedDay] ?? 0;
                      return (
                        <button
                          key={rep.id}
                          type="button"
                          onClick={() => handleSelectRep(rep.id)}
                          className={`rep-tap-btn ${isSelected ? `selected ${isRudolph ? 'rudolph' : 'blitzen'}` : ''}`}
                        >
                          <span style={{ fontWeight: 900, fontSize: 16 }}>{rep.displayName}</span>
                          <span className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--gold-bright)', fontWeight: 700 }}>
                            Total: {formatCurrency(rep.totalCents)}
                          </span>
                          <span className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            Day {selectedDay}: {formatCurrency(dayVol)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dollar Amount + Note + Live Effect Preview */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label
                htmlFor="sale-amount-input"
                style={{ display: 'block', fontSize: 13, fontWeight: 800, color: 'var(--ice-bright)', marginBottom: 6 }}
              >
                Sale Volume ($)
              </label>
              <div style={{ position: 'relative' }}>
                <DollarSign
                  size={18}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--gold)' }}
                />
                <input
                  id="sale-amount-input"
                  className="input tabular-nums"
                  type="text"
                  inputMode="decimal"
                  placeholder="32,500"
                  value={saleAmountRaw}
                  onChange={(e) => handleSaleAmountChange(e.target.value)}
                  style={{ paddingLeft: 34, fontSize: 22, fontWeight: 800 }}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="sale-note-input"
                style={{ display: 'block', fontSize: 13, fontWeight: 800, color: 'var(--ice-bright)', marginBottom: 6 }}
              >
                Optional Deal Note
              </label>
              <input
                id="sale-note-input"
                className="input"
                type="text"
                placeholder="e.g., Upgrade package"
                value={saleNote}
                onChange={(e) => setSaleNote(e.target.value)}
                style={{ height: 50 }}
              />
            </div>
          </div>

          {/* Pre-Save Effect Preview */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: isSaleValid ? 'rgba(245, 197, 66, 0.14)' : 'rgba(6, 19, 30, 0.7)',
              border: `1.5px solid ${isSaleValid ? 'var(--gold)' : 'var(--border-subtle)'}`,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                EFFECT BEFORE SAVING · DAY {selectedDay}
              </div>
              <div style={{ fontSize: 18, fontWeight: 900, color: isSaleValid ? '#FFF7CC' : 'var(--text-muted)', marginTop: 2 }}>
                {selectedRep && isSaleValid && parsedSaleCents
                  ? `${selectedRep.displayName} · ${selectedRep.teamName} · Add ${formatCurrency(parsedSaleCents)}`
                  : selectedRep
                    ? `${selectedRep.displayName} · ${selectedRep.teamName} · Enter a positive dollar amount`
                    : 'Select a rep'}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-gold"
              disabled={!isSaleValid || saleSaving}
              style={{ padding: '14px 28px', fontSize: 16, minWidth: 160 }}
            >
              {saleSaving ? 'Saving…' : 'Save Sale'}
            </button>
          </div>

          {saleError && (
            <div
              role="alert"
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(220, 38, 38, 0.2)',
                border: '1px solid rgba(248, 113, 113, 0.55)',
                color: '#FECACA',
                fontWeight: 700,
              }}
            >
              {saleError}
            </div>
          )}

          {saleSuccess && (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(22, 163, 74, 0.2)',
                border: '1px solid rgba(74, 222, 128, 0.5)',
                color: '#DCFCE7',
                fontWeight: 700,
              }}
            >
              <CheckCircle2 size={18} />
              <span>{saleSuccess}</span>
            </div>
          )}
        </form>
      )}

      {/* =========================================
          MODE B: SET DAILY TOTAL
         ========================================= */}
      {entryMode === 'set_daily_total' && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Prominent Date Scope Notice */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              background: 'rgba(17, 94, 66, 0.24)',
              border: '1.5px solid rgba(31, 138, 98, 0.6)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 900, fontSize: 15, color: '#D8FFEF' }}>
                Daily Production Sheet · Selling Day {selectedDay} (
                {selectedSellingDayObj
                  ? formatSellingDate(selectedSellingDayObj.sellingDate, 'full')
                  : ''}
                )
              </div>
              <div style={{ fontSize: 13, color: 'var(--ice-bright)', marginTop: 2 }}>
                Daily totals apply <strong>only to Selling Day {selectedDay}</strong> (not competition-to-date). Leave a field blank to leave that rep unchanged.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => resetSheetForDay(selectedDay, snapshot)}
            >
              <RefreshCw size={15} />
              Clear Inputs
            </button>
          </div>

          {/* Live Concurrency Warning Banner */}
          {Object.keys(staleRepWarnings).length > 0 && (
            <div
              role="alert"
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(217, 119, 6, 0.22)',
                border: '1.5px solid #F59E0B',
                color: '#FEF3C7',
                fontSize: 13.5,
                fontWeight: 700,
              }}
            >
              A new sale arrived while this sheet was open! Affected rows have been refreshed below — please review the updated differences before saving.
            </div>
          )}

          {/* 10-Rep Editable Sheet Grouped by Team */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            {snapshot.teams.map((team) => {
              const isRudolph = team.id === 'team_rudolph';
              return (
                <div
                  key={team.id}
                  style={{
                    background: 'rgba(6, 19, 30, 0.55)',
                    borderRadius: 12,
                    padding: 12,
                    border: `1.5px solid ${isRudolph ? 'rgba(230, 57, 86, 0.4)' : 'rgba(31, 138, 98, 0.45)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    {isRudolph ? <RudolphEmblemSvg size={26} /> : <BlitzenEmblemSvg size={26} />}
                    <span style={{ fontWeight: 900, fontSize: 16 }}>{team.name}</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {team.reps.map((rep) => {
                      const currentDayCents = rep.dayTotalsCents[selectedDay] ?? 0;
                      const rawVal = sheetInputs[rep.id] ?? '';
                      const trimmed = rawVal.trim();
                      const parsed = trimmed === '' ? null : parseDollarInputToCents(trimmed);
                      const isInvalid = trimmed !== '' && (parsed === null || parsed < 0);
                      const delta = parsed !== null && !isInvalid ? parsed - currentDayCents : null;
                      const warn = staleRepWarnings[rep.id];

                      return (
                        <div
                          key={rep.id}
                          className="daily-sheet-row"
                          style={{
                            background: warn ? 'rgba(217, 119, 6, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                            border: `1px solid ${warn ? '#F59E0B' : 'rgba(255,255,255,0.08)'}`,
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 800, fontSize: 14.5 }}>{rep.displayName}</div>
                            <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--ice-bright)' }}>
                              Day {selectedDay}: {formatCurrency(currentDayCents)}
                            </div>
                            <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                              CTD: {formatCurrency(rep.totalCents)}
                            </div>
                            {warn && (
                              <div style={{ fontSize: 11, color: '#FDE68A', fontWeight: 700, marginTop: 2 }}>
                                Updated: {formatCurrency(warn.prev)} → {formatCurrency(warn.current)}
                              </div>
                            )}
                          </div>

                          <input
                            aria-label={`${rep.displayName} new Day ${selectedDay} total`}
                            className="input tabular-nums"
                            type="text"
                            inputMode="decimal"
                            placeholder="Unchanged"
                            value={rawVal}
                            onChange={(e) => {
                              setSheetInputs((prev) => ({ ...prev, [rep.id]: e.target.value }));
                              setShowReview(false);
                              setBatchError(null);
                              setBatchSuccess(null);
                            }}
                            style={{
                              padding: '8px 10px',
                              fontSize: 14.5,
                              fontWeight: 700,
                              borderColor: isInvalid ? '#F87171' : undefined,
                            }}
                          />

                          <div
                            className="tabular-nums"
                            style={{
                              textAlign: 'right',
                              fontSize: 13,
                              fontWeight: 800,
                              color: isInvalid
                                ? '#FCA5A5'
                                : delta === null
                                  ? 'var(--text-dim)'
                                  : delta > 0
                                    ? '#86EFAC'
                                    : delta < 0
                                      ? '#FCA5A5'
                                      : 'var(--text-muted)',
                            }}
                          >
                            {isInvalid
                              ? 'Invalid'
                              : delta === null
                                ? '—'
                                : delta === 0
                                  ? 'No change'
                                  : formatCurrency(delta, { showSign: true })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Review Trigger */}
          {!showReview && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-gold"
                onClick={handleReviewBatch}
                style={{ padding: '12px 24px', fontSize: 15 }}
              >
                Review Changes ({nonZeroChanges.length})
              </button>
            </div>
          )}

          {/* Review & Commit Panel */}
          {showReview && nonZeroChanges.length > 0 && (
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'rgba(10, 29, 44, 0.96)',
                border: '2px solid var(--gold)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ fontWeight: 900, fontSize: 16, color: 'var(--gold-bright)' }}>
                Review Day {selectedDay} Changes Before Saving
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {nonZeroChanges.map((item) => (
                  <div
                    key={item.rep.id}
                    className="tabular-nums"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'rgba(255, 255, 255, 0.05)',
                      fontWeight: 700,
                      fontSize: 14.5,
                    }}
                  >
                    <span>
                      {item.rep.displayName} {formatCurrency(item.currentCents)} → {formatCurrency(item.newCents)}{' '}
                      <span style={{ color: item.deltaCents > 0 ? '#86EFAC' : '#FCA5A5' }}>
                        ({formatCurrency(item.deltaCents, { showSign: true })})
                      </span>
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.rep.teamName}</span>
                  </div>
                ))}
              </div>

              {hasReductions && (
                <div>
                  <label
                    htmlFor="batch-reason-input"
                    style={{ display: 'block', fontSize: 13, fontWeight: 800, color: '#FCA5A5', marginBottom: 6 }}
                  >
                    Reason for Reduction (Required)
                  </label>
                  <input
                    id="batch-reason-input"
                    className="input"
                    type="text"
                    placeholder="e.g., Adjusted per closing production sheet"
                    value={batchReason}
                    onChange={(e) => setBatchReason(e.target.value)}
                  />
                </div>
              )}

              {hasExplicitZeroRemoval && (
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'rgba(220, 38, 38, 0.16)',
                    border: '1px solid rgba(248, 113, 113, 0.45)',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={confirmZeroRemoval}
                    onChange={(e) => setConfirmZeroRemoval(e.target.checked)}
                  />
                  <span>
                    Confirm setting Day {selectedDay} total to $0 and removing previously recorded volume.
                  </span>
                </label>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowReview(false)}>
                  Back to Edit
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={batchSaving}
                  onClick={handleCommitBatch}
                  style={{ padding: '12px 24px', fontSize: 15 }}
                >
                  {batchSaving ? 'Saving Batch…' : `Commit ${nonZeroChanges.length} ${nonZeroChanges.length === 1 ? 'Change' : 'Changes'}`}
                </button>
              </div>
            </div>
          )}

          {batchError && (
            <div
              role="alert"
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(220, 38, 38, 0.2)',
                border: '1px solid rgba(248, 113, 113, 0.55)',
                color: '#FECACA',
                fontWeight: 700,
              }}
            >
              {batchError}
            </div>
          )}

          {batchSuccess && (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(22, 163, 74, 0.2)',
                border: '1px solid rgba(74, 222, 128, 0.5)',
                color: '#DCFCE7',
                fontWeight: 700,
              }}
            >
              <CheckCircle2 size={18} />
              <span>{batchSuccess}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
