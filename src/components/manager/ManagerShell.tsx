import React, { useState } from 'react';
import {
  Calendar,
  DollarSign,
  FlaskConical,
  History,
  LogOut,
  Monitor,
  Radio,
} from 'lucide-react';
import { formatCurrency } from '../../../shared/formatting';
import type { CompetitionMode, ManagerSessionUser } from '../../../shared/types';
import { useLiveState } from '../../lib/useLiveState';
import { BlitzenEmblemSvg, RudolphEmblemSvg } from '../svg/BroadcastArt';
import { AdventCalendarTab } from './AdventCalendarTab';
import { EnterVolumeTab } from './EnterVolumeTab';
import { HistorySettingsTab } from './HistorySettingsTab';
import { LiveTrackerTab } from './LiveTrackerTab';

type ManagerTab = 'enter_volume' | 'live_tracker' | 'advent_calendar' | 'history_settings';

interface ManagerShellProps {
  user: ManagerSessionUser;
  onLogout: () => void;
}

export const ManagerShell: React.FC<ManagerShellProps> = ({ user, onLogout }) => {
  const [tab, setTab] = useState<ManagerTab>('enter_volume');
  const [mode, setMode] = useState<CompetitionMode>('live');

  const {
    snapshot,
    setSnapshot,
    connectionState,
    lastUpdatedAt,
    refresh,
    activeCelebration,
    dismissCelebration,
    highlightedRepIds,
    leadGlowTeamId,
  } = useLiveState({
    mode,
    scope: 'manager',
    enableAnimations: tab === 'live_tracker',
  });

  if (!snapshot) {
    return (
      <div className="mgr-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <div className="card card-gold" style={{ textAlign: 'center', padding: 28 }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, fontWeight: 800 }}>
            Loading Santa&apos;s $5M Sleigh Run…
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`mgr-shell ${snapshot.settings.reducedMotion ? 'reduced-motion' : ''}`}>
      {/* Prominent Demo Mode Banner */}
      {mode === 'demo' && (
        <div className="demo-banner">
          <span>
            DEMO MODE ACTIVE — Changes here are isolated from Live Branson competition data
          </span>
          <button
            type="button"
            className="btn"
            style={{ background: '#1A1203', color: '#FEF3C7', padding: '4px 12px', fontSize: 12 }}
            onClick={() => setMode('live')}
          >
            Return to Live Mode
          </button>
        </div>
      )}

      {/* Manager Header + 4 Primary Tabs */}
      <header className="mgr-header">
        <div className="mgr-header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <RudolphEmblemSvg size={30} />
              <BlitzenEmblemSvg size={30} />
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 16, fontWeight: 800, lineHeight: 1.15 }}>
                Santa&apos;s $5M Sleigh Run
              </div>
              <div style={{ fontSize: 12, color: 'var(--ice-bright)', fontWeight: 600 }}>
                Office: <strong className="tabular-nums">{formatCurrency(snapshot.office.totalCents)}</strong> ·{' '}
                {snapshot.office.leadStatusText}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className={`badge ${connectionState === 'live' ? 'badge-blitzen' : 'badge-gold'}`}
              title="Real-time connection status"
            >
              <Radio size={12} />
              {connectionState === 'live' ? 'Live Sync' : 'Reconnecting'}
            </span>

            <button
              type="button"
              className={`btn ${mode === 'demo' ? 'btn-gold' : 'btn-ghost'}`}
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => setMode(mode === 'live' ? 'demo' : 'live')}
            >
              <FlaskConical size={14} />
              {mode === 'demo' ? 'Demo Mode' : 'Live Mode'}
            </button>

            <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
              {user.displayName}
            </span>

            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '6px 10px', fontSize: 12.5 }}
              onClick={onLogout}
              title="Sign out"
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>

        {/* 4 Clearly Labeled Tabs */}
        <nav className="mgr-tabs" aria-label="Manager Navigation">
          <button
            type="button"
            className={`mgr-tab-btn ${tab === 'enter_volume' ? 'active' : ''}`}
            onClick={() => setTab('enter_volume')}
          >
            <DollarSign size={16} />
            <span>Enter Volume</span>
          </button>

          <button
            type="button"
            className={`mgr-tab-btn ${tab === 'live_tracker' ? 'active' : ''}`}
            onClick={() => setTab('live_tracker')}
          >
            <Monitor size={16} />
            <span>Live Tracker</span>
          </button>

          <button
            type="button"
            className={`mgr-tab-btn ${tab === 'advent_calendar' ? 'active' : ''}`}
            onClick={() => setTab('advent_calendar')}
          >
            <Calendar size={16} />
            <span>Advent Calendar</span>
          </button>

          <button
            type="button"
            className={`mgr-tab-btn ${tab === 'history_settings' ? 'active' : ''}`}
            onClick={() => setTab('history_settings')}
          >
            <History size={16} />
            <span>History &amp; Settings</span>
          </button>
        </nav>
      </header>

      <main className="mgr-main">
        {tab === 'enter_volume' && (
          <EnterVolumeTab snapshot={snapshot} onSnapshotUpdated={setSnapshot} />
        )}

        {tab === 'live_tracker' && (
          <LiveTrackerTab
            snapshot={snapshot}
            connectionState={connectionState}
            lastUpdatedAt={lastUpdatedAt}
            activeCelebration={activeCelebration}
            onDismissCelebration={dismissCelebration}
            highlightedRepIds={highlightedRepIds}
            leadGlowTeamId={leadGlowTeamId}
            onRefresh={refresh}
          />
        )}

        {tab === 'advent_calendar' && (
          <AdventCalendarTab snapshot={snapshot} onRefresh={refresh} />
        )}

        {tab === 'history_settings' && (
          <HistorySettingsTab
            snapshot={snapshot}
            mode={mode}
            onModeChange={setMode}
            onSnapshotUpdated={setSnapshot}
            onRefresh={refresh}
          />
        )}
      </main>
    </div>
  );
};
