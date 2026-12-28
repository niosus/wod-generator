// The second set of rep rules ("rules 2"). A workout made with them carries
// `repRules: 2`, and so does every context built from it. Without that field the
// generator's repsV1 counts, exactly as it did before: old links, saved timers
// and the classic benchmarks rely on it, so never change what it returns.
//
// The functions take the generator (`gen`) for repsV1 and its rounding helpers.
// Why each number is what it is: docs/specs/2026-12-27-workout-structure-design.md
import { MOVEMENT_IDS } from '../data/index.js';

/** The rules new workouts are made with. */
export const REP_RULES = 2;

export const TIER_FACTOR = { moderate: 0.8, standard: 1, high: 1.25 };
const EMOM_CALORIES = { moderate: 8, standard: 10, high: 12 };
/** Seconds of work a light move gets in an EMOM minute. */
const LIGHT_EMOM_SEC = 30;
/** Share of a For Time cap to fill with non-stop work. */
const CAP_SHARE = 0.4;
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

/** Seconds of non-stop work in one round, at standard intensity. */
function roundSeconds(gen, moves, context) {
  const standard = { ...context, intensity: 'standard' };
  return moves.reduce((sum, m) => sum + gen.repsV1(m, 'FOR_TIME', standard) * m.repSec, 0);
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

function emomReps(gen, mov, context, base) {
  if (gen.isEveryMinEmomContext('EMOM', context)) return base;
  const tier = gen.normalizeIntensity(context.intensity);
  if (unitOf(mov) === 'cal') return EMOM_CALORIES[tier];
  if (unitOf(mov) !== 'reps' || moveClass(mov) !== 'light') return base;
  const enough = (LIGHT_EMOM_SEC / mov.repSec) * TIER_FACTOR[tier];
  const snapped = gen.snapToStandardReps(enough, 'reps', 3, 60);
  return Math.max(base, gen.ensureEvenUnilateralValue(mov, snapped));
}

function forTimeReps(gen, mov, context, base) {
  const factor = volumeFactor(gen, mov, context);
  if (factor <= 1.05) return base;
  const raised = base * factor;
  if (unitOf(mov) === 'm') return roundTo(raised, 100);
  if (unitOf(mov) === 'sec') {
    return gen.ensureEvenUnilateralValue(mov, Math.min(MAX_HOLD_SEC, roundTo(raised, 5)));
  }
  const rounded = raised >= 20 ? roundTo(raised, 5) : Math.round(raised);
  const limit = Math.max(base, RAISE[moveClass(mov)].reps);
  return gen.ensureEvenUnilateralValue(mov, Math.min(limit, rounded));
}

/** Reps, metres, seconds or calories of one move under rules 2. */
export function repsV2(gen, mov, formatKey, context = {}) {
  const base = gen.repsV1(mov, formatKey, context);
  if (formatKey === 'EMOM') return emomReps(gen, mov, context, base);
  if (formatKey === 'FOR_TIME') return forTimeReps(gen, mov, context, base);
  return base;
}

/** Rounds that bring a round workout closest to CAP_SHARE of its cap. */
export function roundsForCap(gen, moves, context) {
  // Any count but 1, which means a chipper; repsV1 only asks which of the two it is.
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
