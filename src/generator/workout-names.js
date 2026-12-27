// Names for rolled workouts. A name is stored and shared as its number: the
// index in WORKOUT_NAMES.
import { NAME_RULES, RETIRED_NAMES, WORKOUT_NAMES } from '../data/workout-names.js';

/** How likely a name is, by the kind of rule it comes from. */
const WEIGHTS = { pair: 6, move: 3, gear: 1 };

const NUMBER_OF = new Map(WORKOUT_NAMES.map((name, i) => [name, i]));
const RULES = NAME_RULES.map((rule) => ({
  weight: WEIGHTS[rule.kind],
  moves: new Set(rule.moves),
  partners: rule.kind === 'pair' ? new Set(rule.with) : null,
  numbers: rule.names.map((name) => NUMBER_OF.get(name))
}));

/** Whether a rule is about move `id` in a workout with these moves. */
function applies(rule, id, ids) {
  if (!rule.partners) return rule.moves.has(id);
  return ids.some(
    (other) =>
      other !== id &&
      ((rule.moves.has(id) && rule.partners.has(other)) ||
        (rule.moves.has(other) && rule.partners.has(id)))
  );
}

const intensityOf = (m) => m.intensity || 1.8;
const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];

function pickWeighted(weights, rng) {
  let left = rng() * [...weights.values()].reduce((a, b) => a + b, 0);
  for (const [number, weight] of weights) {
    left -= weight;
    if (left < 0) return number;
  }
  return [...weights.keys()].at(-1);
}

/** The text of a name, or null when there is no such number. */
export function nameText(number) {
  return Number.isInteger(number) ? (WORKOUT_NAMES[number] ?? null) : null;
}

/** Whether a name is about any of these moves, or about two of them for a pair. */
export function nameFits(number, moves) {
  const ids = moves.map((m) => m.id);
  return RULES.some(
    (rule) => rule.numbers.includes(number) && ids.some((id) => applies(rule, id, ids))
  );
}

/**
 * The number of a random name for a workout, or null if none fits. The hardest
 * move decides, a random one of them on a tie. When all its names are recent the
 * next hardest does, and when that leaves nothing a recent name is used again.
 *
 * @param {object[]} moves
 * @param {object} deps
 * @param {() => number} deps.rng random source returning [0, 1)
 * @param {number[]} [deps.recentNames] numbers to skip
 * @param {Set<number>} [deps.retired] numbers never to give out
 */
export function pickName(moves, { rng, recentNames = [], retired = RETIRED_NAMES }) {
  const ids = moves.map((m) => m.id);
  const pick = (skip) => {
    let candidates = moves;
    while (candidates.length > 0) {
      const top = Math.max(...candidates.map(intensityOf));
      const main = pickOne(
        candidates.filter((m) => intensityOf(m) === top),
        rng
      );
      const weights = new Map();
      for (const rule of RULES) {
        if (!applies(rule, main.id, ids)) continue;
        for (const number of rule.numbers) {
          if (retired.has(number) || skip.has(number)) continue;
          weights.set(number, Math.max(rule.weight, weights.get(number) ?? 0));
        }
      }
      if (weights.size > 0) return pickWeighted(weights, rng);
      candidates = candidates.filter((m) => m !== main);
    }
    return null;
  };
  return pick(new Set(recentNames)) ?? pick(new Set());
}
