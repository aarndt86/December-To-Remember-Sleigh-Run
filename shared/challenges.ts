import { formatCurrency } from './formatting.js';
import type {
  AdventChallengeConfig,
  ChallengeEvaluation,
  RepStanding,
  ScheduleStatus,
  SellingDayRecord,
  TeamChallengeBreakdown,
  TeamStanding,
} from './types.js';

function getRepDayVolume(rep: RepStanding, dayNumber: number): number {
  return rep.dayTotalsCents[dayNumber] ?? 0;
}

function getRepCumulativeThroughDay(rep: RepStanding, dayNumber: number): number {
  let sum = 0;
  for (const [dStr, cents] of Object.entries(rep.dayTotalsCents)) {
    const d = Number(dStr);
    if (d <= dayNumber) {
      sum += cents;
    }
  }
  return sum;
}

export function evaluateChallenge(
  config: AdventChallengeConfig,
  sellingDay: SellingDayRecord,
  teams: TeamStanding[],
  schedule: ScheduleStatus,
  includePrivateFutureDetails: boolean,
): ChallengeEvaluation {
  const dayNumber = config.dayNumber;

  const isToday = schedule.phase === 'selling_day' && schedule.activeSellingDay === dayNumber;
  const isPast =
    schedule.phase === 'after_end' ||
    (schedule.referenceChallengeDay !== null && dayNumber < schedule.referenceChallengeDay) ||
    (schedule.phase === 'day_off' &&
      schedule.referenceChallengeDay !== null &&
      dayNumber <= schedule.referenceChallengeDay);
  const isUnlocked = isToday || isPast;
  const isFuture = !isUnlocked;

  // On public TV display, never leak future challenge title, rule, target, or prize!
  if (isFuture && !includePrivateFutureDetails) {
    return {
      dayNumber,
      sellingDate: sellingDay.sellingDate,
      isUnlocked: false,
      isToday: false,
      isPast: false,
      isFuture: true,
      title: null,
      description: null,
      ruleType: null,
      targetValue: null,
      secondaryValue: null,
      dailyPrize: null,
      completed: false,
      progressRatio: 0,
      currentValue: 0,
      statusLine: 'Locked until selling day',
      qualifyingRepIds: [],
      qualifyingRepNames: [],
      teamBreakdowns: null,
    };
  }

  const allReps = teams.flatMap((t) => t.reps);
  const rudolph = teams.find((t) => t.id === 'team_rudolph');
  const blitzen = teams.find((t) => t.id === 'team_blitzen');

  let completed = false;
  let progressRatio = 0;
  let currentValue = 0;
  let statusLine = '';
  let qualifyingRepIds: string[] = [];
  let qualifyingRepNames: string[] = [];
  let teamBreakdowns: TeamChallengeBreakdown[] | null = null;

  switch (config.ruleType) {
    case 'office_day_volume': {
      const totalDayCents = allReps.reduce((acc, r) => acc + getRepDayVolume(r, dayNumber), 0);
      currentValue = totalDayCents;
      completed = totalDayCents >= config.targetValue;
      progressRatio = config.targetValue > 0 ? Math.max(0, Math.min(1, totalDayCents / config.targetValue)) : 1;
      const remaining = Math.max(0, config.targetValue - totalDayCents);
      statusLine = completed
        ? `${config.title} complete! (${formatCurrency(totalDayCents)})`
        : `${formatCurrency(totalDayCents)} of ${formatCurrency(config.targetValue)} · ${formatCurrency(remaining)} to go`;
      break;
    }

    case 'office_cumulative_volume': {
      const cumCents = allReps.reduce((acc, r) => acc + getRepCumulativeThroughDay(r, dayNumber), 0);
      currentValue = cumCents;
      completed = cumCents >= config.targetValue;
      progressRatio = config.targetValue > 0 ? Math.max(0, Math.min(1, cumCents / config.targetValue)) : 1;
      const remaining = Math.max(0, config.targetValue - cumCents);
      statusLine = completed
        ? `${config.title} complete! (${formatCurrency(cumCents)})`
        : `${formatCurrency(cumCents)} of ${formatCurrency(config.targetValue)} · ${formatCurrency(remaining)} to go`;
      break;
    }

    case 'distinct_reps_positive_day': {
      const qualified = allReps.filter((r) => getRepDayVolume(r, dayNumber) > 0);
      qualifyingRepIds = qualified.map((r) => r.id);
      qualifyingRepNames = qualified.map((r) => r.displayName);
      currentValue = qualified.length;
      completed = qualified.length >= config.targetValue;
      progressRatio = config.targetValue > 0 ? Math.max(0, Math.min(1, qualified.length / config.targetValue)) : 1;
      const needed = Math.max(0, config.targetValue - qualified.length);
      statusLine = completed
        ? `${config.title} complete!`
        : `${qualified.length} of ${config.targetValue} reps on the board · Need ${needed} more ${needed === 1 ? 'rep' : 'reps'}`;
      break;
    }

    case 'both_teams_day_volume': {
      teamBreakdowns = teams.map((team) => {
        const teamDayCents = team.reps.reduce((acc, r) => acc + getRepDayVolume(r, dayNumber), 0);
        const qualifying = team.reps.filter((r) => getRepDayVolume(r, dayNumber) > 0);
        return {
          teamId: team.id,
          teamName: team.name,
          shortName: team.shortName,
          currentValue: teamDayCents,
          targetValue: config.targetValue,
          met: teamDayCents >= config.targetValue,
          qualifyingRepIds: qualifying.map((r) => r.id),
          qualifyingRepNames: qualifying.map((r) => r.displayName),
        };
      });
      completed = teamBreakdowns.every((tb) => tb.met);
      currentValue = teamBreakdowns.reduce((acc, tb) => acc + Math.min(tb.currentValue, tb.targetValue), 0);
      const totalTarget = config.targetValue * Math.max(1, teamBreakdowns.length);
      progressRatio = totalTarget > 0 ? Math.max(0, Math.min(1, currentValue / totalTarget)) : 1;

      if (completed) {
        statusLine = `${config.title} complete!`;
      } else {
        const missing = teamBreakdowns
          .filter((tb) => !tb.met)
          .map((tb) => `${tb.shortName} needs ${formatCurrency(tb.targetValue - tb.currentValue)}`);
        statusLine = `${missing.join(' · ')} to complete today's challenge.`;
      }
      break;
    }

    case 'reps_min_day_volume': {
      const minCents = config.secondaryValue ?? 0;
      const qualified = allReps.filter((r) => getRepDayVolume(r, dayNumber) >= minCents);
      qualifyingRepIds = qualified.map((r) => r.id);
      qualifyingRepNames = qualified.map((r) => r.displayName);
      currentValue = qualified.length;
      completed = qualified.length >= config.targetValue;
      progressRatio = config.targetValue > 0 ? Math.max(0, Math.min(1, qualified.length / config.targetValue)) : 1;

      if (completed) {
        statusLine = `${config.title} complete! (${qualifyingRepNames.join(', ')})`;
      } else if (config.targetValue === 1) {
        const leader = [...allReps].sort((a, b) => getRepDayVolume(b, dayNumber) - getRepDayVolume(a, dayNumber))[0];
        const leaderVol = leader ? getRepDayVolume(leader, dayNumber) : 0;
        if (leader && leaderVol > 0) {
          const toGo = Math.max(0, minCents - leaderVol);
          progressRatio = minCents > 0 ? Math.max(0, Math.min(1, leaderVol / minCents)) : 0;
          statusLine = `Closest: ${leader.displayName} at ${formatCurrency(leaderVol)} (${formatCurrency(toGo)} to go)`;
        } else {
          statusLine = `0 of 1 rep at ${formatCurrency(minCents)} today`;
        }
      } else {
        const needed = Math.max(0, config.targetValue - qualified.length);
        statusLine = `${qualified.length} of ${config.targetValue} reps at ${formatCurrency(minCents)}+ · Need ${needed} more`;
      }
      break;
    }

    case 'each_team_distinct_reps_positive_day': {
      // Exact behavior required for Day 6 (Reindeer Roll Call) and Day 17 (All Hands on Deck)
      teamBreakdowns = teams.map((team) => {
        const qualifying = team.reps.filter((r) => getRepDayVolume(r, dayNumber) > 0);
        return {
          teamId: team.id,
          teamName: team.name,
          shortName: team.shortName,
          currentValue: qualifying.length,
          targetValue: config.targetValue,
          met: qualifying.length >= config.targetValue,
          qualifyingRepIds: qualifying.map((r) => r.id),
          qualifyingRepNames: qualifying.map((r) => r.displayName),
        };
      });
      qualifyingRepIds = teamBreakdowns.flatMap((tb) => tb.qualifyingRepIds);
      qualifyingRepNames = teamBreakdowns.flatMap((tb) => tb.qualifyingRepNames);
      completed = teamBreakdowns.every((tb) => tb.met);
      currentValue = teamBreakdowns.reduce((acc, tb) => acc + Math.min(tb.currentValue, tb.targetValue), 0);
      const totalBulbs = config.targetValue * Math.max(1, teamBreakdowns.length);
      progressRatio = totalBulbs > 0 ? Math.max(0, Math.min(1, currentValue / totalBulbs)) : 1;

      if (completed) {
        statusLine = `${config.title} complete!`;
      } else {
        const teamATb = teamBreakdowns.find((t) => t.teamId === 'team_rudolph');
        const teamBTb = teamBreakdowns.find((t) => t.teamId === 'team_blitzen');
        const parts: string[] = [];
        if (teamATb && !teamATb.met) {
          const need = teamATb.targetValue - teamATb.currentValue;
          parts.push(`${rudolph?.shortName ?? "Santa's Little Helpers"} need ${need} more ${need === 1 ? 'rep' : 'reps'}`);
        }
        if (teamBTb && !teamBTb.met) {
          const need = teamBTb.targetValue - teamBTb.currentValue;
          parts.push(`${blitzen?.shortName ?? 'Snow Balls'} need ${need} more ${need === 1 ? 'rep' : 'reps'}`);
        }
        statusLine = `${parts.join(' and ')} to complete today's challenge.`;
      }
      break;
    }

    case 'each_team_rep_min_day_volume': {
      teamBreakdowns = teams.map((team) => {
        const qualifying = team.reps.filter((r) => getRepDayVolume(r, dayNumber) >= config.targetValue);
        const topVol = team.reps.reduce((max, r) => Math.max(max, getRepDayVolume(r, dayNumber)), 0);
        return {
          teamId: team.id,
          teamName: team.name,
          shortName: team.shortName,
          currentValue: topVol,
          targetValue: config.targetValue,
          met: qualifying.length >= 1,
          qualifyingRepIds: qualifying.map((r) => r.id),
          qualifyingRepNames: qualifying.map((r) => r.displayName),
        };
      });
      qualifyingRepIds = teamBreakdowns.flatMap((tb) => tb.qualifyingRepIds);
      qualifyingRepNames = teamBreakdowns.flatMap((tb) => tb.qualifyingRepNames);
      completed = teamBreakdowns.every((tb) => tb.met);
      currentValue = teamBreakdowns.filter((tb) => tb.met).length;
      progressRatio =
        teamBreakdowns.reduce((acc, tb) => acc + Math.min(1, tb.currentValue / Math.max(1, tb.targetValue)), 0) /
        Math.max(1, teamBreakdowns.length);

      if (completed) {
        statusLine = `${config.title} complete!`;
      } else {
        const missing = teamBreakdowns
          .filter((tb) => !tb.met)
          .map((tb) => `${tb.shortName} needs a rep at ${formatCurrency(tb.targetValue)}`);
        statusLine = `${missing.join(' · ')}.`;
      }
      break;
    }
  }

  return {
    dayNumber,
    sellingDate: sellingDay.sellingDate,
    isUnlocked,
    isToday,
    isPast,
    isFuture,
    title: config.title,
    description: config.description,
    ruleType: config.ruleType,
    targetValue: config.targetValue,
    secondaryValue: config.secondaryValue,
    dailyPrize: config.dailyPrize || null,
    completed,
    progressRatio,
    currentValue,
    statusLine,
    qualifyingRepIds,
    qualifyingRepNames,
    teamBreakdowns,
  };
}

export function evaluateAllChallenges(
  configs: AdventChallengeConfig[],
  sellingDays: SellingDayRecord[],
  teams: TeamStanding[],
  schedule: ScheduleStatus,
  includePrivateFutureDetails: boolean,
): ChallengeEvaluation[] {
  const dayMap = new Map(sellingDays.map((d) => [d.dayNumber, d]));
  return [...configs]
    .sort((a, b) => a.dayNumber - b.dayNumber)
    .map((cfg) => {
      const sd = dayMap.get(cfg.dayNumber) ?? { dayNumber: cfg.dayNumber, sellingDate: '' };
      return evaluateChallenge(cfg, sd, teams, schedule, includePrivateFutureDetails);
    });
}
