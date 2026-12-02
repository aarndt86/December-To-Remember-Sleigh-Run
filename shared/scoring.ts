import {
  COMPETITION_TIMEZONE,
  INDIVIDUAL_GOAL_CENTS,
  OFFICE_GOAL_CENTS,
  TIER_1_RATIO,
  TIER_2_RATIO,
  TIER_3_RATIO,
  TOTAL_SELLING_DAYS,
} from './constants.js';
import { formatCurrency, formatSellingDate } from './formatting.js';
import type {
  OfficeSummary,
  PrizeTierLevel,
  RepRecord,
  RepStanding,
  ScheduleStatus,
  SellingDayRecord,
  TeamRecord,
  TeamStanding,
} from './types.js';

export interface SimpleLedgerAmount {
  repId: string;
  sellingDay: number;
  amountCents: number;
}

export function calculateOfficePaceTargetCents(effectiveSellingDay: number): number {
  const clamped = Math.max(0, Math.min(TOTAL_SELLING_DAYS, effectiveSellingDay));
  if (clamped === 0) return 0;
  return Math.round(((OFFICE_GOAL_CENTS / 100) * clamped) / TOTAL_SELLING_DAYS) * 100;
}

export function calculateTeamPaceTargetCents(effectiveSellingDay: number, teamGoalCents: number): number {
  const clamped = Math.max(0, Math.min(TOTAL_SELLING_DAYS, effectiveSellingDay));
  if (clamped === 0) return 0;
  return Math.round(((teamGoalCents / 100) * clamped) / TOTAL_SELLING_DAYS) * 100;
}

export function getTeamTierThresholds(teamGoalCents: number): {
  tier1Cents: number;
  tier2Cents: number;
  tier3Cents: number;
} {
  return {
    tier1Cents: Math.round(teamGoalCents * TIER_1_RATIO),
    tier2Cents: Math.round(teamGoalCents * TIER_2_RATIO),
    tier3Cents: Math.round(teamGoalCents * TIER_3_RATIO),
  };
}

export function evaluatePrizeTier(
  teamTotalCents: number,
  teamGoalCents: number,
  repCount = 5,
): {
  tierLevel: PrizeTierLevel;
  tierLabel: string;
  tierStatusText: string;
  nextTierName: string | null;
  dollarsToNextTierCents: number;
  earnedItems: string[];
} {
  const { tier1Cents, tier2Cents, tier3Cents } = getTeamTierThresholds(teamGoalCents);

  if (teamTotalCents >= tier3Cents) {
    return {
      tierLevel: 3,
      tierLabel: 'Tier 3 · Full Package',
      tierStatusText: 'Full package earned',
      nextTierName: null,
      dollarsToNextTierCents: 0,
      earnedItems: [
        '"December to Remember" embroidered team polo',
        'Embroidered work backpack',
        `${repCount}-person team dinner / night out`,
      ],
    };
  }
  if (teamTotalCents >= tier2Cents) {
    const toTier3 = tier3Cents - teamTotalCents;
    return {
      tierLevel: 2,
      tierLabel: 'Tier 2 · Polos + Backpacks',
      tierStatusText: `Polos + backpacks earned · ${formatCurrency(toTier3)} to team night out`,
      nextTierName: 'team night out',
      dollarsToNextTierCents: toTier3,
      earnedItems: [
        '"December to Remember" embroidered team polo',
        'Embroidered work backpack',
      ],
    };
  }
  if (teamTotalCents >= tier1Cents) {
    const toTier2 = tier2Cents - teamTotalCents;
    return {
      tierLevel: 1,
      tierLabel: 'Tier 1 · Team Polos',
      tierStatusText: `Polos earned · ${formatCurrency(toTier2)} to backpacks`,
      nextTierName: 'backpacks',
      dollarsToNextTierCents: toTier2,
      earnedItems: ['"December to Remember" embroidered team polo'],
    };
  }
  const toTier1 = Math.max(0, tier1Cents - teamTotalCents);
  return {
    tierLevel: 0,
    tierLabel: 'Racing to Tier 1',
    tierStatusText: `${formatCurrency(toTier1)} to polos`,
    nextTierName: 'polos',
    dollarsToNextTierCents: toTier1,
    earnedItems: [],
  };
}

