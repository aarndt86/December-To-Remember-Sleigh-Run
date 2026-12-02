import React from 'react';
import { formatCurrency, formatSellingDate } from '../../../shared/formatting';
import type { ChallengeEvaluation, ScheduleStatus } from '../../../shared/types';
import { ChristmasBulbSvg } from '../svg/BroadcastArt';

interface ChallengeCardProps {
  schedule: ScheduleStatus;
  challenge: ChallengeEvaluation | null;
  variant?: 'tv' | 'manager';
}

export const ChallengeCard: React.FC<ChallengeCardProps> = ({
  schedule,
  challenge,
  variant = 'tv',
}) => {
  const isTv = variant === 'tv';

  // Before Day 1
  if (schedule.phase === 'before_start') {
    return (
      <section
        className={isTv ? 'tv-challenge-card' : 'card card-gold'}
        aria-label="Advent challenge status"
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span className="badge badge-gold">ADVENT CALENDAR</span>
            <span style={{ fontSize: 12, color: 'var(--ice-bright)', fontWeight: 700 }}>
              Door 1 Shuttered
            </span>
          </div>
          <h3
            style={{
              margin: '10px 0 6px',
              fontFamily: 'var(--font-serif)',
              fontSize: isTv ? 'clamp(16px, 1.35vw, 22px)' : '20px',
              color: 'var(--gold-bright)',
            }}
          >
            First Door Opens Soon
          </h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: isTv ? 'clamp(12px, 0.95vw, 15px)' : '14px' }}>
            {schedule.nextDoorMessage ?? 'Competition begins on Selling Day 1.'}
          </p>
        </div>
        <div
          style={{
            marginTop: 12,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'rgba(6, 19, 30, 0.72)',
            border: '1px dashed rgba(245, 197, 66, 0.45)',
            fontSize: 13,
            color: 'var(--ice-bright)',
            fontWeight: 600,
          }}
        >
          Door 1 unlocks automatically on{' '}
          {schedule.nextSellingDate ? formatSellingDate(schedule.nextSellingDate, 'weekday_short') : 'Selling Day 1'}.
        </div>
      </section>
    );
  }

  // Day off or after end banner + reference challenge review
  const headerBadge =
    schedule.phase === 'selling_day'
      ? `TODAY'S OPEN DOOR · DAY ${challenge?.dayNumber ?? schedule.activeSellingDay} OF 22`
      : schedule.phase === 'day_off'
        ? `DAY OFF · LAST DOOR (DAY ${challenge?.dayNumber ?? ''})`
        : 'ALL 22 DOORS COMPLETE';

  if (!challenge || !challenge.title) {
    return (
      <section className={isTv ? 'tv-challenge-card' : 'card card-gold'}>
        <span className="badge badge-gold">{headerBadge}</span>
        <p style={{ color: 'var(--text-muted)', marginTop: 10 }}>
          {schedule.nextDoorMessage ?? 'Ready for the next selling day.'}
        </p>
      </section>
    );
  }

  const renderProgressVisual = () => {
    const rule = challenge.ruleType;

    // Day 6 (Reindeer Roll Call) & Day 17 (All Hands on Deck): Two rows of Christmas bulbs + qualifying rep names under each row
    if (rule === 'each_team_distinct_reps_positive_day' && challenge.teamBreakdowns) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: isTv ? '8px' : '10px', marginTop: 8 }}>
          {challenge.teamBreakdowns.map((tb) => {
            const isRudolph = tb.teamId === 'team_rudolph';
            const bulbColor = challenge.completed ? 'gold' : isRudolph ? 'red' : 'green';
            return (
              <div
                key={tb.teamId}
                style={{
                  background: 'rgba(6, 19, 30, 0.65)',
                  borderRadius: 10,
                  padding: isTv ? '7px 10px' : '10px 12px',
                  border: `1px solid ${tb.met ? 'rgba(245, 197, 66, 0.65)' : 'rgba(255,255,255,0.1)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: isTv ? 'clamp(12px, 0.95vw, 15px)' : '14px' }}>
                    {tb.teamName}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {Array.from({ length: tb.targetValue }, (_, idx) => (
                      <ChristmasBulbSvg
                        key={idx}
                        lit={idx < tb.currentValue}
                        color={bulbColor}
                        size={isTv ? 24 : 26}
                      />
                    ))}
                  </div>
                  <span
                    className="tabular-nums"
                    style={{
                      fontWeight: 900,
                      fontSize: isTv ? 'clamp(12px, 0.95vw, 15px)' : '14px',
                      color: tb.met ? 'var(--gold-bright)' : 'var(--ice-bright)',
                    }}
                  >
                    {tb.currentValue} of {tb.targetValue}
                  </span>
                </div>
                <div
                  style={{
                    marginTop: 4,
                    fontSize: isTv ? 'clamp(11px, 0.85vw, 13.5px)' : '13px',
                    color: tb.qualifyingRepNames.length > 0 ? '#E2F4FF' : 'var(--text-dim)',
                    fontWeight: 600,
                  }}
                >
                  {tb.qualifyingRepNames.length > 0
                    ? tb.qualifyingRepNames.join(', ')
                    : 'No qualifying reps yet'}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    // Distinct reps positive day (Day 2 Six Stockings, Day 10 Fill the Mantel, Day 19 Christmas Crew)
    if (rule === 'distinct_reps_positive_day' && challenge.targetValue) {
      return (
        <div style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
            {Array.from({ length: challenge.targetValue }, (_, idx) => (
              <ChristmasBulbSvg
                key={idx}
                lit={idx < challenge.currentValue}
                color={challenge.completed ? 'gold' : idx % 2 === 0 ? 'red' : 'green'}
                size={isTv ? 26 : 28}
              />
            ))}
          </div>
          <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--ice-bright)', fontWeight: 600 }}>
            {challenge.qualifyingRepNames.length > 0
              ? `On the board: ${challenge.qualifyingRepNames.join(', ')}`
              : 'Waiting for first rep on the board'}
          </div>
        </div>
      );
    }

    // Dual-team volume challenges (Day 3, Day 9, Day 14, Day 21)
    if (
      (rule === 'both_teams_day_volume' || rule === 'each_team_rep_min_day_volume') &&
      challenge.teamBreakdowns
    ) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          {challenge.teamBreakdowns.map((tb) => {
            const pct = Math.min(100, Math.round((tb.currentValue / Math.max(1, tb.targetValue)) * 100));
            const isRudolph = tb.teamId === 'team_rudolph';
            return (
              <div key={tb.teamId} style={{ background: 'rgba(6, 19, 30, 0.65)', padding: '7px 10px', borderRadius: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 800, marginBottom: 4 }}>
                  <span>{tb.teamName}</span>
                  <span className="tabular-nums" style={{ color: tb.met ? 'var(--gold-bright)' : 'var(--ice-bright)' }}>
                    {formatCurrency(tb.currentValue)} / {formatCurrency(tb.targetValue)}
                  </span>
                </div>
                <div className="tv-progress-track">
                  <div
                    className={`tv-progress-fill ${tb.met ? 'gold' : isRudolph ? 'rudolph' : 'blitzen'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    // Default single progress meter (office day volume, cumulative volume, reps min volume)
    return (
      <div style={{ marginTop: 10 }}>
        <div className="tv-progress-track" style={{ height: 12 }}>
          <div
            className="tv-progress-fill gold"
            style={{ width: `${Math.round(challenge.progressRatio * 100)}%` }}
          />
        </div>
        {challenge.qualifyingRepNames.length > 0 && (
          <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--gold-bright)', fontWeight: 700 }}>
            Qualified: {challenge.qualifyingRepNames.join(', ')}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      className={isTv ? `tv-challenge-card ${challenge.completed ? 'completed' : ''}` : `card card-gold`}
      style={
        !isTv && challenge.completed
          ? {
              background: 'linear-gradient(135deg, rgba(94, 70, 14, 0.42), rgba(14, 48, 38, 0.9))',
              borderColor: 'var(--gold-bright)',
            }
          : undefined
      }
      aria-label={`Day ${challenge.dayNumber} challenge: ${challenge.title}`}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span className="badge badge-gold">{headerBadge}</span>
          <span style={{ fontSize: 12, color: 'var(--ice-bright)', fontWeight: 700 }}>
            {formatSellingDate(challenge.sellingDate, 'weekday_short')}
          </span>
        </div>

        <h3
          style={{
            margin: isTv ? '6px 0 3px' : '10px 0 4px',
            fontFamily: 'var(--font-serif)',
            fontSize: isTv ? 'clamp(15px, 1.3vw, 22px)' : '21px',
            color: challenge.completed ? '#FFF4B8' : 'var(--snow)',
            lineHeight: 1.15,
          }}
        >
          Day {challenge.dayNumber} · {challenge.title}
        </h3>

        <p
          style={{
            margin: 0,
            fontSize: isTv ? 'clamp(11.5px, 0.9vw, 14.5px)' : '14.5px',
            color: 'var(--ice-bright)',
            fontWeight: 600,
          }}
        >
          {challenge.description}
        </p>

        {challenge.dailyPrize && (
          <div
            style={{
              marginTop: 6,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(245, 197, 66, 0.16)',
              border: '1px solid rgba(245, 197, 66, 0.45)',
              color: 'var(--gold-bright)',
              padding: '3px 10px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 800,
            }}
          >
            Daily Prize: {challenge.dailyPrize}
          </div>
        )}

        {renderProgressVisual()}
      </div>

      {/* Bottom status callout */}
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div
          style={{
            padding: isTv ? '7px 10px' : '9px 12px',
            borderRadius: 10,
            background: challenge.completed ? 'rgba(245, 197, 66, 0.24)' : 'rgba(6, 19, 30, 0.72)',
            border: `1px solid ${challenge.completed ? '#FFE07D' : 'rgba(143, 211, 244, 0.28)'}`,
            fontSize: isTv ? 'clamp(11.5px, 0.88vw, 14px)' : '14px',
            fontWeight: 800,
            color: challenge.completed ? '#FFF7CC' : 'var(--snow)',
          }}
        >
          {challenge.statusLine}
        </div>

        {schedule.phase === 'day_off' && schedule.nextDoorMessage && (
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--gold-bright)',
              textAlign: 'center',
            }}
          >
            {schedule.nextDoorMessage}
          </div>
        )}
      </div>
    </section>
  );
};
