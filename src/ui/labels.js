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

/** What the card says under the title: the benchmark's kind, or that the workout was generated. */
export const workoutKindLabel = (wod) =>
  benchmarkCategoryLabel(wod) || (wod.items?.length > 0 ? 'Generated workout' : '');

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

/** Reps to show on a row; '' when every row would repeat the prescription ("8x 20s:10s"). */
export const rowReps = (repsDisplay) =>
  String(repsDisplay ?? '')
    .replace(/^\d+x \d+s:\d+s ?/, '')
    .replace(/^\(Alt L\/R\)$/, 'Alternate sides');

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
