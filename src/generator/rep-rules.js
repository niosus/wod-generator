// The second set of rep rules ("rules 2"). A workout made with them carries
// `repRules: 2`, and so does every context built from it. Without that field the
// generator's repsV1 counts, exactly as it did before: old links, saved timers
// and the classic benchmarks rely on it, so never change what it returns.
//
// The functions take the generator (`gen`) for repsV1 and its helpers.
// Why each number is what it is: docs/specs/2026-12-27-workout-structure-design.md
import { MOVEMENT_IDS, REP_ADJUSTMENTS } from '../data/index.js';

/** The rules new workouts are made with. */
export const REP_RULES = 2;

export const TIER_FACTOR = { moderate: 0.8, standard: 1, high: 1.25 };
const EMOM_CALORIES = { moderate: 8, standard: 10, high: 12 };
/** Target work-time budgets (seconds) for meter-based movements under rules 2. */
const EMOM_METER_SEC = { moderate: 27, standard: 36, high: 50 };
const EVERY_MIN_METER_SEC = { moderate: 14, standard: 20, high: 27 };
const METER_SEC = { moderate: 36, standard: 50, high: 64 };
const LONG_METER_SEC = { moderate: 75, standard: 100, high: 125 };
const CHIPPER_METER_SEC = {
  medium: { moderate: 75, standard: 100, high: 150 },
  long: { moderate: 100, standard: 150, high: 200 }
};
const DESCENDING_METER_SEC = {
  moderate: [75, 50, 25],
  standard: [100, 75, 50],
  high: [125, 100, 75]
};
/**
 * Reps of a move of intensity 1 (an air squat) in one round, in every format. They fall
 * as the intensity rises: twice as hard gives 45% fewer.
 */
const REPS_AT_ONE = 26;
const INTENSITY_POWER = -0.87;
/** Longest an EMOM set may take at standard intensity, so that it leaves time to rest. */
const MAX_EMOM_SEC = 35;
/** A chipper has one round, so each move gets the reps of about this many. */
const CHIPPER_ROUNDS = { medium: 3, long: 3.7 };
/** What each other move in the round that shares a muscle takes off. */
const SHARED_MUSCLE = 0.3;
const VERY_HARD = 5;
const VERY_HARD_CHIPPER = { moderate: 15, standard: 20, high: 25 };
/** Share of a For Time cap to fill with non-stop work. */
const CAP_SHARE = 0.4;
/**
 * Continuous cardio (`m` / `cal`) needs far less intra-set rest than lifting or
 * gymnastics, so each second counts half as much against CAP_SHARE (1.25x clock vs 2.5x).
 */
export const CARDIO_CAP_WEIGHT = 0.5;
/** How far rules 2 may raise a count: by this factor, up to this many reps. */
const RAISE = {
  light: { factor: 2, reps: 120 },
  medium: { factor: 1.4, reps: 60 },
  hard: { factor: 1.25, reps: 50 }
};
const MAX_HOLD_SEC = 90;
const MIN_ROUNDS = 3;
const MAX_ROUNDS = 8;

const JUMP_ROPE_IDS = new Set([MOVEMENT_IDS.DOUBLE_UNDERS, MOVEMENT_IDS.SINGLE_UNDERS]);
const DEATH_BY_THREES = new Set(['kb_swings', 'wall_balls']);

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const roundTo = (n, step) => Math.round(n / step) * step;
const unitOf = (mov) => mov.unit || 'reps';

/** How hard a move is for the muscles; not how long it takes. */
export function moveClass(mov) {
  const intensity = mov.intensity || 1.8;
  const muscles = mov.muscleFocus || [];
  const upperBody = muscles.includes('upper_push') || muscles.includes('upper_pull');
  if (intensity <= 1.3 && !upperBody) return 'light';
  return intensity >= 2.4 ? 'hard' : 'medium';
}

/** The line: reps in a round by intensity alone. */
export const repsOnLine = (mov) => REPS_AT_ONE * (mov.intensity || 1.8) ** INTENSITY_POWER;

/**
 * The one number each move has: its reps in a round, whatever the format. On the line,
 * unless it was adjusted by hand. The workout's length, difficulty and other moves
 * change it afterwards.
 */
export const repsPerRound = (mov) => REP_ADJUSTMENTS[mov.id] ?? repsOnLine(mov);

