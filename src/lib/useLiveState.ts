import { useCallback, useEffect, useRef, useState } from 'react';
import { getChicagoDateString } from '../../shared/formatting';
import type {
  CompetitionMode,
  CompetitionSnapshot,
  DisplayEventRecord,
} from '../../shared/types';
import { api } from './api';
import { playSleighBells } from './audio';

export type ConnectionState = 'connecting' | 'live' | 'reconnecting';

export interface ActiveCelebration {
  id: string;
  kind:
    | 'sale_added'
    | 'daily_total_updated'
    | 'daily_total_batch'
    | 'team_tier_unlocked'
    | 'rep_500k_unlocked'
    | 'all_reps_500k_unlocked'
    | 'office_5m_unlocked'
    | 'challenge_completed'
    | 'door_auto_reveal';
  payload: Record<string, unknown>;
  durationMs: number;
}

function getDoorSeenStorageKey(mode: CompetitionMode, sellingDate: string, dayNumber: number): string {
  return `sleigh_run_door_opened_${mode}_${sellingDate}_d${dayNumber}`;
}

function isCelebrationEvent(evt: DisplayEventRecord): ActiveCelebration | null {
  switch (evt.eventType) {
    case 'sale_added':
      return { id: `evt_${evt.id}`, kind: 'sale_added', payload: evt.payload, durationMs: 4200 };
    case 'daily_total_updated':
      return { id: `evt_${evt.id}`, kind: 'daily_total_updated', payload: evt.payload, durationMs: 4200 };
    case 'daily_total_batch':
      return { id: `evt_${evt.id}`, kind: 'daily_total_batch', payload: evt.payload, durationMs: 4800 };
    case 'team_tier_unlocked':
      return { id: `evt_${evt.id}`, kind: 'team_tier_unlocked', payload: evt.payload, durationMs: 6500 };
    case 'rep_500k_unlocked':
      return { id: `evt_${evt.id}`, kind: 'rep_500k_unlocked', payload: evt.payload, durationMs: 5200 };
    case 'all_reps_500k_unlocked':
      return { id: `evt_${evt.id}`, kind: 'all_reps_500k_unlocked', payload: evt.payload, durationMs: 6500 };
    case 'office_5m_unlocked':
      return { id: `evt_${evt.id}`, kind: 'office_5m_unlocked', payload: evt.payload, durationMs: 7500 };
    case 'challenge_completed':
      return { id: `evt_${evt.id}`, kind: 'challenge_completed', payload: evt.payload, durationMs: 5200 };
    default:
      return null;
  }
}

