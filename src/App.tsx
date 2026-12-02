import React, { useEffect, useState } from 'react';
import type { CompetitionMode, ManagerSessionUser } from '../shared/types';
import { api } from './lib/api';
import { useLiveState } from './lib/useLiveState';
import { LoginScreen } from './components/manager/LoginScreen';
import { ManagerShell } from './components/manager/ManagerShell';
import { TvBoard } from './components/tv/TvBoard';

const TvRoute: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const mode: CompetitionMode = params.get('mode') === 'demo' ? 'demo' : 'live';

  const {
    snapshot,
    connectionState,
    lastUpdatedAt,
    activeCelebration,
    highlightedRepIds,
    leadGlowTeamId,
  } = useLiveState({
    mode,
    scope: 'display',
    enableAnimations: true,
  });

  if (!snapshot) {
    return (
      <div
        className="tv-root"
        style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}
      >
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 32, fontWeight: 800, color: '#FFE07D' }}>
          December to Remember: Santa&apos;s $5 Million Sleigh Run
        </div>
        <div style={{ marginTop: 10, fontSize: 18, color: '#D4F0FF' }}>
          Connecting to Branson Live Scoreboard…
        </div>
      </div>
    );
  }

  return (
    <TvBoard
      snapshot={snapshot}
      connectionState={connectionState}
      lastUpdatedAt={lastUpdatedAt}
      activeCelebration={activeCelebration}
      highlightedRepIds={highlightedRepIds}
      leadGlowTeamId={leadGlowTeamId}
    />
  );
};

export const App: React.FC = () => {
  const pathname = window.location.pathname;
  const isTvRoute = pathname === '/tv' || pathname.startsWith('/tv/');

  const [user, setUser] = useState<ManagerSessionUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(!isTvRoute);

  useEffect(() => {
    if (isTvRoute) return;
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });
    return () => {
      active = false;
    };
  }, [isTvRoute]);

  if (isTvRoute) {
    return <TvRoute />;
  }

  if (checkingAuth) {
    return (
      <div className="mgr-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="card card-gold" style={{ padding: 24, textAlign: 'center' }}>
          Loading Branson Sales Tracker…
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onSuccess={setUser} />;
  }

  return (
    <ManagerShell
      user={user}
      onLogout={async () => {
        await api.logout().catch(() => {});
        setUser(null);
      }}
    />
  );
};

export default App;
