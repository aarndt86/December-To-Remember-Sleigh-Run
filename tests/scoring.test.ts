import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_CHALLENGES,
  INITIAL_REPS,
  INITIAL_SELLING_DAYS,
  INITIAL_TEAMS,
} from '../shared/constants.js';
import {
  calculateOfficePaceTargetCents,
  computeStandings,
  evaluatePrizeTier,
  resolveScheduleStatus,
} from '../shared/scoring.js';
import { evaluateAllChallenges } from '../shared/challenges.js';
import { formatCurrency, parseDollarInputToCents } from '../shared/formatting.js';

test('Currency formatting and parsing uses integer cents accurately', () => {
  assert.equal(formatCurrency(0), '$0');
  assert.equal(formatCurrency(3_250_000), '$32,500');
  assert.equal(formatCurrency(3_250_050), '$32,500.50');
  assert.equal(formatCurrency(-1_750_000), '-$17,500');
  assert.equal(formatCurrency(1_750_000, { showSign: true }), '+$17,500');

  assert.equal(parseDollarInputToCents('32,500'), 3_250_000);
  assert.equal(parseDollarInputToCents('$50,000.25'), 5_000_025);
  assert.equal(parseDollarInputToCents('0'), 0);
  assert.equal(parseDollarInputToCents(''), null);
  assert.equal(parseDollarInputToCents('abc'), null);
});

test('Proportional prize tier thresholds (80% / 90% / 100%) for 4-rep ($2M) and 6-rep ($3M) teams', () => {
  // Santa's Little Helpers (4 reps, $2.0M goal): Tier 1 $1.6M, Tier 2 $1.8M, Tier 3 $2.0M
  const h0 = evaluatePrizeTier(159_999_900, 200_000_000, 4);
  assert.equal(h0.tierLevel, 0);
  const h1 = evaluatePrizeTier(160_000_000, 200_000_000, 4);
  assert.equal(h1.tierLevel, 1);
  assert.equal(h1.tierStatusText, 'Polos earned · $200,000 to backpacks');
  const h2 = evaluatePrizeTier(180_000_000, 200_000_000, 4);
  assert.equal(h2.tierLevel, 2);
  assert.equal(h2.tierStatusText, 'Polos + backpacks earned · $200,000 to team night out');
  const h3 = evaluatePrizeTier(200_000_000, 200_000_000, 4);
  assert.equal(h3.tierLevel, 3);
  assert.equal(h3.tierStatusText, 'Full package earned');
  assert.ok(h3.earnedItems.includes('4-person team dinner / night out'));

  // Snow Balls (6 reps, $3.0M goal): Tier 1 $2.4M, Tier 2 $2.7M, Tier 3 $3.0M
  const s1 = evaluatePrizeTier(240_000_000, 300_000_000, 6);
  assert.equal(s1.tierLevel, 1);
  assert.equal(s1.tierStatusText, 'Polos earned · $300,000 to backpacks');
  const s2 = evaluatePrizeTier(270_000_000, 300_000_000, 6);
  assert.equal(s2.tierLevel, 2);
  assert.equal(s2.tierStatusText, 'Polos + backpacks earned · $300,000 to team night out');
  const s3 = evaluatePrizeTier(300_000_000, 300_000_000, 6);
  assert.equal(s3.tierLevel, 3);
  assert.equal(s3.tierStatusText, 'Full package earned');
  assert.ok(s3.earnedItems.includes('6-person team dinner / night out'));
});

test('Office pace target and Day 11 example ($2.42M -> "$80,000 to today\'s finish line")', () => {
  assert.equal(calculateOfficePaceTargetCents(5), 113_636_400);
  assert.equal(calculateOfficePaceTargetCents(11), 250_000_000);
  assert.equal(calculateOfficePaceTargetCents(16), 363_636_400);
  assert.equal(calculateOfficePaceTargetCents(20), 454_545_500);
  assert.equal(calculateOfficePaceTargetCents(22), 500_000_000);

  const { office } = computeStandings(
    INITIAL_TEAMS,
    INITIAL_REPS,
    [{ repId: 'rep_austin', sellingDay: 11, amountCents: 242_000_000 }],
    11,
  );
  assert.equal(office.paceTargetCents, 250_000_000);
  assert.equal(office.paceStatusText, "$80,000 to today's finish line");
});