export function resolveScheduleStatus(
  sellingDays: SellingDayRecord[],
  currentDateChicago: string,
  isSimulatedClock: boolean,
): ScheduleStatus {
  const sorted = [...sellingDays].sort((a, b) => a.dayNumber - b.dayNumber);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  if (!first || !last) {
    return {
      timezone: COMPETITION_TIMEZONE,
      currentDate: currentDateChicago,
      isSimulatedClock,
      phase: 'before_start',
      activeSellingDay: null,
      activeSellingDate: null,
      referenceChallengeDay: null,
      effectivePaceDay: 0,
      nextSellingDay: null,
      nextSellingDate: null,
      nextDoorMessage: null,
    };
  }

  const exact = sorted.find((d) => d.sellingDate === currentDateChicago);
  if (exact) {
    const next = sorted.find((d) => d.dayNumber === exact.dayNumber + 1) ?? null;
    return {
      timezone: COMPETITION_TIMEZONE,
      currentDate: currentDateChicago,
      isSimulatedClock,
      phase: 'selling_day',
      activeSellingDay: exact.dayNumber,
      activeSellingDate: exact.sellingDate,
      referenceChallengeDay: exact.dayNumber,
      effectivePaceDay: exact.dayNumber,
      nextSellingDay: next?.dayNumber ?? null,
      nextSellingDate: next?.sellingDate ?? null,
      nextDoorMessage: null,
    };
  }

  if (currentDateChicago < first.sellingDate) {
    return {
      timezone: COMPETITION_TIMEZONE,
      currentDate: currentDateChicago,
      isSimulatedClock,
      phase: 'before_start',
      activeSellingDay: null,
      activeSellingDate: null,
      referenceChallengeDay: null,
      effectivePaceDay: 0,
      nextSellingDay: first.dayNumber,
      nextSellingDate: first.sellingDate,
      nextDoorMessage: `Door 1 opens ${formatSellingDate(first.sellingDate, 'weekday_short')}`,
    };
  }

  if (currentDateChicago > last.sellingDate) {
    return {
      timezone: COMPETITION_TIMEZONE,
      currentDate: currentDateChicago,
      isSimulatedClock,
      phase: 'after_end',
      activeSellingDay: null,
      activeSellingDate: null,
      referenceChallengeDay: last.dayNumber,
      effectivePaceDay: last.dayNumber,
      nextSellingDay: null,
      nextSellingDate: null,
      nextDoorMessage: 'All 22 selling days complete',
    };
  }

  let lastPassed: SellingDayRecord | null = null;
  let nextUpcoming: SellingDayRecord | null = null;
  for (const day of sorted) {
    if (day.sellingDate < currentDateChicago) {
      lastPassed = day;
    } else if (day.sellingDate > currentDateChicago && !nextUpcoming) {
      nextUpcoming = day;
    }
  }

  return {
    timezone: COMPETITION_TIMEZONE,
    currentDate: currentDateChicago,
    isSimulatedClock,
    phase: 'day_off',
    activeSellingDay: null,
    activeSellingDate: null,
    referenceChallengeDay: lastPassed?.dayNumber ?? null,
    effectivePaceDay: lastPassed?.dayNumber ?? 0,
    nextSellingDay: nextUpcoming?.dayNumber ?? null,
    nextSellingDate: nextUpcoming?.sellingDate ?? null,
    nextDoorMessage: nextUpcoming
      ? `Next door opens ${formatSellingDate(nextUpcoming.sellingDate, 'weekday_short')}`
      : null,
  };
}

