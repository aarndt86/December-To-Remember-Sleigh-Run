import React from 'react';
import { formatCurrency, formatSellingDate } from '../../../shared/formatting';
import type { ActiveCelebration } from '../../lib/useLiveState';
import {
  BlitzenEmblemSvg,
  DinnerBellPrizeSvg,
  GoldStockingStarSvg,
  NorthPoleVillageSvg,
  RudolphEmblemSvg,
  SantaGiftBoxSvg,
} from '../svg/BroadcastArt';

interface CelebrationOverlayProps {
  celebration: ActiveCelebration | null;
  onDismiss?: () => void;
}

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({ celebration, onDismiss }) => {
  if (!celebration) return null;
  const p = celebration.payload;

  // Compact top-center broadcast spotlight for sales / daily totals so standings stay visible
  if (
    celebration.kind === 'sale_added' ||
    celebration.kind === 'daily_total_updated' ||
    celebration.kind === 'daily_total_batch'
  ) {
    const teamId = String(p.teamId ?? '');
    const isRudolph = teamId === 'team_rudolph';
    const isBlitzen = teamId === 'team_blitzen';
    const headline = String(p.headline ?? 'Scoreboard Updated!');

    return (
      <div
        role="status"
        aria-live="polite"
        onClick={onDismiss}
        style={{
          position: 'absolute',
          top: 'clamp(74px, 10vh, 118px)',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 40,
          maxWidth: '88%',
          animation: 'spotlight-enter 0.35s ease-out',
          cursor: onDismiss ? 'pointer' : 'default',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 26px',
            borderRadius: 16,
            background: isRudolph
              ? 'linear-gradient(135deg, rgba(164, 20, 44, 0.96), rgba(92, 10, 26, 0.96))'
              : isBlitzen
                ? 'linear-gradient(135deg, rgba(16, 92, 64, 0.96), rgba(8, 48, 34, 0.96))'
                : 'linear-gradient(135deg, rgba(15, 42, 66, 0.97), rgba(9, 25, 40, 0.97))',
            border: '2.5px solid #FFE07D',
            boxShadow: '0 14px 40px rgba(0, 0, 0, 0.65), 0 0 28px rgba(245, 197, 66, 0.4)',
          }}
        >
          {isRudolph && <RudolphEmblemSvg size={44} />}
          {isBlitzen && <BlitzenEmblemSvg size={44} />}
          <div>
            <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.12em', color: '#FFE07D' }}>
              {celebration.kind === 'sale_added'
                ? 'NEW DELIVERY ON THE SLEIGH'
                : `SELLING DAY ${String(p.sellingDay ?? '')} PRODUCTION UPDATE`}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(20px, 2.2vw, 34px)',
                fontWeight: 700,
                color: '#FFFFFF',
                lineHeight: 1.1,
              }}
            >
              {headline}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Full center broadcast modal card for major milestones & automatic daily door reveal
  return (
    <div
      role="status"
      aria-live="polite"
      onClick={onDismiss}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 45,
        background: 'rgba(4, 12, 20, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        animation: 'spotlight-enter 0.35s ease-out',
      }}
    >
      <div
        style={{
          maxWidth: 740,
          width: '100%',
          background:
            'radial-gradient(circle at 50% 0%, rgba(245, 197, 66, 0.25), transparent 60%), linear-gradient(180deg, #102B42 0%, #081826 100%)',
          border: '3px solid #FFE07D',
          borderRadius: 24,
          padding: '28px 32px',
          textAlign: 'center',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.75), 0 0 42px rgba(245, 197, 66, 0.38)',
        }}
      >
        {celebration.kind === 'team_tier_unlocked' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              {Number(p.tierLevel) === 1 && <SantaGiftBoxSvg prize="polo" />}
              {Number(p.tierLevel) === 2 && <SantaGiftBoxSvg prize="backpack" />}
              {Number(p.tierLevel) === 3 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <div style={{ width: 120, height: 120 }}>
                    <NorthPoleVillageSvg lit />
                  </div>
                  <DinnerBellPrizeSvg size={88} lit ringing />
                </div>
              )}
            </div>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.14em', color: '#FFE07D' }}>
              TIER {String(p.tierLevel)} PRIZE UNLOCKED
            </div>
            <h2
              style={{
                margin: '8px 0 10px',
                fontFamily: 'var(--font-serif)',
                fontSize: 'clamp(26px, 2.8vw, 44px)',
                color: '#FFFFFF',
              }}
            >
              {String(p.headline ?? '')}
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: 18, color: '#D4F0FF', fontWeight: 700 }}>
              Team Total: {formatCurrency(Number(p.teamTotalCents ?? 0))}
            </p>
            {Array.isArray(p.earnedItems) && (
              <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
                {(p.earnedItems as string[]).map((item) => (
                  <span key={item} className="badge badge-gold" style={{ fontSize: 14, padding: '6px 14px' }}>
                    {item}
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        {celebration.kind === 'rep_500k_unlocked' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
              <GoldStockingStarSvg size={96} lit />
            </div>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.14em', color: '#FFE07D' }}>
              INDIVIDUAL MILESTONE · GOLD STOCKING STAR
            </div>
            <h2 style={{ margin: '10px 0 8px', fontFamily: 'var(--font-serif)', fontSize: 'clamp(26px, 2.8vw, 44px)' }}>
              {String(p.headline ?? '')}
            </h2>
            <p style={{ margin: 0, fontSize: 20, color: '#D4F0FF', fontWeight: 700 }}>
              {String(p.teamName ?? '')} · {formatCurrency(Number(p.totalCents ?? 0))}
            </p>
          </>
        )}

        {celebration.kind === 'all_reps_500k_unlocked' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              {Array.from({ length: 10 }, (_, idx) => (
                <GoldStockingStarSvg key={idx} size={46} lit />
              ))}
            </div>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.14em', color: '#FFE07D' }}>
              ALL 10 STOCKINGS ILLUMINATED
            </div>
            <h2 style={{ margin: '8px 0 0', fontFamily: 'var(--font-serif)', fontSize: 'clamp(26px, 2.8vw, 42px)' }}>
              {String(p.headline ?? '')}
            </h2>
          </>
        )}

        {celebration.kind === 'office_5m_unlocked' && (
          <>
            <div style={{ width: 170, height: 150, margin: '0 auto 10px' }}>
              <NorthPoleVillageSvg lit />
            </div>
            <div style={{ fontSize: 14, fontWeight: 900, letterSpacing: '0.16em', color: '#FFE07D' }}>
              $5,000,000 COMBINED OFFICE GOAL REACHED
            </div>
            <h2 style={{ margin: '10px 0 8px', fontFamily: 'var(--font-serif)', fontSize: 'clamp(30px, 3.2vw, 52px)', color: '#FFF4B8' }}>
              Branson brought Santa home!
            </h2>
            <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#FFFFFF' }}>
              Office Total: {formatCurrency(Number(p.officeTotalCents ?? 500_000_000))}
            </p>
          </>
        )}

        {celebration.kind === 'challenge_completed' && (
          <>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.14em', color: '#FFE07D' }}>
              DAY {String(p.dayNumber ?? '')} ADVENT CHALLENGE COMPLETE
            </div>
            <h2 style={{ margin: '10px 0 8px', fontFamily: 'var(--font-serif)', fontSize: 'clamp(26px, 2.8vw, 44px)', color: '#FFF4B8' }}>
              {String(p.headline ?? '')}
            </h2>
            {Boolean(p.dailyPrize) && (
              <div className="badge badge-gold" style={{ fontSize: 16, padding: '7px 16px' }}>
                Daily Prize Unlocked: {String(p.dailyPrize)}
              </div>
            )}
          </>
        )}

        {celebration.kind === 'door_auto_reveal' && (
          <>
            <div
              style={{
                width: 92,
                height: 112,
                margin: '0 auto 14px',
                borderRadius: '46px 46px 8px 8px',
                border: '3px solid #FFE07D',
                background: 'radial-gradient(circle, #FFF3B0 0%, #D99B18 75%)',
                boxShadow: '0 0 36px rgba(255, 224, 125, 0.75)',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: '#8F162A',
                  borderRight: '2px solid #FFE07D',
                  transformOrigin: 'left center',
                  animation: 'door-swing 1.2s ease-out forwards',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'var(--font-display)',
                  fontSize: 30,
                  fontWeight: 700,
                  color: '#FFE07D',
                }}
              >
                {String(p.dayNumber ?? '')}
              </div>
            </div>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.14em', color: '#FFE07D' }}>
              OPENING TODAY&apos;S ADVENT DOOR · DAY {String(p.dayNumber ?? '')} OF 22 ·{' '}
              {formatSellingDate(String(p.sellingDate ?? ''), 'weekday_short')}
            </div>
            <h2 style={{ margin: '10px 0 8px', fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 3vw, 46px)' }}>
              {String(p.title ?? '')}
            </h2>
            <p style={{ margin: '0 auto', maxWidth: 560, fontSize: 'clamp(16px, 1.5vw, 24px)', color: '#D4F0FF', fontWeight: 700 }}>
              {String(p.description ?? '')}
            </p>
            {Boolean(p.dailyPrize) && (
              <div style={{ marginTop: 14 }}>
                <span className="badge badge-gold" style={{ fontSize: 16, padding: '7px 16px' }}>
                  Today&apos;s Daily Prize: {String(p.dailyPrize)}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
