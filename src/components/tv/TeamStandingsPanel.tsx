import React from 'react';
import { formatCurrency } from '../../../shared/formatting';
import type { TeamStanding } from '../../../shared/types';
import {
  BackpackPrizeSvg,
  BlitzenEmblemSvg,
  DinnerBellPrizeSvg,
  GoldStockingStarSvg,
  PoloPrizeSvg,
  RudolphEmblemSvg,
} from '../svg/BroadcastArt';
import { RollingNumber } from './RollingNumber';

interface TeamStandingsPanelProps {
  team: TeamStanding;
  isLeader: boolean;
  leadGlow: boolean;
  highlightedRepIds: string[];
  reducedMotion: boolean;
}

export const TeamStandingsPanel: React.FC<TeamStandingsPanelProps> = ({
  team,
  isLeader,
  leadGlow,
  highlightedRepIds,
  reducedMotion,
}) => {
  const isRudolph = team.id === 'team_rudolph';
  const variant = isRudolph ? 'rudolph' : 'blitzen';

  return (
    <section
      className={`tv-team-card ${variant} ${leadGlow ? 'lead-glow' : ''}`}
      aria-label={`${team.name} standings`}
    >
      {/* Team Header */}
      <div className="tv-team-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          {isRudolph ? <RudolphEmblemSvg size={38} /> : <BlitzenEmblemSvg size={38} />}
          <div style={{ minWidth: 0 }}>
            <div className="tv-team-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{team.name}</span>
              {isLeader && (
                <span
                  style={{
                    fontSize: 'clamp(9px, 0.72vw, 12px)',
                    background: '#F5C542',
                    color: '#1A1203',
                    padding: '2px 7px',
                    borderRadius: '999px',
                    fontFamily: 'var(--font-sans)',
                    fontWeight: 900,
                    letterSpacing: '0.05em',
                  }}
                >
                  LEAD
                </span>
              )}
            </div>
            <div style={{ fontSize: 'clamp(10px, 0.8vw, 13px)', color: 'rgba(255,255,255,0.82)', fontWeight: 600 }}>
              Goal: {formatCurrency(team.goalCents)} ({Math.round(team.sleighPositionRatio * 100)}%) · {team.reps.length} reps
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <RollingNumber cents={team.totalCents} reducedMotion={reducedMotion} className="tv-team-total" />
        </div>
      </div>

      {/* Team Prize Package Status + Tier Icons */}
      <div className="tv-tier-strip">
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {team.tierStatusText}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }} title={team.tierLabel}>
          <PoloPrizeSvg size={22} lit={team.tierLevel >= 1} />
          <BackpackPrizeSvg size={22} lit={team.tierLevel >= 2} />
          <DinnerBellPrizeSvg size={22} lit={team.tierLevel >= 3} />
        </div>
      </div>

      {/* 5 Individual Reps in Stable Roster Order */}
      <div className="tv-reps-list">
        {team.reps.map((rep) => {
          const isHighlighted = highlightedRepIds.includes(rep.id);
          return (
            <div
              key={rep.id}
              className={`tv-rep-row ${isHighlighted ? 'highlighted' : ''} ${rep.reached500k ? 'club-500k' : ''}`}
            >
              <div className="tv-rep-name">
                <span>{rep.displayName}</span>
                {rep.reached500k && <GoldStockingStarSvg size={22} lit />}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div className="tv-progress-track">
                  <div
                    className={`tv-progress-fill ${rep.reached500k ? 'gold' : variant}`}
                    style={{ width: `${Math.round(rep.progressRatio * 100)}%` }}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 6,
                    fontSize: 'clamp(9.5px, 0.72vw, 12px)',
                    color: 'var(--text-muted)',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>{rep.reached500k ? '100%' : `${Math.round(rep.progressRatio * 100)}% of $500K`}</span>
                  <span style={{ color: rep.reached500k ? '#FFE07D' : undefined }}>
                    {rep.reached500k
                      ? "Santa's $500K Club!"
                      : `${formatCurrency(rep.remainingTo500kCents)} to go`}
                  </span>
                </div>
              </div>

              <div>
                <div className="tv-rep-amount">
                  <RollingNumber cents={rep.totalCents} reducedMotion={reducedMotion} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