/** The nearest count people use: exact when low, then rounder. Even when sides alternate. */
function niceReps(gen, mov, reps, min, max) {
  const n = clamp(reps, min, max);
  if (gen.isUnilateral(mov)) return Math.max(2, roundTo(n, n <= 30 ? 2 : 10));
  if (n < 12.5) return Math.round(n);
  if (n >= 20) return roundTo(n, 5);
  return [12, 14, 15, 16, 18, 20].reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
}

function sharedMuscleFactor(mov, moves = []) {
  const muscles = mov.muscleFocus || [];
  const sharing = moves.filter(
    (m) => m.id !== mov.id && (m.muscleFocus || []).some((muscle) => muscles.includes(muscle))
  );
  return 1 / (1 + SHARED_MUSCLE * sharing.length);
}

/** Converts a work-time budget (seconds) into a cleanly rounded meter distance using `repSec`. */
function metersFromTimeBudget(mov, targetSec, minStep = 50, minMeters = 50) {
  const repSec = mov.repSec || 0.25;
  const raw = targetSec / repSec;
  const step = raw >= 500 ? Math.max(minStep, 100) : raw >= 250 ? Math.max(minStep, 50) : minStep;
  return Math.max(minMeters, Math.round(raw / step) * step);
}

/** Descending couplet distances derived from `repSec` under rules 2. */
export function metersDescendingScheme(mov, tier) {
  const budgets = DESCENDING_METER_SEC[tier] ?? DESCENDING_METER_SEC.standard;
  return budgets.map((sec) => `${metersFromTimeBudget(mov, sec, 50, 100)}m`).join(' - ');
}

function metersCount(gen, mov, formatKey, context) {
  const tier = gen.normalizeIntensity(context.intensity);
  const duration = context.durationCategory || 'medium';
  if (formatKey === 'EMOM') {
    if (gen.isEveryMinEmomContext(formatKey, context)) {
      return metersFromTimeBudget(mov, EVERY_MIN_METER_SEC[tier], 25, 50);
    }
    return metersFromTimeBudget(mov, EMOM_METER_SEC[tier], 25, 50);
  }
  if (gen.isChipperContext(formatKey, context)) {
    const table = duration === 'long' ? CHIPPER_METER_SEC.long : CHIPPER_METER_SEC.medium;
    return metersFromTimeBudget(mov, table[tier], 50, 100);
  }
  if (duration === 'long') {
    return metersFromTimeBudget(mov, LONG_METER_SEC[tier], 50, 100);
  }
  return metersFromTimeBudget(mov, METER_SEC[tier], 50, 50);
}

/** One round's count: by intensity for reps, by `repSec` for metres; holds and calories as in rules 1. */
function baseCount(gen, mov, formatKey, context) {
  if (unitOf(mov) === 'm') return metersCount(gen, mov, formatKey, context);
  if (unitOf(mov) !== 'reps') return gen.repsV1(mov, formatKey, context);
  const tier = gen.normalizeIntensity(context.intensity);
  const duration = context.durationCategory || 'medium';
  const moves = context.roundMovements || [];
  const fitting = formatKey === 'EMOM' ? MAX_EMOM_SEC / mov.repSec : Number.POSITIVE_INFINITY;
  const reps =
    Math.min(repsPerRound(mov), fitting) * TIER_FACTOR[tier] * sharedMuscleFactor(mov, moves);

  if (gen.isChipperContext(formatKey, context)) {
    const isVeryHard = (mov.intensity || 1.8) >= VERY_HARD;
    const max = isVeryHard ? VERY_HARD_CHIPPER[tier] : Math.min(100, RAISE[moveClass(mov)].reps);
    return niceReps(gen, mov, reps * (CHIPPER_ROUNDS[duration] ?? CHIPPER_ROUNDS.medium), 8, max);
  }
  const long = formatKey === 'EMOM' ? 0.95 : 0.9;
  const inLength = reps * ({ short: 1.05, long }[duration] ?? 1);
  if (gen.isEveryMinEmomContext(formatKey, context)) {
    const share = (context.numStations || moves.length || 2) >= 3 ? 0.4 : 0.55;
    return niceReps(gen, mov, inLength * share, 2, 20);
  }
  return niceReps(gen, mov, inLength, 3, 100);
}

