import React from 'react';
import { formatCurrency, formatSellingDate } from '../../../shared/formatting';
import type { ChallengeEvaluation, CompetitionSnapshot } from '../../../shared/types';
import { ChallengeCard } from './ChallengeCard';

interface VillageCalendarSceneProps {
  snapshot: CompetitionSnapshot;
  isManagerView?: boolean;
  selectedDay?: number | null;
  onSelectDoor?: (dayNumber: number) => void;
}

export const VillageCalendarScene: React.FC<VillageCalendarSceneProps> = ({
  snapshot,
  isManagerView = false,
  selectedDay = null,
  onSelectDoor,
}) => {
  const { challenges, schedule, teams } = snapshot;

  const inspectedChallenge: ChallengeEvaluation | null =
    (selectedDay !== null ? challenges.find((c) => c.dayNumber === selectedDay) : null) ??
    snapshot.activeChallenge ??
    null;

  return (
    <div className={`village-calendar-grid ${isManagerView ? '' : 'tv-mode'}`}>
      {/* 22-Door North Pole Village Grid */}
      <div
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(245, 197, 66, 0.14), transparent 55%), rgba(8, 26, 42, 0.92)',
          border: '1.5px solid var(--border-gold)',
          borderRadius: 14,
          padding: isManagerView ? '16px' : '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          minHeight: 0,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--gold-bright)', letterSpacing: '0.1em' }}>
              NORTH POLE ADVENT VILLAGE · 22 SELLING DAYS
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: isManagerView ? 20 : 'clamp(16px, 1.4vw, 24px)', fontWeight: 800 }}>
              {schedule.phase === 'after_end'
                ? 'All 22 Doors Unlocked — Competition Complete'
                : schedule.phase === 'day_off' && schedule.nextDoorMessage
                  ? schedule.nextDoorMessage
                  : schedule.phase === 'before_start' && schedule.nextDoorMessage
                    ? schedule.nextDoorMessage
                    : `Day ${schedule.activeSellingDay} Door Open Today`}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
            <span className="badge badge-gold">
              {challenges.filter((c) => c.isUnlocked && c.completed).length} Completed
            </span>
            <span className="badge badge-ice">
              {challenges.filter((c) => c.isUnlocked).length} / 22 Open
            </span>
          </div>
        </div>

        {/* Village Roofline + 22 Windows */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
            gap: isManagerView ? 10 : 8,
            flex: 1,
            alignContent: 'start',
            overflowY: isManagerView ? 'visible' : 'hidden',
          }}
        >
          {challenges.map((ch) => {
            const isSelected = selectedDay === ch.dayNumber;
            const clickable = Boolean(onSelectDoor && (isManagerView || ch.isUnlocked));

            // Window appearance
            let bg = 'linear-gradient(180deg, #132535 0%, #0B1824 100%)';
            let borderColor = 'rgba(143, 211, 244, 0.2)';
            let boxShadow = 'none';

            if (ch.isToday) {
              bg = 'linear-gradient(180deg, rgba(245, 197, 66, 0.32) 0%, rgba(180, 122, 16, 0.25) 100%)';
              borderColor = '#FFE07D';
              boxShadow = '0 0 18px rgba(245, 197, 66, 0.45)';
            } else if (ch.isUnlocked && ch.completed) {
              bg = 'linear-gradient(180deg, rgba(22, 122, 86, 0.45) 0%, rgba(245, 197, 66, 0.2) 100%)';
              borderColor = '#F5C542';
            } else if (ch.isUnlocked) {
              bg = 'linear-gradient(180deg, rgba(196, 30, 58, 0.3) 0%, rgba(17, 45, 68, 0.8) 100%)';
              borderColor = 'rgba(255, 224, 125, 0.5)';
            }

            if (isSelected) {
              borderColor = '#FFFFFF';
              boxShadow = '0 0 0 2px #FFE07D';
            }

            return (
              <button
                key={ch.dayNumber}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectDoor?.(ch.dayNumber)}
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  padding: '9px 9px 8px',
                  borderRadius: '14px 14px 8px 8px',
                  background: bg,
                  border: `1.5px solid ${borderColor}`,
                  boxShadow,
                  color: 'var(--snow)',
                  cursor: clickable ? 'pointer' : 'default',
                  minHeight: isManagerView ? 96 : 'clamp(64px, 10.5vh, 102px)',
                  transition: 'transform 0.14s ease',
                  opacity: ch.isFuture && !isManagerView ? 0.72 : 1,
                }}
              >
                {/* Arched window mullions for shuttered future doors */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: isManagerView ? 19 : 'clamp(15px, 1.3vw, 21px)',
                      fontWeight: 700,
                      color: ch.isToday || ch.completed ? '#FFE07D' : ch.isUnlocked ? '#FFFFFF' : '#7B9BB3',
                      lineHeight: 1,
                    }}
                  >
                    #{ch.dayNumber}
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--ice-bright)' }}>
                    {formatSellingDate(ch.sellingDate, 'short')}
                  </span>
                </div>

                <div style={{ marginTop: 4 }}>
                  {ch.isFuture && !isManagerView ? (
                    <div style={{ fontSize: 11, color: '#7B9BB3', fontWeight: 700 }}>
                      Shuttered
                    </div>
                  ) : (
                    <>
                      <div
                        style={{
                          fontSize: isManagerView ? 12 : 'clamp(10px, 0.8vw, 12.5px)',
                          fontWeight: 800,
                          lineHeight: 1.2,
                          color: ch.isFuture ? '#B6D3E6' : '#FFFFFF',
                          overflow: 'hidden',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                        }}
                      >
                        {ch.title}
                      </div>
                      <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {ch.isToday && (
                          <span style={{ fontSize: 9.5, fontWeight: 900, background: '#F5C542', color: '#1A1203', padding: '1px 5px', borderRadius: 4 }}>
                            TODAY
                          </span>
                        )}
                        {ch.isUnlocked && ch.completed && (
                          <span style={{ fontSize: 9.5, fontWeight: 900, background: '#22C55E', color: '#052E16', padding: '1px 5px', borderRadius: 4 }}>
                            DONE
                          </span>
                        )}
                        {ch.isFuture && isManagerView && (
                          <span style={{ fontSize: 9.5, fontWeight: 800, background: 'rgba(143,211,244,0.2)', color: '#93D5FA', padding: '1px 5px', borderRadius: 4 }}>
                            PRIVATE
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Column: Selected / Active Door Details + After-Day-22 Final Standings */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        {inspectedChallenge && inspectedChallenge.title ? (
          <ChallengeCard
            schedule={
              selectedDay !== null && inspectedChallenge.dayNumber !== schedule.referenceChallengeDay
                ? {
                    ...schedule,
                    phase: inspectedChallenge.isToday ? 'selling_day' : 'day_off',
                    nextDoorMessage: inspectedChallenge.isFuture
                      ? 'Manager private preview — hidden from office TV until this selling date.'
                      : `Viewing Day ${inspectedChallenge.dayNumber} results`,
                  }
                : schedule
            }
            challenge={inspectedChallenge}
            variant={isManagerView ? 'manager' : 'tv'}
          />
        ) : (
          <ChallengeCard schedule={schedule} challenge={snapshot.activeChallenge} variant={isManagerView ? 'manager' : 'tv'} />
        )}

        {/* After Day 22: Show Final Team Prize Standings */}
        {schedule.phase === 'after_end' && (
          <div className="card card-gold" style={{ padding: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: 'var(--gold-bright)', letterSpacing: '0.08em', marginBottom: 8 }}>
              FINAL TEAM PRIZE STANDINGS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {teams.map((t) => (
                <div
                  key={t.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(6, 19, 30, 0.72)',
                    border: '1px solid rgba(245, 197, 66, 0.35)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                    <span>{t.name}</span>
                    <span className="tabular-nums">{formatCurrency(t.totalCents)}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--gold-bright)', fontWeight: 700, marginTop: 2 }}>
                    {t.tierLabel} · {t.tierStatusText}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    Recipients: {t.reps.map((r) => r.displayName).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
