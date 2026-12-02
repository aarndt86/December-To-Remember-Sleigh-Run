import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Lock, Monitor, Save } from 'lucide-react';
import { formatSellingDate, parseDollarInputToCents } from '../../../shared/formatting';
import type { CompetitionSnapshot } from '../../../shared/types';
import { api, ApiError } from '../../lib/api';
import { VillageCalendarScene } from '../tv/VillageCalendarScene';

interface AdventCalendarTabProps {
  snapshot: CompetitionSnapshot;
  onRefresh: () => void;
}

const VOLUME_TARGET_RULES = new Set([
  'office_day_volume',
  'both_teams_day_volume',
  'office_cumulative_volume',
  'each_team_rep_min_day_volume',
]);

export const AdventCalendarTab: React.FC<AdventCalendarTabProps> = ({ snapshot, onRefresh }) => {
  const defaultSelected = snapshot.schedule.referenceChallengeDay ?? 1;
  const [selectedDay, setSelectedDay] = useState<number>(defaultSelected);

  const selectedChallenge =
    snapshot.challenges.find((c) => c.dayNumber === selectedDay) ?? snapshot.challenges[0];

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dailyPrize, setDailyPrize] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const isVolumeRule = selectedChallenge?.ruleType
    ? VOLUME_TARGET_RULES.has(selectedChallenge.ruleType)
    : false;

  useEffect(() => {
    if (!selectedChallenge) return;
    setTitle(selectedChallenge.title ?? '');
    setDescription(selectedChallenge.description ?? '');
    setDailyPrize(selectedChallenge.dailyPrize ?? '');
    if (selectedChallenge.targetValue !== null) {
      setTargetInput(
        isVolumeRule
          ? String(selectedChallenge.targetValue / 100)
          : String(selectedChallenge.targetValue),
      );
    }
    setFeedback(null);
  }, [selectedChallenge?.dayNumber, selectedChallenge?.title, selectedChallenge?.dailyPrize, isVolumeRule]);

  const handleSaveChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChallenge) return;
    setSaving(true);
    setFeedback(null);

    try {
      let targetValue: number | undefined;
      if (isVolumeRule) {
        const cents = parseDollarInputToCents(targetInput);
        if (cents === null || cents <= 0) {
          setFeedback({ kind: 'err', msg: 'Target dollar amount must be positive.' });
          setSaving(false);
          return;
        }
        targetValue = cents;
      } else {
        const count = Number.parseInt(targetInput, 10);
        if (!Number.isInteger(count) || count <= 0) {
          setFeedback({ kind: 'err', msg: 'Target count must be a positive whole number.' });
          setSaving(false);
          return;
        }
        targetValue = count;
      }

      await api.updateChallenge(selectedChallenge.dayNumber, {
        title,
        description,
        dailyPrize,
        targetValue,
      });
      onRefresh();
      setFeedback({
        kind: 'ok',
        msg: `Saved Day ${selectedChallenge.dayNumber} challenge details.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        msg: err instanceof ApiError ? err.message : 'Unable to save challenge.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleShowCalendarOnTv = async (show: boolean, door?: number | null) => {
    await api.updateSettings({
      tvScene: show ? 'calendar' : 'race',
      tvSelectedDoor: show ? (door ?? null) : null,
    });
    onRefresh();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Info + Remote TV Calendar Scene Toggle */}
      <div
        className="card"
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
            AUTOMATIC DAILY ADVENT CALENDAR · AMERICA/CHICAGO
          </div>
          <div style={{ fontSize: 15, color: 'var(--ice-bright)', marginTop: 3 }}>
            Doors open automatically on their scheduled selling date. Future doors remain shuttered and private on{' '}
            <code>/tv</code> while you can preview and edit all 22 days here.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {snapshot.settings.tvScene === 'calendar' ? (
            <button type="button" className="btn btn-gold" onClick={() => handleShowCalendarOnTv(false)}>
              <Monitor size={15} />
              Return Office TV to Sleigh Race
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => handleShowCalendarOnTv(true, null)}>
              <Monitor size={15} />
              Show Village Calendar on Office TV
            </button>
          )}
        </div>
      </div>

      {/* 22-Door Interactive Village */}
      <VillageCalendarScene
        snapshot={snapshot}
        isManagerView
        selectedDay={selectedDay}
        onSelectDoor={(day) => setSelectedDay(day)}
      />

      {/* Manager Editor for Selected Door */}
      {selectedChallenge && (
        <form onSubmit={handleSaveChallenge} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 900, fontSize: 17 }}>
                  Edit Day {selectedChallenge.dayNumber} · {formatSellingDate(selectedChallenge.sellingDate, 'full')}
                </span>
                {selectedChallenge.isFuture ? (
                  <span className="badge badge-ice">
                    <Lock size={12} /> Private Until {formatSellingDate(selectedChallenge.sellingDate, 'short')}
                  </span>
                ) : selectedChallenge.isToday ? (
                  <span className="badge badge-gold">Open Today on TV</span>
                ) : (
                  <span className="badge badge-blitzen">Past Door (Unlocked)</span>
                )}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
                Daily prizes are optional and separate from the three team prize tiers.
              </div>
            </div>

            {selectedChallenge.isUnlocked && snapshot.settings.tvScene === 'calendar' && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => handleShowCalendarOnTv(true, selectedChallenge.dayNumber)}
              >
                <Eye size={15} />
                Spotlight Day {selectedChallenge.dayNumber} on TV Calendar
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--ice-bright)', marginBottom: 5 }}>
                Challenge Title
              </label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--ice-bright)', marginBottom: 5 }}>
                Optional Daily Prize (Blank Initially)
              </label>
              <input
                className="input"
                placeholder="Leave blank or enter daily prize"
                value={dailyPrize}
                onChange={(e) => setDailyPrize(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--ice-bright)', marginBottom: 5 }}>
                {isVolumeRule ? 'Target Volume ($)' : 'Target Rep Count'}
              </label>
              <input
                className="input tabular-nums"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--ice-bright)', marginBottom: 5 }}>
              Challenge Rule Description
            </label>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} required />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              {feedback && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: feedback.kind === 'ok' ? '#86EFAC' : '#FCA5A5',
                  }}
                >
                  {feedback.kind === 'ok' && <CheckCircle2 size={16} />}
                  {feedback.msg}
                </span>
              )}
            </div>
            <button type="submit" className="btn btn-gold" disabled={saving}>
              <Save size={15} />
              {saving ? 'Saving…' : `Save Day ${selectedChallenge.dayNumber}`}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
