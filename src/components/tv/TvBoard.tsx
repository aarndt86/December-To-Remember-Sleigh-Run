import React, { useEffect, useState } from 'react';
import { formatChicagoTime, formatCurrency, formatSellingDate } from '../../../shared/formatting';
import type { CompetitionSnapshot } from '../../../shared/types';
import { christmasSoundtrack } from '../../lib/audio';
import type { ActiveCelebration, ConnectionState } from '../../lib/useLiveState';
import { Snowfall } from '../svg/Snowfall';
import { CelebrationOverlay } from './CelebrationOverlay';
import { ChallengeCard } from './ChallengeCard';
import { RollingNumber } from './RollingNumber';
import { SleighRaceTrack } from './SleighRaceTrack';
import { TeamStandingsPanel } from './TeamStandingsPanel';
import { VillageCalendarScene } from './VillageCalendarScene';

interface TvBoardProps {
  snapshot: CompetitionSnapshot;
  connectionState: ConnectionState;
  lastUpdatedAt: string | null;
  activeCelebration: ActiveCelebration | null;
  onDismissCelebration?: () => void;
  highlightedRepIds: string[];
  leadGlowTeamId: string | null;
  embedded?: boolean;
}

export const TvBoard: React.FC<TvBoardProps> = ({
  snapshot,
  connectionState,
  lastUpdatedAt,
  activeCelebration,
  onDismissCelebration,
  highlightedRepIds,
  leadGlowTeamId,
  embedded = false,
}) => {
  const { schedule, office, teams, settings } = snapshot;
  const [trackTitle, setTrackTitle] = useState(() => christmasSoundtrack.getCurrentTrack().title);
  const [needsGesture, setNeedsGesture] = useState(() => christmasSoundtrack.isBlockedByAutoplay());

  // Sync Christmas Soundtrack with display settings
  useEffect(() => {
    const unsub = christmasSoundtrack.subscribe(() => {
      setTrackTitle(christmasSoundtrack.getCurrentTrack().title);
      setNeedsGesture(christmasSoundtrack.isBlockedByAutoplay());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (settings.musicEnabled) {
      christmasSoundtrack.start(settings.musicVolume);
    } else {
      christmasSoundtrack.stop();
    }
    return () => {
      christmasSoundtrack.stop();
    };
  }, [settings.musicEnabled]);

  useEffect(() => {
    christmasSoundtrack.setVolume(settings.musicVolume);
  }, [settings.musicVolume]);

  // Unlock browser autoplay on first click/tap if soundtrack is enabled
  useEffect(() => {
    if (!settings.musicEnabled || !needsGesture) return;
    const unlock = () => {
      christmasSoundtrack.unlockAndResume();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [settings.musicEnabled, needsGesture]);

  const dayLabel =
    schedule.phase === 'selling_day' && schedule.activeSellingDay
      ? `Selling Day ${schedule.activeSellingDay} of 22 · ${formatSellingDate(schedule.activeSellingDate ?? schedule.currentDate, 'weekday_short')}`
      : schedule.phase === 'before_start'
        ? `Starts ${schedule.nextSellingDate ? formatSellingDate(schedule.nextSellingDate, 'weekday_short') : 'Soon'}`
        : schedule.phase === 'day_off'
          ? `Day Off · ${schedule.nextDoorMessage ?? formatSellingDate(schedule.currentDate, 'weekday_short')}`
          : 'All 22 Selling Days Complete';

  const leadClass =
    office.leadTeamId === 'team_rudolph'
      ? 'rudolph'
      : office.leadTeamId === 'team_blitzen'
        ? 'blitzen'
        : '';

  return (
    <div
      className={`tv-root ${embedded ? 'embedded' : ''} ${settings.reducedMotion ? 'reduced-motion' : ''}`}
      data-mode={snapshot.mode}
    >
      <Snowfall enabled={settings.snowfallEnabled} reducedMotion={settings.reducedMotion} />

      {/* Demo mode ribbon on TV if viewing /tv?mode=demo */}
      {snapshot.mode === 'demo' && (
        <div
          style={{
            flexShrink: 0,
            background: 'linear-gradient(90deg, #b45309, #d97706, #b45309)',
            color: '#FFFBEB',
            padding: '2px 14px',
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 900,
            letterSpacing: '0.1em',
            textAlign: 'center',
          }}
        >
          DEMO REHEARSAL MODE · ISOLATED FROM LIVE DATA
        </div>
      )}

      {/* Subtle Christmas Soundtrack status / browser autoplay unlock pill */}
      {settings.musicEnabled && !embedded && (
        <div
          onClick={() => christmasSoundtrack.unlockAndResume()}
          style={{
            position: 'absolute',
            bottom: 10,
            left: 16,
            zIndex: 42,
            background: needsGesture ? 'rgba(180, 124, 16, 0.94)' : 'rgba(10, 29, 44, 0.84)',
            border: `1px solid ${needsGesture ? '#FFE07D' : 'rgba(245, 197, 66, 0.45)'}`,
            color: needsGesture ? '#FFFBEB' : '#FFE07D',
            padding: '5px 12px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 700,
            cursor: needsGesture ? 'pointer' : 'default',
            boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
          }}
        >
          {needsGesture
            ? '♪ Click Anywhere on TV to Start Christmas Soundtrack'
            : `♪ Holiday Soundtrack · ${trackTitle}`}
        </div>
      )}

      {/* Subtle connection status / Reconnecting banner keeping last score visible */}
      {connectionState === 'reconnecting' && (
        <div
          role="alert"
          style={{
            position: 'absolute',
            bottom: 10,
            right: 16,
            zIndex: 50,
            background: 'rgba(180, 83, 9, 0.94)',
            border: '1.5px solid #FDE68A',
            color: '#FFFBEB',
            padding: '6px 14px',
            borderRadius: 999,
            fontSize: 12.5,
            fontWeight: 800,
            boxShadow: '0 6px 20px rgba(0,0,0,0.5)',
          }}
        >
          Reconnecting… · Last updated {lastUpdatedAt ? formatChicagoTime(lastUpdatedAt) : 'recently'}
        </div>
      )}

      {/* TOP SCORE STRIP */}
      <header className="tv-score-strip">
        <div className="tv-strip-cell">
          <span className="tv-strip-label">CAPITAL VACATIONS · BRANSON</span>
          <div className="tv-strip-title">Santa&apos;s $5M Sleigh Run</div>
          <div className="tv-strip-sub">{dayLabel}</div>
        </div>

        <div className="tv-strip-cell" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="tv-strip-label">OFFICE TOTAL · GOAL $5,000,000</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <RollingNumber
              cents={office.totalCents}
              reducedMotion={settings.reducedMotion}
              className="tv-office-total"
            />
            <span style={{ fontSize: 'clamp(12px, 1vw, 17px)', color: 'var(--gold-bright)', fontWeight: 800 }}>
              ({Math.round((office.totalCents / office.goalCents) * 100)}%)
            </span>
          </div>
        </div>

        <div className="tv-strip-cell" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="tv-strip-label">
            TODAY&apos;S PACE TARGET ({formatCurrency(office.paceTargetCents)})
          </span>
          <div
            style={{
              fontSize: 'clamp(13px, 1.1vw, 19px)',
              fontWeight: 800,
              color: office.paceDeltaCents >= 0 ? '#86EFAC' : '#FFE07D',
            }}
          >
            {office.paceStatusText}
          </div>
        </div>

        <div className="tv-strip-cell" style={{ alignItems: 'flex-end' }}>
          <div className={`tv-lead-pill ${leadClass}`}>{office.leadStatusText}</div>
        </div>
      </header>

      {settings.tvScene === 'calendar' ? (
        <VillageCalendarScene
          snapshot={snapshot}
          selectedDay={settings.tvSelectedDoor}
        />
      ) : (
        <>
          {/* TWO-LANE SLEIGH RACE */}
          <SleighRaceTrack
            teams={teams}
            effectivePaceDay={schedule.effectivePaceDay}
            officeReached5m={office.reached5m}
          />

          {/* TEAM STANDINGS + PINNED TODAY'S CHALLENGE */}
          <main className="tv-lower-grid">
            {teams.map((team) => (
              <TeamStandingsPanel
                key={team.id}
                team={team}
                isLeader={office.leadTeamId === team.id}
                leadGlow={leadGlowTeamId === team.id}
                highlightedRepIds={highlightedRepIds}
                reducedMotion={settings.reducedMotion}
              />
            ))}

            <ChallengeCard
              schedule={schedule}
              challenge={snapshot.activeChallenge}
              variant="tv"
            />
          </main>
        </>
      )}

      {/* LIVE ANIMATIONS & AUTOMATIC DAILY DOOR OPEN OVERLAY */}
      <CelebrationOverlay
        celebration={activeCelebration}
        onDismiss={onDismissCelebration}
      />
    </div>
  );
};