test('Lead status strings compare fair % of team goal (start, tie, Helpers lead, Snow Balls lead)', () => {
  const zero = computeStandings(INITIAL_TEAMS, INITIAL_REPS, [], 1);
  assert.equal(zero.office.leadStatusText, 'The sleighs are at the starting line.');

  // Proportional tie: 10% of $2.0M ($200K) vs 10% of $3.0M ($300K) -> Sleighs are tied.
  const tie = computeStandings(
    INITIAL_TEAMS,
    INITIAL_REPS,
    [
      { repId: 'rep_brooke', sellingDay: 1, amountCents: 20_000_000 },
      { repId: 'rep_austin', sellingDay: 1, amountCents: 30_000_000 },
    ],
    1,
  );
  assert.equal(tie.office.leadStatusText, 'Sleighs are tied.');

  // Helpers at 20% ($400K) vs Snow Balls at 10% ($300K) -> Santa's Little Helpers lead by 10%
  const helpersLead = computeStandings(
    INITIAL_TEAMS,
    INITIAL_REPS,
    [
      { repId: 'rep_brooke', sellingDay: 1, amountCents: 40_000_000 },
      { repId: 'rep_austin', sellingDay: 1, amountCents: 30_000_000 },
    ],
    1,
  );
  assert.equal(helpersLead.office.leadStatusText, "Santa's Little Helpers lead by 10%");
});

test('Schedule status handles before Day 1, active selling day, weekend day off, and after Day 22', () => {
  const before = resolveScheduleStatus(INITIAL_SELLING_DAYS, '2026-11-30', false);
  assert.equal(before.phase, 'before_start');
  assert.equal(before.activeSellingDay, null);
  assert.equal(before.nextSellingDay, 1);

  const day6 = resolveScheduleStatus(INITIAL_SELLING_DAYS, '2026-12-08', false);
  assert.equal(day6.phase, 'selling_day');
  assert.equal(day6.activeSellingDay, 6);
  assert.equal(day6.referenceChallengeDay, 6);

  const dayOff = resolveScheduleStatus(INITIAL_SELLING_DAYS, '2026-12-06', false);
  assert.equal(dayOff.phase, 'day_off');
  assert.equal(dayOff.activeSellingDay, null);
  assert.equal(dayOff.referenceChallengeDay, 4);
  assert.equal(dayOff.nextSellingDay, 5);
  assert.equal(dayOff.nextDoorMessage, 'Next door opens Monday, Dec 7');

  const after = resolveScheduleStatus(INITIAL_SELLING_DAYS, '2027-01-02', false);
  assert.equal(after.phase, 'after_end');
  assert.equal(after.referenceChallengeDay, 22);
  assert.equal(after.effectivePaceDay, 22);
});

test('Day 6 Reindeer Roll Call exact behavior and future door privacy', () => {
  const schedule = resolveScheduleStatus(INITIAL_SELLING_DAYS, '2026-12-08', false);
  const { teams } = computeStandings(
    INITIAL_TEAMS,
    INITIAL_REPS,
    [
      // Earlier Day 5 sales must NOT count toward Day 6!
      { repId: 'rep_lulu', sellingDay: 5, amountCents: 5_000_000 },
      // Day 6 entries: Brooke (2 sales = still 1 bulb), Anne, Austin, Rob, Matt
      { repId: 'rep_brooke', sellingDay: 6, amountCents: 1_500_000 },
      { repId: 'rep_brooke', sellingDay: 6, amountCents: 2_000_000 },
      { repId: 'rep_anne', sellingDay: 6, amountCents: 1_000_000 },
      { repId: 'rep_austin', sellingDay: 6, amountCents: 2_500_000 },
      { repId: 'rep_rob', sellingDay: 6, amountCents: 1_800_000 },
      { repId: 'rep_matt', sellingDay: 6, amountCents: 1_200_000 },
    ],
    6,
  );

  const publicChallenges = evaluateAllChallenges(
    INITIAL_CHALLENGES,
    INITIAL_SELLING_DAYS,
    teams,
    schedule,
    false,
  );

  const day6 = publicChallenges.find((c) => c.dayNumber === 6)!;
  assert.equal(day6.title, 'Reindeer Roll Call');
  assert.equal(day6.isToday, true);
  assert.equal(day6.completed, false);
  assert.equal(day6.statusLine, "Santa's Little Helpers need 1 more rep to complete today's challenge.");

  const helpersTb = day6.teamBreakdowns!.find((t) => t.teamId === 'team_rudolph')!;
  const snowBallsTb = day6.teamBreakdowns!.find((t) => t.teamId === 'team_blitzen')!;
  assert.equal(helpersTb.currentValue, 2);
  assert.deepEqual(helpersTb.qualifyingRepNames, ['Brooke', 'Anne']);
  assert.equal(snowBallsTb.currentValue, 3);
  assert.deepEqual(snowBallsTb.qualifyingRepNames, ['Rob', 'Austin', 'Matt']);

  // Future door Day 7 MUST be hidden from public display
  const day7Public = publicChallenges.find((c) => c.dayNumber === 7)!;
  assert.equal(day7Public.isFuture, true);
  assert.equal(day7Public.title, null);
  assert.equal(day7Public.description, null);
  assert.equal(day7Public.dailyPrize, null);
});
