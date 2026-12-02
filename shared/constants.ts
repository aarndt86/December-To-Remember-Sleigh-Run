import type { AdventChallengeConfig, RepRecord, SellingDayRecord, TeamId, TeamRecord } from './types.js';

export const COMPETITION_TITLE = "December to Remember: Santa's $5 Million Sleigh Run";
export const OFFICE_NAME = 'Capital Vacations · Branson In-House Sales';
export const COMPETITION_TIMEZONE = 'America/Chicago' as const;

export const TOTAL_SELLING_DAYS = 22;

// All monetary values are stored as integer cents
export const INDIVIDUAL_GOAL_CENTS = 50_000_000; // $500,000 per rep
export const OFFICE_GOAL_CENTS = 500_000_000; // $5,000,000 combined office goal

// Default team goal helper: headcount * $500,000
// Santa's Little Helpers (4 reps) = $2,000,000 (Tiers: $1.6M / $1.8M / $2.0M)
// Snow Balls (6 reps)             = $3,000,000 (Tiers: $2.4M / $2.7M / $3.0M)
export const TEAM_GOALS_CENTS: Record<TeamId, number> = {
  team_rudolph: 200_000_000, // $2,000,000 (4 reps x $500K)
  team_blitzen: 300_000_000, // $3,000,000 (6 reps x $500K)
};

export const TIER_1_RATIO = 0.8; // 80% of team goal -> Embroidered team polos
export const TIER_2_RATIO = 0.9; // 90% of team goal -> Polos + embroidered work backpacks
export const TIER_3_RATIO = 1.0; // 100% of team goal -> Polos + backpacks + team dinner/outing

export const INITIAL_TEAMS: TeamRecord[] = [
  { id: 'team_rudolph', name: "Santa's Little Helpers", shortName: "Santa's Little Helpers", sortOrder: 1 },
  { id: 'team_blitzen', name: 'Snow Balls', shortName: 'Snow Balls', sortOrder: 2 },
];

export const INITIAL_REPS: RepRecord[] = [
  // Santa's Little Helpers (Girls — 4 reps)
  { id: 'rep_brooke', teamId: 'team_rudolph', displayName: 'Brooke', sortOrder: 1 },
  { id: 'rep_anne', teamId: 'team_rudolph', displayName: 'Anne', sortOrder: 2 },
  { id: 'rep_lulu', teamId: 'team_rudolph', displayName: 'Lulu', sortOrder: 3 },
  { id: 'rep_aimee', teamId: 'team_rudolph', displayName: 'Aimee', sortOrder: 4 },
  // Snow Balls (Guys — 6 reps)
  { id: 'rep_rob', teamId: 'team_blitzen', displayName: 'Rob', sortOrder: 1 },
  { id: 'rep_austin', teamId: 'team_blitzen', displayName: 'Austin', sortOrder: 2 },
  { id: 'rep_matt', teamId: 'team_blitzen', displayName: 'Matt', sortOrder: 3 },
  { id: 'rep_cronin', teamId: 'team_blitzen', displayName: 'Cronin', sortOrder: 4 },
  { id: 'rep_gaines', teamId: 'team_blitzen', displayName: 'Gaines', sortOrder: 5 },
  { id: 'rep_carson', teamId: 'team_blitzen', displayName: 'Carson', sortOrder: 6 },
];

// 22 weekdays in December 2026 excluding Christmas Day (Dec 25)
// Managers can edit any of these 22 dates in History & Settings
export const INITIAL_SELLING_DAYS: SellingDayRecord[] = [
  { dayNumber: 1, sellingDate: '2026-12-01' },
  { dayNumber: 2, sellingDate: '2026-12-02' },
  { dayNumber: 3, sellingDate: '2026-12-03' },
  { dayNumber: 4, sellingDate: '2026-12-04' },
  { dayNumber: 5, sellingDate: '2026-12-07' },
  { dayNumber: 6, sellingDate: '2026-12-08' },
  { dayNumber: 7, sellingDate: '2026-12-09' },
  { dayNumber: 8, sellingDate: '2026-12-10' },
  { dayNumber: 9, sellingDate: '2026-12-11' },
  { dayNumber: 10, sellingDate: '2026-12-14' },
  { dayNumber: 11, sellingDate: '2026-12-15' },
  { dayNumber: 12, sellingDate: '2026-12-16' },
  { dayNumber: 13, sellingDate: '2026-12-17' },
  { dayNumber: 14, sellingDate: '2026-12-18' },
  { dayNumber: 15, sellingDate: '2026-12-21' },
  { dayNumber: 16, sellingDate: '2026-12-22' },
  { dayNumber: 17, sellingDate: '2026-12-23' },
  { dayNumber: 18, sellingDate: '2026-12-24' },
  { dayNumber: 19, sellingDate: '2026-12-28' },
  { dayNumber: 20, sellingDate: '2026-12-29' },
  { dayNumber: 21, sellingDate: '2026-12-30' },
  { dayNumber: 22, sellingDate: '2026-12-31' },
];

