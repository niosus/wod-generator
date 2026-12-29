// Display wording shared by the workout card, the benchmarks list and the shared image.
// The generator's own strings stay as they are: share links and snapshots store them.
// `src/sharing` imports this file, so it must not import `core/index.js`, which imports sharing.
import { EQUIPMENT_CATALOG, gearOf } from '../data/index.js';
import { WorkoutGenerator } from '../generator/workout-generator.js';

export const sentenceCase = (text) => {
  const str = String(text ?? '');
  return str ? str[0].toUpperCase() + str.slice(1).toLowerCase() : '';
};

/**
 * A workout's name in title case: "SAVED BY THE BELL" -> "Saved By The Bell". The generator
 * writes names in capitals. Words that are not in capitals stay as they are, and so do
 * initials such as "DT".
 */
export const titleCase = (name) =>
  String(name ?? '').replace(/\p{L}[\p{L}'’]*/gu, (word) =>
    word !== word.toUpperCase() || /^[^AEIOUY]{2,}$/.test(word)
      ? word
      : word[0] + word.slice(1).toLowerCase()
  );

/**
 * The prescription as a plain phrase: "AMRAP • Max Rounds & Reps:" -> "AMRAP, Max Rounds & Reps".
 * @param {{ prescriptionHeader: string, format: string }} wod
 */
export const plainPrescription = (wod) =>
  WorkoutGenerator.formatBannerPrescriptionHeader(wod.prescriptionHeader, wod.format)
    .replace(/\s+[•—]\s+/g, ', ')
    .replace(/:$/, '');

/** "Hero benchmark" or "Benchmark", '' for a generated workout. */
export const benchmarkCategoryLabel = (wod) => {
  if (!wod.isBenchmark) return '';
  return /^(girls|hero) /i.test(wod.badgeType) ? sentenceCase(wod.badgeType) : 'Benchmark';
};

/** What kind of workout it is: the benchmark's kind, or that it was generated. */
export const workoutKindLabel = (wod) =>
  benchmarkCategoryLabel(wod) || (wod.items?.length > 0 ? 'Generated workout' : '');

/** The line under the title: "Tabata, 20s work / 10s rest, Generated workout". */
export const prescriptionLine = (wod) =>
  [
    plainPrescription(wod).replace(/\d+s (Work|Rest)\b/g, (interval) => interval.toLowerCase()),
    workoutKindLabel(wod)
  ]
    .filter(Boolean)
    .join(', ');

/**
 * Movement text without its interval: the prescription above the list already says it.
 * "Pull-Ups (20s Work / 10s Rest)" -> "Pull-Ups", "Burpees (20s:10s)" -> "Burpees",
 * "8x (20s Max Burpees / 10s Rest)" -> "Max Burpees".
 */
export const withoutInterval = (text) =>
  String(text ?? '')
    .replace(/^\d+x \(\d+s (.+) \/ \d+s Rest\)$/, '$1')
    .replace(/ \(\d+s Work \/ \d+s Rest\)/, '')
    .replace(/ \(\d+s:\d+s\)/, '')
    .replace(/\(\d+s:\d+s — /, '(');

/** The minute of an EMOM: "Min 2". '' for a "Death By" ladder's "MIN N", which says nothing. */
export const minuteLabel = (badge) => (badge === 'MIN N' ? '' : sentenceCase(badge));

const ALTERNATE_SIDES = 'Alternate sides';

/** Reps to show on a row; '' when every row would repeat the prescription ("8x 20s:10s"). */
export const rowReps = (repsDisplay) =>
  String(repsDisplay ?? '')
    .replace(/^\d+x \d+s:\d+s ?/, '')
    .replace(/^\(Alt L\/R\)$/, ALTERNATE_SIDES);

/**
 * A row's reps in the card's words: the total before the name, and what each side does.
 * "12 reps (6 L/R)" -> "12" and "6 per side".
 * @param {string} repsDisplay
 * @returns {{ total: string, perSide: string }} '' for what there is not
 */
export function repsAndSides(repsDisplay) {
  const reps = rowReps(repsDisplay);
  if (reps === ALTERNATE_SIDES) return { total: '', perSide: ALTERNATE_SIDES };
  const [, total, side] = reps.match(/^(.*?)(?: \(([^()]*) L\/R\))?$/s);
  return {
    total: total.replace(/ reps?$/, ''),
    perSide: side === 'Alt' ? ALTERNATE_SIDES : side ? `${side} per side` : ''
  };
}

/** The timer's target as its row starts: "8 reps (4 L/R) Thrusters" -> "8 Thrusters". */
export const shortTarget = (text) =>
  String(text ?? '')
    .replace(/ \([^()]* L\/R\)/, '')
    .replace(/^(\d+) reps? /, '$1 ');

/** What people call a piece of gear: "Dip Bars", "BikeErg". */
export const shortGearName = ({ id, name }) =>
  id === 'parallel_bars' ? 'Dip Bars' : name.split(' / ')[0];

/** The same inside a sentence: "dip bars". Brands such as "BikeErg" keep their capitals. */
export const gearInSentence = (gear) =>
  shortGearName(gear).replace(/\S+/g, (word) =>
    /[a-z][A-Z]/.test(word) ? word : word.toLowerCase()
  );

/** The movement's gear, or '' when it needs none or the shown `name` already says it. */
export function unnamedGear(mov, name = mov.name) {
  if (!mov.equipment || mov.equipment === 'bodyweight') return '';
  const isNamed = (gear) =>
    name.toLowerCase().includes(gear.split(/[ /]/)[0].toLowerCase().replace(/s$/, ''));
  return gearOf(mov)
    .map((id) => EQUIPMENT_CATALOG.find((e) => e.id === id)?.name || '')
    .filter((gear) => gear && !isNamed(gear))
    .join(' + ');
}
