import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../server/index.js';
import type { CompetitionSnapshot, DisplayEventRecord, LedgerEntryRecord } from '../shared/types.js';

interface TestClient {
  baseUrl: string;
  cookie: string;
  get<T>(path: string, authed?: boolean): Promise<{ status: number; body: T }>;
  post<T>(path: string, payload?: unknown, authed?: boolean): Promise<{ status: number; body: T }>;
  put<T>(path: string, payload?: unknown, authed?: boolean): Promise<{ status: number; body: T }>;
}

async function createTestHarness(initialIsoUtc = '2026-12-04T18:00:00.000Z') {
  let currentNow = new Date(initialIsoUtc);
  const instance = createApp({
    dbPath: ':memory:',
    defaultManagerUsername: 'manager',
    defaultManagerPassword: 'test-password-123',
    defaultManagerDisplayName: 'Test Manager',
    clockFn: () => currentNow,
  });

  const server = http.createServer(instance.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const client: TestClient = {
    baseUrl,
    cookie: '',
    async get<T>(p: string, authed = true) {
      const res = await fetch(`${baseUrl}${p}`, {
        headers: authed && client.cookie ? { cookie: client.cookie } : {},
      });
      const body = (await res.json()) as T;
      return { status: res.status, body };
    },
    async post<T>(p: string, payload?: unknown, authed = true) {
      const res = await fetch(`${baseUrl}${p}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(authed && client.cookie ? { cookie: client.cookie } : {}),
        },
        body: JSON.stringify(payload ?? {}),
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) {
        client.cookie = setCookie.split(';')[0];
      }
      const body = (await res.json()) as T;
      return { status: res.status, body };
    },
    async put<T>(p: string, payload?: unknown, authed = true) {
      const res = await fetch(`${baseUrl}${p}`, {
        method: 'PUT',
        headers: {
          'content-type': 'application/json',
          ...(authed && client.cookie ? { cookie: client.cookie } : {}),
        },
        body: JSON.stringify(payload ?? {}),
      });
      const body = (await res.json()) as T;
      return { status: res.status, body };
    },
  };

  return {
    instance,
    client,
    setClock(isoUtc: string) {
      currentNow = new Date(isoUtc);
    },
    async close() {
      instance.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

function connectSse(
  url: string,
): {
  events: Array<{ event: string; data: unknown }>;
  waitForEvent: (predicate: (e: { event: string; data: unknown }) => boolean, timeoutMs?: number) => Promise<{ event: string; data: unknown }>;
  close: () => void;
} {
  const controller = new AbortController();
  const events: Array<{ event: string; data: unknown }> = [];
  const waiters: Array<(e: { event: string; data: unknown }) => void> = [];

  (async () => {
    try {
      const res = await fetch(url, { signal: controller.signal });
      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let sepIdx = buffer.indexOf('\n\n');
        while (sepIdx !== -1) {
          const chunk = buffer.slice(0, sepIdx);
          buffer = buffer.slice(sepIdx + 2);
          let evtName = 'message';
          let dataLine = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event:')) evtName = line.slice(6).trim();
            if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (dataLine) {
            const parsed = { event: evtName, data: JSON.parse(dataLine) };
            events.push(parsed);
            for (const w of [...waiters]) w(parsed);
          }
          sepIdx = buffer.indexOf('\n\n');
        }
      }
    } catch {
      // aborted on close
    }
  })();

  return {
    events,
    waitForEvent(predicate, timeoutMs = 4000) {
      const existing = events.find(predicate);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Timed out waiting for SSE event after ${timeoutMs}ms`));
        }, timeoutMs);
        const listener = (e: { event: string; data: unknown }) => {
          if (predicate(e)) {
            clearTimeout(timer);
            const idx = waiters.indexOf(listener);
            if (idx >= 0) waiters.splice(idx, 1);
            resolve(e);
          }
        };
        waiters.push(listener);
      });
    },
    close() {
      controller.abort();
    },
  };
}

