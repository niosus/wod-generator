// How well a set of moves goes together, and the best order for it. Lower is
// better and 0 is perfect. The rules are preferences, never bans, so a small
// pool still gives a workout. Where they come from, and why the weights are
// what they are: docs/specs/2026-12-27-workout-structure-design.md

import { gearOf } from '../data/equipment.js';

const BIG_MUSCLES = ['quads', 'posterior_chain', 'upper_push', 'upper_pull'];
const NO_GEAR = new Set(['bodyweight', 'running_area']);
const FREE_KINDS_OF_GEAR = 2;
/** A last-first clash only happens between rounds, so it counts for less. */
const ROUND_BREAK = 1 / 3;

const muscles = (m) => m.muscleFocus || [];
const shareBigMuscle = (a, b) =>
  BIG_MUSCLES.some((g) => muscles(a).includes(g) && muscles(b).includes(g));
const bothMainlyCore = (a, b) =>
  !shareBigMuscle(a, b) && muscles(a)[0] === 'core' && muscles(b)[0] === 'core';

/** Neighbouring pairs for which `clash` holds; the last-first pair counts a third. */
function countNeighbours(moves, { repeats }, clash) {
  let n = 0;
  for (let i = 1; i < moves.length; i++) if (clash(moves[i - 1], moves[i])) n++;
  if (repeats && moves.length > 2 && clash(moves[moves.length - 1], moves[0])) n += ROUND_BREAK;
  return n;
}

const beyond = (n, free) => Math.max(0, n - free);

/** Weights to load beyond the first, for one kind of gear. */
function extraWeights(moves, equipment) {
  const loads = moves.filter((m) => m.equipment === equipment && m.load).map((m) => m.load);
  return beyond(new Set(loads).size, 1);
}

/**
 * Each rule counts how often it is broken and costs `weight` a time. `ordered`
 * rules depend on the order of the moves.
 */
export const SET_RULES = [
  {
    id: 'neighbours-share-big-muscle',
    weight: 3,
    ordered: true,
    count: (moves, opts) => countNeighbours(moves, opts, shareBigMuscle)
  },
  {
    id: 'neighbours-mainly-core',
    weight: 2,
    ordered: true,
    count: (moves, opts) => countNeighbours(moves, opts, bothMainlyCore)
  },
  {
    id: 'demanding-lift-late-in-chipper',
    weight: 0.3,
    ordered: true,
    count: (moves, { chipper }) =>
      chipper
        ? moves.filter(
            (m, i) => i >= moves.length / 2 && (m.equipment === 'barbell' || m.intensity >= 4)
          ).length
        : 0
  },
  {
    id: 'kinds-of-gear',
    weight: 2,
    count: (moves, { limitGear }) => {
      const kinds = new Set(moves.flatMap(gearOf).filter((e) => !NO_GEAR.has(e)));
      return limitGear ? beyond(kinds.size, FREE_KINDS_OF_GEAR) : 0;
    }
  },
  { id: 'barbell-weights', weight: 3, count: (moves) => extraWeights(moves, 'barbell') },
  {
    id: 'dumbbell-and-kettlebell-weights',
    weight: 1,
    count: (moves) => extraWeights(moves, 'dumbbell') + extraWeights(moves, 'kettlebell')
  },
  {
    id: 'holds',
    weight: 2,
    count: (moves) => beyond(moves.filter((m) => m.unit === 'sec').length, 1)
  }
];

const ORDERED_RULES = SET_RULES.filter((r) => r.ordered);
const OTHER_RULES = SET_RULES.filter((r) => !r.ordered);
const total = (rules, moves, opts) =>
  rules.reduce((sum, r) => sum + r.weight * r.count(moves, opts), 0);

/**
 * @param {object[]} moves in workout order
 * @param {object} opts
 * @param {boolean} [opts.repeats] the moves are done again after the last one
 * @param {boolean} [opts.chipper] one long pass through all the moves
 * @param {boolean} [opts.limitGear] count kinds of gear
 */
export function scoreSet(moves, opts = {}) {
  return total(SET_RULES, moves, opts);
}

/** The order with the lowest score; the given order wins a tie. Tries them all: at most 720. */
export function bestOrder(moves, opts = {}) {
  let best = moves;
  let bestOrdered = total(ORDERED_RULES, moves, opts);
  const extend = (order, rest) => {
    if (bestOrdered === 0) return;
    if (rest.length === 0) {
      const score = total(ORDERED_RULES, order, opts);
      if (score < bestOrdered) {
        best = order;
        bestOrdered = score;
      }
      return;
    }
    for (const m of rest) {
      extend(
        [...order, m],
        rest.filter((other) => other !== m)
      );
    }
  };
  extend([], moves);
  return { moves: best, score: bestOrdered + total(OTHER_RULES, moves, opts) };
}