export function useLiveState(options: {
  mode: CompetitionMode;
  scope: 'display' | 'manager';
  enableAnimations?: boolean;
}) {
  const { mode, scope, enableAnimations = false } = options;
  const [snapshot, setSnapshot] = useState<CompetitionSnapshot | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [queue, setQueue] = useState<ActiveCelebration[]>([]);
  const [highlightedRepIds, setHighlightedRepIds] = useState<string[]>([]);
  const [leadGlowTeamId, setLeadGlowTeamId] = useState<string | null>(null);

  const lastSeenEventIdRef = useRef<number>(0);
  const initializedRef = useRef<boolean>(false);
  const lastChicagoDateRef = useRef<string>(getChicagoDateString());
  const audioEnabledRef = useRef<boolean>(false);

  const enqueueCelebration = useCallback((item: ActiveCelebration) => {
    setQueue((prev) => {
      if (prev.some((q) => q.id === item.id)) return prev;
      return [...prev, item];
    });
  }, []);

  const checkAutoOpenTodayDoor = useCallback(
    (snap: CompetitionSnapshot) => {
      if (!enableAnimations) return;
      if (snap.schedule.phase !== 'selling_day') return;
      const active = snap.activeChallenge;
      if (!active || !active.isToday || !active.title) return;

      const key = getDoorSeenStorageKey(snap.mode, active.sellingDate, active.dayNumber);
      try {
        if (window.localStorage.getItem(key) === '1') return;
        window.localStorage.setItem(key, '1');
      } catch {
        // storage unavailable, still animate once in memory
      }

      enqueueCelebration({
        id: `auto_door_${snap.mode}_${active.sellingDate}_${active.dayNumber}`,
        kind: 'door_auto_reveal',
        durationMs: 9500,
        payload: {
          dayNumber: active.dayNumber,
          sellingDate: active.sellingDate,
          title: active.title,
          description: active.description,
          dailyPrize: active.dailyPrize,
        },
      });
    },
    [enableAnimations, enqueueCelebration],
  );

  const applyEvents = useCallback(
    (events: DisplayEventRecord[], snap: CompetitionSnapshot) => {
      if (!enableAnimations || events.length === 0) return;

      const newRepHighlights: string[] = [];
      let newLeadTeam: string | null = null;
      const newCelebrations: ActiveCelebration[] = [];

      for (const evt of events) {
        if (evt.id <= lastSeenEventIdRef.current) continue;
        lastSeenEventIdRef.current = evt.id;

        if (evt.eventType === 'lead_change' && typeof evt.payload.leadTeamId === 'string') {
          newLeadTeam = evt.payload.leadTeamId;
        }
        if (evt.eventType === 'sale_added' && typeof evt.payload.repId === 'string') {
          newRepHighlights.push(evt.payload.repId);
        }
        if (evt.eventType === 'daily_total_updated' && typeof evt.payload.repId === 'string') {
          newRepHighlights.push(evt.payload.repId);
        }
        if (evt.eventType === 'daily_total_batch' && Array.isArray(evt.payload.affectedRepIds)) {
          for (const id of evt.payload.affectedRepIds) {
            if (typeof id === 'string') newRepHighlights.push(id);
          }
        }

        const cel = isCelebrationEvent(evt);
        if (cel) {
          newCelebrations.push(cel);
        }
      }

      if (newRepHighlights.length > 0) {
        setHighlightedRepIds(newRepHighlights);
        setTimeout(() => setHighlightedRepIds([]), 2800);
      }
      if (newLeadTeam) {
        setLeadGlowTeamId(newLeadTeam);
        setTimeout(() => setLeadGlowTeamId(null), 3500);
      }
      if (newCelebrations.length > 0) {
        for (const c of newCelebrations) {
          enqueueCelebration(c);
        }
        if (snap.settings.audioEnabled) {
          const hasBig = newCelebrations.some((c) =>
            ['team_tier_unlocked', 'rep_500k_unlocked', 'office_5m_unlocked', 'all_reps_500k_unlocked'].includes(c.kind),
          );
          playSleighBells(hasBig ? 'celebration' : 'sale');
        }
      }
    },
    [enableAnimations, enqueueCelebration],
  );

  const refresh = useCallback(async () => {
    try {
      const snap =
        scope === 'manager'
          ? await api.getManagerState(mode)
          : await api.getDisplayState(mode);
      audioEnabledRef.current = snap.settings.audioEnabled;
      if (!initializedRef.current) {
        initializedRef.current = true;
        lastSeenEventIdRef.current = snap.latestEventId;
      }
      setSnapshot(snap);
      setLastUpdatedAt(snap.generatedAt);
      checkAutoOpenTodayDoor(snap);
    } catch {
      // Keep last known score visible
    }
  }, [mode, scope, checkAutoOpenTodayDoor]);

  // Reset cursor when mode changes
  useEffect(() => {
    initializedRef.current = false;
    lastSeenEventIdRef.current = 0;
    setQueue([]);
    setHighlightedRepIds([]);
    setLeadGlowTeamId(null);
  }, [mode, scope]);

  // SSE subscription with automatic reconnect
  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const url =
      scope === 'manager'
        ? `/api/manager/stream?mode=${mode}`
        : `/api/display/stream?mode=${mode}`;

    const connect = () => {
      if (closed) return;
      setConnectionState(initializedRef.current ? 'reconnecting' : 'connecting');

      source = new EventSource(url, { withCredentials: true });

      source.addEventListener('snapshot', (e) => {
        if (closed) return;
        attempt = 0;
        const snap = JSON.parse((e as MessageEvent).data) as CompetitionSnapshot;
        audioEnabledRef.current = snap.settings.audioEnabled;
        // On initial connect OR reconnect, jump immediately to current standings & do NOT replay past celebrations
        if (!initializedRef.current) {
          initializedRef.current = true;
          lastSeenEventIdRef.current = snap.latestEventId;
        } else {
          lastSeenEventIdRef.current = Math.max(lastSeenEventIdRef.current, snap.latestEventId);
        }
        setSnapshot(snap);
        setLastUpdatedAt(snap.generatedAt);
        setConnectionState('live');
        checkAutoOpenTodayDoor(snap);
      });

      source.addEventListener('update', (e) => {
        if (closed) return;
        const parsed = JSON.parse((e as MessageEvent).data) as {
          snapshot: CompetitionSnapshot;
          events: DisplayEventRecord[];
        };
        audioEnabledRef.current = parsed.snapshot.settings.audioEnabled;
        setSnapshot(parsed.snapshot);
        setLastUpdatedAt(parsed.snapshot.generatedAt);
        setConnectionState('live');
        applyEvents(parsed.events ?? [], parsed.snapshot);
        checkAutoOpenTodayDoor(parsed.snapshot);
      });

      source.addEventListener('ping', () => {
        if (!closed) setConnectionState('live');
      });

      source.onerror = () => {
        if (closed) return;
        setConnectionState('reconnecting');
        source?.close();
        attempt += 1;
        const delay = Math.min(8000, 1000 * Math.pow(1.6, Math.min(attempt, 5)));
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      source?.close();
    };
  }, [mode, scope, applyEvents, checkAutoOpenTodayDoor]);

  // Overnight rollover watcher: if TV stays on overnight in America/Chicago, switch automatically when next selling date arrives!
  useEffect(() => {
    const interval = setInterval(() => {
      const nowDate = getChicagoDateString(new Date());
      if (nowDate !== lastChicagoDateRef.current) {
        lastChicagoDateRef.current = nowDate;
        refresh();
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, [refresh]);

  // Process celebration queue one item at a time
  const activeCelebration = queue[0] ?? null;

  useEffect(() => {
    if (!activeCelebration) return;
    if (activeCelebration.kind === 'door_auto_reveal' && audioEnabledRef.current) {
      playSleighBells('door');
    }
    const timer = setTimeout(() => {
      setQueue((prev) => prev.slice(1));
    }, activeCelebration.durationMs);
    return () => clearTimeout(timer);
  }, [activeCelebration]);

  const dismissCelebration = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  return {
    snapshot,
    setSnapshot,
    connectionState,
    lastUpdatedAt,
    refresh,
    activeCelebration,
    dismissCelebration,
    enqueueCelebration,
    highlightedRepIds,
    leadGlowTeamId,
  };
}