test("End-to-End Acceptance Suite (Girls Santa's Little Helpers vs Guys Snow Balls)", async () => {
  const h = await createTestHarness('2026-12-04T18:00:00.000Z');
  try {
    // Manager-only writes enforced
    const unauth = await h.client.post(
      '/api/manager/sales',
      { mode: 'live', repId: 'rep_austin', sellingDay: 4, amountCents: 3_250_000 },
      false,
    );
    assert.equal(unauth.status, 401);

    // Sign in
    const login = await h.client.post<{ user: { username: string } }>('/api/auth/login', {
      username: 'manager',
      password: 'test-password-123',
    });
    assert.equal(login.status, 200);

    // ACCEPTANCE 1: Live starts at $0 with 4 Girls on Santa's Little Helpers & 6 Guys on Snow Balls
    const tvInitial = await h.client.get<CompetitionSnapshot>('/api/display/state?mode=live', false);
    assert.equal(tvInitial.status, 200);
    assert.equal(tvInitial.body.office.totalCents, 0);
    assert.equal(tvInitial.body.office.leadStatusText, 'The sleighs are at the starting line.');
    const helpersInit = tvInitial.body.teams.find((t) => t.id === 'team_rudolph')!;
    const snowBallsInit = tvInitial.body.teams.find((t) => t.id === 'team_blitzen')!;
    assert.equal(helpersInit.name, "Santa's Little Helpers");
    assert.equal(helpersInit.goalCents, 200_000_000);
    assert.deepEqual(
      helpersInit.reps.map((r) => r.displayName),
      ['Brooke', 'Anne', 'Lulu', 'Aimee'],
    );
    assert.equal(snowBallsInit.name, 'Snow Balls');
    assert.equal(snowBallsInit.goalCents, 300_000_000);
    assert.deepEqual(
      snowBallsInit.reps.map((r) => r.displayName),
      ['Rob', 'Austin', 'Matt', 'Cronin', 'Gaines', 'Carson'],
    );

    const tvStream = connectSse(`${h.client.baseUrl}/api/display/stream?mode=live`);
    await tvStream.waitForEvent((e) => e.event === 'snapshot');

    // ACCEPTANCE 2: Log $32,500 for Austin -> TV updates live via SSE
    const sale1MutationId = 'mut-austin-sale-1';
    const sale1 = await h.client.post<{ snapshot: CompetitionSnapshot; entryId: number; duplicate: boolean }>(
      '/api/manager/sales',
      {
        mode: 'live',
        repId: 'rep_austin',
        sellingDay: 4,
        amountCents: 3_250_000,
        clientMutationId: sale1MutationId,
      },
    );
    assert.equal(sale1.status, 201);

    const sseAfterSale = await tvStream.waitForEvent((e) => {
      if (e.event !== 'update') return false;
      const d = e.data as { snapshot: CompetitionSnapshot; events: DisplayEventRecord[] };
      return d.snapshot.office.totalCents === 3_250_000;
    });
    const ssePayload = sseAfterSale.data as { snapshot: CompetitionSnapshot; events: DisplayEventRecord[] };
    assert.equal(ssePayload.snapshot.teams[1].totalCents, 3_250_000);
    assert.ok(ssePayload.events.some((ev) => ev.eventType === 'sale_added'));

    // Retry same sale -> idempotent
    const sale1Retry = await h.client.post<{ snapshot: CompetitionSnapshot; duplicate: boolean }>(
      '/api/manager/sales',
      {
        mode: 'live',
        repId: 'rep_austin',
        sellingDay: 4,
        amountCents: 3_250_000,
        clientMutationId: sale1MutationId,
      },
    );
    assert.equal(sale1Retry.body.duplicate, true);
    assert.equal(sale1Retry.body.snapshot.office.totalCents, 3_250_000);

    // ACCEPTANCE 3: Set Austin's Day 4 total to $50,000 (+$17,500 only)
    const dt1 = await h.client.post<{ snapshot: CompetitionSnapshot; appliedCount: number }>(
      '/api/manager/daily-totals',
      {
        mode: 'live',
        sellingDay: 4,
        rows: [{ repId: 'rep_austin', newDailyTotalCents: 5_000_000, expectedCurrentDayTotalCents: 3_250_000 }],
        clientMutationId: 'mut-dt-austin-50k',
      },
    );
    assert.equal(dt1.body.appliedCount, 1);
    assert.equal(dt1.body.snapshot.office.totalCents, 5_000_000);

    // Repeat same $50,000 -> zero change
    const dtRepeat = await h.client.post<{ snapshot: CompetitionSnapshot; appliedCount: number }>(
      '/api/manager/daily-totals',
      {
        mode: 'live',
        sellingDay: 4,
        rows: [{ repId: 'rep_austin', newDailyTotalCents: 5_000_000, expectedCurrentDayTotalCents: 5_000_000 }],
      },
    );
    assert.equal(dtRepeat.body.appliedCount, 0);

    // ACCEPTANCE 4: Multi-rep daily total batch
    const batch = await h.client.post<{ snapshot: CompetitionSnapshot; appliedCount: number }>(
      '/api/manager/daily-totals',
      {
        mode: 'live',
        sellingDay: 4,
        rows: [
          { repId: 'rep_brooke', newDailyTotalCents: 2_500_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_anne', newDailyTotalCents: 1_500_000, expectedCurrentDayTotalCents: 0 },
          { repId: 'rep_rob', newDailyTotalCents: 2_000_000, expectedCurrentDayTotalCents: 0 },
        ],
      },
    );
    assert.equal(batch.body.appliedCount, 3);
    assert.equal(batch.body.snapshot.teams[0].totalCents, 4_000_000);
    assert.equal(batch.body.snapshot.teams[1].totalCents, 7_000_000);
    assert.equal(batch.body.snapshot.office.totalCents, 11_000_000);

    // ACCEPTANCE 5: Correct & rescind
    await h.client.post(`/api/manager/ledger/${sale1.body.entryId}/adjust`, {
      mode: 'live',
      action: 'correct',
      newEffectiveAmountCents: 2_250_000,
      reason: 'Corrected contract price',
    });
    const resc = await h.client.post<{ snapshot: CompetitionSnapshot }>(
      `/api/manager/ledger/${sale1.body.entryId}/adjust`,
      { mode: 'live', action: 'rescind', reason: 'Guest rescinded' },
    );
    const austinAfterResc = resc.body.snapshot.teams[1].reps.find((r) => r.id === 'rep_austin')!;
    assert.equal(austinAfterResc.totalCents, 1_750_000);

    const ledgerRes = await h.client.get<{ entries: LedgerEntryRecord[] }>('/api/manager/ledger?mode=live');
    const orig = ledgerRes.body.entries.find((e) => e.id === sale1.body.entryId)!;
    assert.equal(orig.effectiveAmountCents, 0);
    assert.equal(orig.childAdjustments?.length, 2);

    // ACCEPTANCE 6 & 7: Demo proportional tiers ($1.70M Helpers Tier 1 vs $3.00M Snow Balls Tier 3)
    const liveBeforeDemo = (await h.client.get<CompetitionSnapshot>('/api/display/state?mode=live', false)).body;
    const demoScenario = await h.client.post<{ snapshot: CompetitionSnapshot }>(
      '/api/manager/demo/scenario',
      { scenario: 'tier_split_210_250' },
    );
    const demoHelpers = demoScenario.body.snapshot.teams.find((t) => t.id === 'team_rudolph')!;
    const demoSnowBalls = demoScenario.body.snapshot.teams.find((t) => t.id === 'team_blitzen')!;
    assert.equal(demoHelpers.totalCents, 170_000_000);
    assert.equal(demoHelpers.tierLevel, 1);
    assert.equal(demoHelpers.tierStatusText, 'Polos earned · $100,000 to backpacks');
    assert.equal(demoSnowBalls.totalCents, 300_000_000);
    assert.equal(demoSnowBalls.tierLevel, 3);
    assert.equal(demoSnowBalls.tierStatusText, 'Full package earned');

    // Carson at $400K (< $500K) still receives Snow Balls' Tier 3 package, no individual gold star until $500K
    const demoCarson = demoSnowBalls.reps.find((r) => r.id === 'rep_carson')!;
    assert.equal(demoCarson.totalCents, 40_000_000);
    assert.equal(demoCarson.reached500k, false);

    // Downward correction crossing Helpers below $1.6M drops Tier 1, re-crossing doesn't duplicate celebration
    const drop = await h.client.post<{ snapshot: CompetitionSnapshot }>('/api/manager/daily-totals', {
      mode: 'demo',
      sellingDay: 11,
      rows: [{ repId: 'rep_brooke', newDailyTotalCents: 31_000_000, expectedCurrentDayTotalCents: 46_000_000 }],
      reason: 'Drop below $1.6M',
    });
    assert.equal(drop.body.snapshot.teams[0].totalCents, 155_000_000);
    assert.equal(drop.body.snapshot.teams[0].tierLevel, 0);

    const reCross = await h.client.post<{ snapshot: CompetitionSnapshot; events: DisplayEventRecord[] }>(
      '/api/manager/sales',
      { mode: 'demo', repId: 'rep_brooke', sellingDay: 11, amountCents: 10_000_000 },
    );
    assert.equal(reCross.body.snapshot.teams[0].tierLevel, 1);
    assert.equal(reCross.body.events.some((e) => e.eventType === 'team_tier_unlocked'), false);

    // Live mode untouched by Demo
    const liveAfterDemo = (await h.client.get<CompetitionSnapshot>('/api/display/state?mode=live', false)).body;
    assert.equal(liveAfterDemo.office.totalCents, liveBeforeDemo.office.totalCents);

    // ACCEPTANCE 8: Automatic Day 6 Reindeer Roll Call + Future Door Privacy
    await h.client.put('/api/manager/challenges/7', { dailyPrize: 'Secret $500 Bonus' });
    h.setClock('2026-12-08T16:00:00.000Z');

    const tvDay6 = (await h.client.get<CompetitionSnapshot>('/api/display/state?mode=live', false)).body;
    assert.equal(tvDay6.schedule.activeSellingDay, 6);
    assert.equal(tvDay6.activeChallenge?.title, 'Reindeer Roll Call');
    assert.equal(tvDay6.challenges.find((c) => c.dayNumber === 7)?.dailyPrize, null);

    await h.client.post('/api/manager/daily-totals', {
      mode: 'live',
      sellingDay: 6,
      rows: [
        { repId: 'rep_brooke', newDailyTotalCents: 2_000_000, expectedCurrentDayTotalCents: 0 },
        { repId: 'rep_anne', newDailyTotalCents: 1_500_000, expectedCurrentDayTotalCents: 0 },
        { repId: 'rep_austin', newDailyTotalCents: 3_000_000, expectedCurrentDayTotalCents: 0 },
        { repId: 'rep_rob', newDailyTotalCents: 2_200_000, expectedCurrentDayTotalCents: 0 },
        { repId: 'rep_matt', newDailyTotalCents: 1_800_000, expectedCurrentDayTotalCents: 0 },
      ],
    });

    // Add 3rd Girl (Lulu) on Day 6 -> TV marks Reindeer Roll Call complete via SSE!
    await h.client.post('/api/manager/sales', {
      mode: 'live',
      repId: 'rep_lulu',
      sellingDay: 6,
      amountCents: 2_400_000,
    });

    const sseDay6Complete = await tvStream.waitForEvent((e) => {
      if (e.event !== 'update') return false;
      const d = e.data as { snapshot: CompetitionSnapshot };
      return d.snapshot.activeChallenge?.dayNumber === 6 && d.snapshot.activeChallenge?.completed === true;
    });
    assert.equal(
      (sseDay6Complete.data as { snapshot: CompetitionSnapshot }).snapshot.activeChallenge?.statusLine,
      'Reindeer Roll Call complete!',
    );

    tvStream.close();
  } finally {
    await h.close();
  }
});