export const INITIAL_CHALLENGES: AdventChallengeConfig[] = [
  {
    dayNumber: 1,
    title: 'Light the Lodge',
    description: 'Office writes $200,000 today.',
    ruleType: 'office_day_volume',
    targetValue: 20_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 2,
    title: 'Six Stockings',
    description: '6 distinct reps record positive volume today.',
    ruleType: 'distinct_reps_positive_day',
    targetValue: 6,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 3,
    title: 'Double Sleigh',
    description: 'Both teams write at least $100,000 each today.',
    ruleType: 'both_teams_day_volume',
    targetValue: 10_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 4,
    title: "Santa's Big Delivery",
    description: 'One rep reaches $40,000 today.',
    ruleType: 'reps_min_day_volume',
    targetValue: 1,
    secondaryValue: 4_000_000,
    dailyPrize: '',
  },
  {
    dayNumber: 5,
    title: 'First Checkpoint',
    description: 'Office reaches $1,136,364 cumulative.',
    ruleType: 'office_cumulative_volume',
    targetValue: 113_636_400,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 6,
    title: 'Reindeer Roll Call',
    description: 'At least 3 reps on each team record positive volume today.',
    ruleType: 'each_team_distinct_reps_positive_day',
    targetValue: 3,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 7,
    title: 'Stack the Sleigh',
    description: 'At least 4 reps reach $25,000 each today.',
    ruleType: 'reps_min_day_volume',
    targetValue: 4,
    secondaryValue: 2_500_000,
    dailyPrize: '',
  },
  {
    dayNumber: 8,
    title: 'Frost Line',
    description: 'Office writes $225,000 today.',
    ruleType: 'office_day_volume',
    targetValue: 22_500_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 9,
    title: 'Two-Team Takeoff',
    description: 'Each team has a rep reach $30,000 today.',
    ruleType: 'each_team_rep_min_day_volume',
    targetValue: 3_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 10,
    title: 'Fill the Mantel',
    description: '7 distinct reps record positive volume today.',
    ruleType: 'distinct_reps_positive_day',
    targetValue: 7,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 11,
    title: 'Halfway to the Pole',
    description: 'Office reaches $2,500,000 cumulative.',
    ruleType: 'office_cumulative_volume',
    targetValue: 250_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 12,
    title: 'Double Delivery',
    description: '2 distinct reps reach $35,000 each today.',
    ruleType: 'reps_min_day_volume',
    targetValue: 2,
    secondaryValue: 3_500_000,
    dailyPrize: '',
  },
  {
    dayNumber: 13,
    title: 'Lucky Thirteen',
    description: 'Office writes $230,000 today.',
    ruleType: 'office_day_volume',
    targetValue: 23_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 14,
    title: 'Sleigh Bell Rally',
    description: 'Both teams write at least $110,000 each today.',
    ruleType: 'both_teams_day_volume',
    targetValue: 11_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 15,
    title: 'North Pole Express',
    description: 'Office writes $250,000 today.',
    ruleType: 'office_day_volume',
    targetValue: 25_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 16,
    title: 'The Sixteenth Mile',
    description: 'Office reaches $3,636,364 cumulative.',
    ruleType: 'office_cumulative_volume',
    targetValue: 363_636_400,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 17,
    title: 'All Hands on Deck',
    description: 'At least 4 reps on each team record positive volume today.',
    ruleType: 'each_team_distinct_reps_positive_day',
    targetValue: 4,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 18,
    title: 'Heavy Sleigh',
    description: 'One rep reaches $50,000 today.',
    ruleType: 'reps_min_day_volume',
    targetValue: 1,
    secondaryValue: 5_000_000,
    dailyPrize: '',
  },
  {
    dayNumber: 19,
    title: 'Christmas Crew',
    description: '8 distinct reps record positive volume today.',
    ruleType: 'distinct_reps_positive_day',
    targetValue: 8,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 20,
    title: 'Final Approach',
    description: 'Office reaches $4,545,455 cumulative.',
    ruleType: 'office_cumulative_volume',
    targetValue: 454_545_500,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 21,
    title: 'Christmas Eve Push',
    description: 'Both teams write at least $115,000 each today.',
    ruleType: 'both_teams_day_volume',
    targetValue: 11_500_000,
    secondaryValue: null,
    dailyPrize: '',
  },
  {
    dayNumber: 22,
    title: 'Bring Santa Home',
    description: 'Office reaches $5,000,000 cumulative.',
    ruleType: 'office_cumulative_volume',
    targetValue: 500_000_000,
    secondaryValue: null,
    dailyPrize: '',
  },
];