export function computeStandings(
  teams: TeamRecord[],
  reps: RepRecord[],
  ledger: SimpleLedgerAmount[],
  effectivePaceDay: number,
): { teams: TeamStanding[]; office: OfficeSummary } {
  const repTotals = new Map<string, number>();
  const repDayTotals = new Map<string, Record<number, number>>();

  for (const rep of reps) {
    repTotals.set(rep.id, 0);
    repDayTotals.set(rep.id, {});
  }

  for (const entry of ledger) {
    repTotals.set(entry.repId, (repTotals.get(entry.repId) ?? 0) + entry.amountCents);
    const byDay = repDayTotals.get(entry.repId) ?? {};
    byDay[entry.sellingDay] = (byDay[entry.sellingDay] ?? 0) + entry.amountCents;
    repDayTotals.set(entry.repId, byDay);
  }

  const sortedTeams = [...teams].sort((a, b) => a.sortOrder - b.sortOrder);

  const teamStandings: TeamStanding[] = sortedTeams.map((team) => {
    const teamReps = reps
      .filter((r) => r.teamId === team.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map<RepStanding>((rep) => {
        const totalCents = repTotals.get(rep.id) ?? 0;
        const remainingTo500kCents = Math.max(0, INDIVIDUAL_GOAL_CENTS - totalCents);
        const progressRatio = Math.max(0, Math.min(1, totalCents / INDIVIDUAL_GOAL_CENTS));
        return {
          id: rep.id,
          teamId: rep.teamId,
          displayName: rep.displayName,
          sortOrder: rep.sortOrder,
          totalCents,
          remainingTo500kCents,
          progressRatio,
          reached500k: totalCents >= INDIVIDUAL_GOAL_CENTS,
          dayTotalsCents: repDayTotals.get(rep.id) ?? {},
        };
      });

    // Team goal scales proportionally by headcount ($500K per rep):
    // 4 reps (Santa's Little Helpers) -> $2,000,000 | 6 reps (Snow Balls) -> $3,000,000
    const teamGoalCents = Math.max(1, teamReps.length) * INDIVIDUAL_GOAL_CENTS;
    const teamTotalCents = teamReps.reduce((acc, r) => acc + r.totalCents, 0);
    const sleighPositionRatio = Math.max(0, teamTotalCents / teamGoalCents);
    const clampedSleighRatio = Math.max(0, Math.min(1, sleighPositionRatio));
    const tier = evaluatePrizeTier(teamTotalCents, teamGoalCents, teamReps.length);
    const teamPaceTargetCents = calculateTeamPaceTargetCents(effectivePaceDay, teamGoalCents);

    return {
      id: team.id,
      name: team.name,
      shortName: team.shortName,
      totalCents: teamTotalCents,
      goalCents: teamGoalCents,
      sleighPositionRatio,
      clampedSleighRatio,
      tierLevel: tier.tierLevel,
      tierLabel: tier.tierLabel,
      tierStatusText: tier.tierStatusText,
      nextTierName: tier.nextTierName,
      dollarsToNextTierCents: tier.dollarsToNextTierCents,
      earnedItems: tier.earnedItems,
      paceTargetCents: teamPaceTargetCents,
      reps: teamReps,
    };
  });

  const officeTotalCents = teamStandings.reduce((acc, t) => acc + t.totalCents, 0);
  const officePaceTargetCents = calculateOfficePaceTargetCents(effectivePaceDay);
  const paceDeltaCents = officeTotalCents - officePaceTargetCents;

  let paceStatusText: string;
  if (effectivePaceDay === 0) {
    paceStatusText = 'Competition starts on Selling Day 1';
  } else if (paceDeltaCents < 0) {
    paceStatusText = `${formatCurrency(Math.abs(paceDeltaCents))} to today's finish line`;
  } else if (paceDeltaCents === 0) {
    paceStatusText = "Right on today's finish line!";
  } else {
    paceStatusText = `${formatCurrency(paceDeltaCents)} ahead of today's pace`;
  }

  const teamA = teamStandings[0];
  const teamB = teamStandings[1];
  const totalA = teamA?.totalCents ?? 0;
  const totalB = teamB?.totalCents ?? 0;
  const ratioA = teamA?.sleighPositionRatio ?? 0;
  const ratioB = teamB?.sleighPositionRatio ?? 0;

  let leadTeamId: OfficeSummary['leadTeamId'] = null;
  let leadAmountCents = 0;
  let leadStatusText = 'The sleighs are at the starting line.';

  if (totalA === 0 && totalB === 0) {
    leadTeamId = null;
    leadAmountCents = 0;
    leadStatusText = 'The sleighs are at the starting line.';
  } else if (Math.abs(ratioA - ratioB) < 0.00001) {
    leadTeamId = null;
    leadAmountCents = 0;
    leadStatusText = 'Sleighs are tied.';
  } else {
    const leader = ratioA > ratioB ? teamA : teamB;
    const pctLead = (Math.abs(ratioA - ratioB) * 100).toFixed(1).replace(/\.0$/, '');
    leadTeamId = leader.id;
    leadAmountCents = Math.abs(totalA - totalB);
    leadStatusText = `${leader.shortName} lead by ${pctLead}%`;
  }

  const allReps = teamStandings.flatMap((t) => t.reps);
  const all10Reps500k = allReps.length > 0 && allReps.every((r) => r.reached500k);

  const office: OfficeSummary = {
    totalCents: officeTotalCents,
    goalCents: OFFICE_GOAL_CENTS,
    progressRatio: Math.max(0, Math.min(1, officeTotalCents / OFFICE_GOAL_CENTS)),
    paceTargetCents: officePaceTargetCents,
    paceDeltaCents,
    paceStatusText,
    leadTeamId,
    leadAmountCents,
    leadStatusText,
    reached5m: officeTotalCents >= OFFICE_GOAL_CENTS,
    all10Reps500k,
  };

  return { teams: teamStandings, office };
}