/** Weighted seconds of work in one round against CAP_SHARE, at standard intensity. */
function roundSeconds(gen, moves, context) {
  const standard = { ...context, intensity: 'standard' };
  return moves.reduce((sum, m) => {
    const unit = unitOf(m);
    const weight = unit === 'm' || unit === 'cal' ? CARDIO_CAP_WEIGHT : 1;
    return sum + baseCount(gen, m, 'FOR_TIME', standard) * m.repSec * weight;
  }, 0);
}

/**
 * How much rules 2 raises a move in a medium or long For Time workout, to bring
 * the workout closer to CAP_SHARE. Never below 1. Counted at standard intensity,
 * so changing the intensity does not change the factor.
 */
function volumeFactor(gen, mov, context) {
  const moves = context.roundMovements || [];
  if (!context.rounds || context.durationCategory === 'short' || moves.length === 0) return 1;
  const isHard = (m) => moveClass(m) === 'hard';
  const target = (context.totalMinutes * 60 * CAP_SHARE) / context.rounds;
  const hardSec = roundSeconds(gen, moves.filter(isHard), context);
  const otherSec = roundSeconds(
    gen,
    moves.filter((m) => !isHard(m)),
    context
  );
  // Hard moves rise first, but only a little; the others take what is left.
  const hardFactor = clamp(target / (hardSec + otherSec), 1, RAISE.hard.factor);
  if (isHard(mov)) return hardFactor;
  const limit = unitOf(mov) === 'm' ? RAISE.light.factor : RAISE[moveClass(mov)].factor;
  // A swap for a workout of only hard moves is not in it itself, so nothing is left
  // to share out.
  if (otherSec === 0) return clamp(target / hardSec, 1, limit);
  return clamp((target - hardSec * hardFactor) / otherSec, 1, limit);
}

function forTimeReps(gen, mov, context, base) {
  const factor = volumeFactor(gen, mov, context);
  if (factor <= 1.05) return base;
  const raised = base * factor;
  if (unitOf(mov) === 'm') return roundTo(raised, 100);
  if (unitOf(mov) === 'sec') {
    return gen.ensureEvenUnilateralValue(mov, Math.min(MAX_HOLD_SEC, roundTo(raised, 5)));
  }
  return niceReps(gen, mov, raised, 3, Math.max(base, RAISE[moveClass(mov)].reps));
}

/** Reps, metres, seconds or calories of one move under rules 2. */
export function repsV2(gen, mov, formatKey, context = {}) {
  if (
    unitOf(mov) === 'cal' &&
    formatKey === 'EMOM' &&
    !gen.isEveryMinEmomContext('EMOM', context)
  ) {
    return EMOM_CALORIES[gen.normalizeIntensity(context.intensity)];
  }
  const base = baseCount(gen, mov, formatKey, context);
  if (formatKey === 'FOR_TIME') return forTimeReps(gen, mov, context, base);
  return base;
}

/** Rounds that bring a round workout closest to CAP_SHARE of its cap. */
export function roundsForCap(gen, moves, context) {
  // Any count but 1, which means a chipper; baseCount only asks which of the two it is.
  const round = roundSeconds(gen, moves, {
    ...context,
    rounds: MAX_ROUNDS,
    numStations: moves.length,
    roundMovements: moves
  });
  return clamp(Math.round((context.capMinutes * 60 * CAP_SHARE) / round), MIN_ROUNDS, MAX_ROUNDS);
}

/**
 * Reps a "Death By" adds each minute, or null where the scheme is the same under
 * both rules (jump rope and calories). A light move gets about 40 seconds of work
 * by minute 12.
 */
export function deathByStep(mov, tier) {
  if (unitOf(mov) === 'cal' || JUMP_ROPE_IDS.has(mov.id)) return null;
  let step = 1;
  if (moveClass(mov) === 'light') {
    step = [2, 3, 4, 5].find((n) => n * 12 * mov.repSec >= 40) ?? 10;
  } else if (DEATH_BY_THREES.has(mov.id)) step = 3;
  else if (moveClass(mov) === 'medium') step = 2;
  const shift = { moderate: -1, standard: 0, high: 1 }[tier] ?? 0;
  return Math.max(1, step + shift);
}
