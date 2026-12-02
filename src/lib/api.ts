import type {
  AdventChallengeConfig,
  CompetitionMode,
  CompetitionSnapshot,
  DailyTotalConflict,
  DailyTotalRowInput,
  DisplaySettings,
  EntryType,
  LedgerEntryRecord,
  ManagerSessionUser,
  RepRecord,
  SellingDayRecord,
  TeamId,
} from '../../shared/types';

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(res.status, String(data.error ?? `Request failed (${res.status})`), data);
  }
  return data as T;
}

export function createMutationId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `mut_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const api = {
  // Auth
  getMe: () => requestJson<{ user: ManagerSessionUser | null }>('/api/auth/me'),
  login: (username: string, password: string) =>
    requestJson<{ user: ManagerSessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Public display
  getDisplayState: (mode: CompetitionMode) =>
    requestJson<CompetitionSnapshot>(`/api/display/state?mode=${mode}`),

  // Manager state
  getManagerState: (mode: CompetitionMode) =>
    requestJson<CompetitionSnapshot>(`/api/manager/state?mode=${mode}`),

  addSale: (payload: {
    mode: CompetitionMode;
    repId: string;
    sellingDay: number;
    amountCents: number;
    note?: string;
    clientMutationId: string;
  }) =>
    requestJson<{ snapshot: CompetitionSnapshot; entryId: number; duplicate: boolean }>(
      '/api/manager/sales',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  setDailyTotals: (payload: {
    mode: CompetitionMode;
    sellingDay: number;
    rows: DailyTotalRowInput[];
    reason?: string;
    clientMutationId: string;
  }) =>
    requestJson<{
      snapshot: CompetitionSnapshot;
      batchId: string | null;
      appliedCount: number;
      duplicate: boolean;
      conflicts?: DailyTotalConflict[];
    }>('/api/manager/daily-totals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLedger: (params: {
    mode: CompetitionMode;
    repId?: string;
    teamId?: TeamId | '';
    sellingDay?: number | '';
    entryType?: EntryType | '';
    search?: string;
  }) => {
    const qs = new URLSearchParams({ mode: params.mode });
    if (params.repId) qs.set('repId', params.repId);
    if (params.teamId) qs.set('teamId', params.teamId);
    if (params.sellingDay) qs.set('sellingDay', String(params.sellingDay));
    if (params.entryType) qs.set('entryType', params.entryType);
    if (params.search) qs.set('search', params.search);
    return requestJson<{ entries: LedgerEntryRecord[] }>(`/api/manager/ledger?${qs.toString()}`);
  },

  adjustLedgerEntry: (
    entryId: number,
    payload: {
      mode: CompetitionMode;
      action: 'correct' | 'rescind';
      newEffectiveAmountCents?: number;
      reason: string;
      allowNegativeDayTotal?: boolean;
      clientMutationId: string;
    },
  ) =>
    requestJson<{ snapshot: CompetitionSnapshot; adjustmentEntryId: number; duplicate: boolean }>(
      `/api/manager/ledger/${entryId}/adjust`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  updateSellingDays: (sellingDays: SellingDayRecord[]) =>
    requestJson<{ snapshot: CompetitionSnapshot }>('/api/manager/selling-days', {
      method: 'PUT',
      body: JSON.stringify({ sellingDays }),
    }),

  updateChallenge: (
    dayNumber: number,
    patch: { title?: string; description?: string; dailyPrize?: string; targetValue?: number },
  ) =>
    requestJson<{ challenge: AdventChallengeConfig }>(`/api/manager/challenges/${dayNumber}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  updateRepName: (repId: string, displayName: string) =>
    requestJson<{ rep: RepRecord }>(`/api/manager/reps/${repId}`, {
      method: 'PUT',
      body: JSON.stringify({ displayName }),
    }),

  updateSettings: (patch: Partial<DisplaySettings>) =>
    requestJson<{ settings: DisplaySettings }>('/api/manager/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  resetDemo: () =>
    requestJson<{ snapshot: CompetitionSnapshot }>('/api/manager/demo/reset', {
      method: 'POST',
    }),

  loadDemoScenario: (
    scenario: 'tier_split_210_250' | 'near_tier_1_unlock' | 'day6_roll_call_demo',
  ) =>
    requestJson<{ snapshot: CompetitionSnapshot }>('/api/manager/demo/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario }),
    }),
};
