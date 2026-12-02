export type CompetitionMode = 'live' | 'demo';

export type TeamId = 'team_rudolph' | 'team_blitzen';

export type EntryType =
  | 'sale'
  | 'daily_total_adjustment'
  | 'sale_correction'
  | 'sale_rescission'
  | 'daily_total_correction';

export type ChallengeRuleType =
  | 'office_day_volume'
  | 'distinct_reps_positive_day'
  | 'both_teams_day_volume'
  | 'reps_min_day_volume'
  | 'office_cumulative_volume'
  | 'each_team_distinct_reps_positive_day'
  | 'each_team_rep_min_day_volume';

export type CalendarPhase = 'before_start' | 'selling_day' | 'day_off' | 'after_end';

export type TvScene = 'race' | 'calendar';

export interface TeamRecord {
  id: TeamId;
  name: string;
  shortName: string;
  sortOrder: number;
}

export interface RepRecord {
  id: string;
  teamId: TeamId;
  displayName: string;
  sortOrder: number;
}

export interface SellingDayRecord {
  dayNumber: number; // 1..22
  sellingDate: string; // YYYY-MM-DD in America/Chicago
}

export interface AdventChallengeConfig {
  dayNumber: number; // 1..22
  title: string;
  description: string;
  ruleType: ChallengeRuleType;
  targetValue: number; // cents for volume targets, count for rep-count targets
  secondaryValue: number | null; // cents threshold for reps_min_day_volume
  dailyPrize: string; // blank initially
}

export interface DisplaySettings {
  audioEnabled: boolean; // default false (muted)
  musicEnabled: boolean; // default false (Christmas background soundtrack)
  musicVolume: number; // 0.05..1.0, default 0.35
  reducedMotion: boolean; // default false
  snowfallEnabled: boolean; // default true
  tvScene: TvScene; // default 'race'
  tvSelectedDoor: number | null; // optional past door inspection on TV calendar
  demoClockDate: string | null; // YYYY-MM-DD override only used in demo mode
}

export interface LedgerEntryRecord {
  id: number;
  mode: CompetitionMode;
  repId: string;
  teamId: TeamId;
  repName: string;
  teamName: string;
  sellingDay: number;
  entryType: EntryType;
  amountCents: number;
  targetDailyTotalCents: number | null;
  parentEntryId: number | null;
  batchId: string | null;
  clientMutationId: string | null;
  managerId: string;
  managerName: string;
  reason: string | null;
  note: string | null;
  createdAt: string;
  effectiveAmountCents?: number; // for parent sale / daily_total_adjustment rows
  childAdjustments?: LedgerEntryRecord[];
}

export interface RepStanding {
  id: string;
  teamId: TeamId;
  displayName: string;
  sortOrder: number;
  totalCents: number;
  remainingTo500kCents: number;
  progressRatio: number; // 0..1 (capped at 1 for bar, raw available)
  reached500k: boolean;
  dayTotalsCents: Record<number, number>; // dayNumber -> net cents
}

export type PrizeTierLevel = 0 | 1 | 2 | 3;

export interface TeamStanding {
  id: TeamId;
  name: string;
  shortName: string;
  totalCents: number;
  goalCents: number;
  sleighPositionRatio: number; // totalCents / 250_000_000 (can exceed 1)
  clampedSleighRatio: number; // 0..1 for track rendering
  tierLevel: PrizeTierLevel;
  tierLabel: string;
  tierStatusText: string;
  nextTierName: string | null;
  dollarsToNextTierCents: number;
  earnedItems: string[];
  paceTargetCents: number;
  reps: RepStanding[];
}

export interface TeamChallengeBreakdown {
  teamId: TeamId;
  teamName: string;
  shortName: string;
  currentValue: number; // cents or count depending on rule
  targetValue: number;
  met: boolean;
  qualifyingRepIds: string[];
  qualifyingRepNames: string[];
}

export interface ChallengeEvaluation {
  dayNumber: number;
  sellingDate: string;
  isUnlocked: boolean; // false for future doors on display
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  // Omitted / null on public display when isFuture === true
  title: string | null;
  description: string | null;
  ruleType: ChallengeRuleType | null;
  targetValue: number | null;
  secondaryValue: number | null;
  dailyPrize: string | null;
  completed: boolean;
  progressRatio: number; // 0..1
  currentValue: number;
  statusLine: string;
  qualifyingRepIds: string[];
  qualifyingRepNames: string[];
  teamBreakdowns: TeamChallengeBreakdown[] | null;
}

export interface ScheduleStatus {
  timezone: 'America/Chicago';
  currentDate: string; // YYYY-MM-DD in America/Chicago
  isSimulatedClock: boolean;
  phase: CalendarPhase;
  activeSellingDay: number | null; // 1..22 when phase === 'selling_day'
  activeSellingDate: string | null;
  referenceChallengeDay: number | null; // today if selling_day, last passed if day_off, 22 if after_end, null if before_start
  effectivePaceDay: number; // 0 before start, active day during selling day, last passed on day off, 22 after end
  nextSellingDay: number | null;
  nextSellingDate: string | null;
  nextDoorMessage: string | null; // e.g. "Next door opens Monday, Dec 8"
}

export interface OfficeSummary {
  totalCents: number;
  goalCents: number;
  progressRatio: number;
  paceTargetCents: number;
  paceDeltaCents: number; // total - paceTarget
  paceStatusText: string; // e.g. "$80,000 to today's finish line"
  leadTeamId: TeamId | null;
  leadAmountCents: number;
  leadStatusText: string; // "The sleighs are at the starting line." | "Sleighs are tied." | "Rudolph leads by $24,300"
  reached5m: boolean;
  all10Reps500k: boolean;
}

export type DisplayEventType =
  | 'sale_added'
  | 'daily_total_updated'
  | 'daily_total_batch'
  | 'lead_change'
  | 'team_tier_unlocked'
  | 'rep_500k_unlocked'
  | 'all_reps_500k_unlocked'
  | 'office_5m_unlocked'
  | 'challenge_completed'
  | 'correction_applied'
  | 'settings_updated'
  | 'demo_reset';

export interface DisplayEventRecord {
  id: number;
  mode: CompetitionMode;
  eventType: DisplayEventType;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface CompetitionSnapshot {
  mode: CompetitionMode;
  generatedAt: string;
  latestEventId: number;
  schedule: ScheduleStatus;
  sellingDays: SellingDayRecord[];
  office: OfficeSummary;
  teams: TeamStanding[];
  challenges: ChallengeEvaluation[];
  activeChallenge: ChallengeEvaluation | null;
  settings: DisplaySettings;
  version: number; // monotonically updated whenever ledger or settings change
}

export interface ManagerSessionUser {
  id: string;
  username: string;
  displayName: string;
}

export interface DailyTotalRowInput {
  repId: string;
  newDailyTotalCents: number;
  expectedCurrentDayTotalCents: number;
}

export interface DailyTotalConflict {
  repId: string;
  repName: string;
  expectedCurrentDayTotalCents: number;
  actualCurrentDayTotalCents: number;
  requestedNewTotalCents: number;
  updatedDeltaCents: number;
}
