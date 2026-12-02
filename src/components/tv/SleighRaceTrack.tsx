import React from 'react';
import { TOTAL_SELLING_DAYS } from '../../../shared/constants';
import { formatCurrency } from '../../../shared/formatting';
import type { TeamStanding } from '../../../shared/types';
import {
  BackpackPrizeSvg,
  BlitzenSleighSvg,
  BransonLodgeSvg,
  DinnerBellPrizeSvg,
  NorthPoleVillageSvg,
  PoloPrizeSvg,
  RudolphSleighSvg,
} from '../svg/BroadcastArt';

interface SleighRaceTrackProps {
  teams: TeamStanding[];
  effectivePaceDay: number;
  officeReached5m: boolean;
}

export const SleighRaceTrack: React.FC<SleighRaceTrackProps> = ({
  teams,
  effectivePaceDay,
  officeReached5m,
}) => {
  const helpers = teams.find((t) => t.id === 'team_rudolph');
  const snowBalls = teams.find((t) => t.id === 'team_blitzen');

  const pacePercent = Math.max(0, Math.min(100, (effectivePaceDay / TOTAL_SELLING_DAYS) * 100));
  const anyTier1 = teams.some((t) => t.tierLevel >= 1);
  const anyTier2 = teams.some((t) => t.tierLevel >= 2);
  const anyTier3 = teams.some((t) => t.tierLevel >= 3);

  const helpersLeft = Math.max(3, Math.min(97, (helpers?.clampedSleighRatio ?? 0) * 100));
  const snowBallsLeft = Math.max(3, Math.min(97, (snowBalls?.clampedSleighRatio ?? 0) * 100));

  return (
    <section className="tv-race-panel" aria-label="Two-lane sleigh race">
      <div className="tv-race-header">
        <span>BRANSON SALES LODGE (0%)</span>
        <span style={{ color: 'var(--gold-bright)' }}>
          GIRLS vs GUYS · SANTA&apos;S LITTLE HELPERS ({formatCurrency(helpers?.goalCents ?? 200_000_000, { compact: true })}) vs SNOW BALLS ({formatCurrency(snowBalls?.goalCents ?? 300_000_000, { compact: true })}) · TIERS AT 80% · 90% · 100%
        </span>
        <span>NORTH POLE VILLAGE (100%)</span>
      </div>

      <div className="tv-race-stage">
        {/* Left: Branson Lodge */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <BransonLodgeSvg />
        </div>

        {/* Center: Two Lanes + Pace Flag + Staggered Prize Markers */}
        <div className="tv-lanes-wrapper">
          {/* Subtle milestone grid lines */}
          {[25, 50, 75].map((pct) => (
            <div
              key={pct}
              style={{
                position: 'absolute',
                left: `${pct}%`,
                top: '18px',
                bottom: '14px',
                borderLeft: '1px dashed rgba(143, 211, 244, 0.16)',
                pointerEvents: 'none',
              }}
            />
          ))}

          {/* Gold Pace Flag at active selling day / 22 */}
          {effectivePaceDay > 0 && (
            <div
              style={{
                position: 'absolute',
                left: `${pacePercent}%`,
                top: 0,
                bottom: '6px',
                width: '2px',
                background: 'linear-gradient(180deg, #FFE07D, rgba(245, 197, 66, 0.4))',
                zIndex: 4,
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '-2px',
                  left: '2px',
                  background: '#F5C542',
                  color: '#1A1203',
                  fontWeight: 900,
                  fontSize: 'clamp(9px, 0.72vw, 12px)',
                  padding: '2px 7px',
                  borderRadius: '0 6px 6px 0',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
                }}
              >
                PACE · DAY {effectivePaceDay}
              </div>
            </div>
          )}

          {/* Tier 1 Marker: 80% — Top staggered */}
          <div
            style={{
              position: 'absolute',
              left: '80%',
              top: 0,
              bottom: '12px',
              borderLeft: `2px dashed ${anyTier1 ? '#FFE07D' : 'rgba(245, 197, 66, 0.5)'}`,
              zIndex: 3,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: '-4px',
                transform: 'translateX(-50%)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: anyTier1 ? 'rgba(196, 30, 58, 0.92)' : 'rgba(10, 29, 44, 0.92)',
                border: `1.5px solid ${anyTier1 ? '#FFE07D' : 'rgba(143, 211, 244, 0.4)'}`,
                borderRadius: '999px',
                padding: '1px 7px 1px 4px',
                whiteSpace: 'nowrap',
                fontSize: 'clamp(9px, 0.7vw, 11.5px)',
                fontWeight: 800,
                color: anyTier1 ? '#FFE07D' : '#D4F0FF',
              }}
            >
              <PoloPrizeSvg size={18} lit={anyTier1} />
              <span>80% Polos</span>
            </div>
          </div>

          {/* Tier 2 Marker: 90% — Bottom staggered */}
          <div
            style={{
              position: 'absolute',
              left: '90%',
              top: '18px',
              bottom: '-2px',
              borderLeft: `2px dashed ${anyTier2 ? '#FFE07D' : 'rgba(143, 211, 244, 0.5)'}`,
              zIndex: 3,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                bottom: '-3px',
                transform: 'translateX(-50%)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: anyTier2 ? 'rgba(17, 94, 66, 0.94)' : 'rgba(10, 29, 44, 0.94)',
                border: `1.5px solid ${anyTier2 ? '#FFE07D' : 'rgba(143, 211, 244, 0.4)'}`,
                borderRadius: '999px',
                padding: '1px 7px 1px 4px',
                whiteSpace: 'nowrap',
                fontSize: 'clamp(9px, 0.7vw, 11.5px)',
                fontWeight: 800,
                color: anyTier2 ? '#FFE07D' : '#D4F0FF',
              }}
            >
              <BackpackPrizeSvg size={18} lit={anyTier2} />
              <span>90% Packs</span>
            </div>
          </div>

          {/* Tier 3 Marker: 100% — Top right */}
          <div
            style={{
              position: 'absolute',
              left: '100%',
              top: 0,
              bottom: '12px',
              borderLeft: `2.5px solid ${anyTier3 ? '#FFE07D' : 'rgba(245, 197, 66, 0.65)'}`,
              zIndex: 3,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: '-4px',
                right: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: anyTier3 ? 'rgba(180, 124, 16, 0.95)' : 'rgba(10, 29, 44, 0.95)',
                border: `1.5px solid ${anyTier3 ? '#FFF3B0' : 'rgba(245, 197, 66, 0.6)'}`,
                borderRadius: '999px',
                padding: '1px 7px 1px 4px',
                whiteSpace: 'nowrap',
                fontSize: 'clamp(9px, 0.7vw, 11.5px)',
                fontWeight: 800,
                color: '#FFF7CC',
              }}
            >
              <DinnerBellPrizeSvg size={18} lit={anyTier3} />
              <span>100% Outing</span>
            </div>
          </div>

          {/* Lane 1: Santa's Little Helpers (Girls) */}
          <div
            className="tv-lane rudolph"
            aria-label={`${helpers?.name ?? "Santa's Little Helpers"} lane at ${formatCurrency(helpers?.totalCents ?? 0)}`}
          >
            <div
              className="tv-lane-fill"
              style={{ width: `${(helpers?.clampedSleighRatio ?? 0) * 100}%` }}
            />
            <span
              style={{
                position: 'relative',
                zIndex: 2,
                marginLeft: helpersLeft < 14 ? '82px' : '0px',
                transition: 'margin-left 0.4s ease',
                fontWeight: 900,
                fontSize: 'clamp(10.5px, 0.9vw, 14.5px)',
                letterSpacing: '0.05em',
                color: '#FFE5EA',
                textShadow: '0 1px 6px rgba(0,0,0,0.85)',
              }}
            >
              {(helpers?.name ?? "Santa's Little Helpers").toUpperCase()}
            </span>
            <div className="tv-sleigh-runner" style={{ left: `${helpersLeft}%` }}>
              <RudolphSleighSvg width={78} />
              {helpers && helpers.totalCents > helpers.goalCents && (
                <span
                  style={{
                    marginTop: '-6px',
                    background: '#F5C542',
                    color: '#1A1203',
                    fontSize: '10px',
                    fontWeight: 900,
                    padding: '1px 6px',
                    borderRadius: '999px',
                  }}
                >
                  +{formatCurrency(helpers.totalCents - helpers.goalCents, { compact: true })}
                </span>
              )}
            </div>
          </div>

          {/* Lane 2: Snow Balls (Guys) */}
          <div
            className="tv-lane blitzen"
            aria-label={`${snowBalls?.name ?? 'Snow Balls'} lane at ${formatCurrency(snowBalls?.totalCents ?? 0)}`}
          >
            <div
              className="tv-lane-fill"
              style={{ width: `${(snowBalls?.clampedSleighRatio ?? 0) * 100}%` }}
            />
            <span
              style={{
                position: 'relative',
                zIndex: 2,
                marginLeft: snowBallsLeft < 14 ? '82px' : '0px',
                transition: 'margin-left 0.4s ease',
                fontWeight: 900,
                fontSize: 'clamp(10.5px, 0.9vw, 14.5px)',
                letterSpacing: '0.05em',
                color: '#DCFFF2',
                textShadow: '0 1px 6px rgba(0,0,0,0.85)',
              }}
            >
              {(snowBalls?.name ?? 'Snow Balls').toUpperCase()}
            </span>
            <div className="tv-sleigh-runner" style={{ left: `${snowBallsLeft}%` }}>
              <BlitzenSleighSvg width={78} />
              {snowBalls && snowBalls.totalCents > snowBalls.goalCents && (
                <span
                  style={{
                    marginTop: '-6px',
                    background: '#F5C542',
                    color: '#1A1203',
                    fontSize: '10px',
                    fontWeight: 900,
                    padding: '1px 6px',
                    borderRadius: '999px',
                  }}
                >
                  +{formatCurrency(snowBalls.totalCents - snowBalls.goalCents, { compact: true })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Glowing North Pole Village */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <NorthPoleVillageSvg lit={anyTier3 || officeReached5m} />
        </div>
      </div>
    </section>
  );
};
