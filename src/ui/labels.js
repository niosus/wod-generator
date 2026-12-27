// Display wording shared by the workout card and the benchmarks list. The
// generator's own strings stay as they are: share links and snapshots store them.
import { WorkoutGenerator } from '../core/index.js';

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

/**
 * Movement text without its interval: the prescription above the list already says it.
 * "Pull-Ups (20s Work / 10s Rest)" -> "Pull-Ups", "Burpees (20s:10s)" -> "Burpees".
 */
export const withoutInterval = (text) =>
  String(text ?? '')
    .replace(/ \(\d+s Work \/ \d+s Rest\)/, '')
    .replace(/ \(\d+s:\d+s\)/, '')
    .replace(/\(\d+s:\d+s — /, '(');

/** Reps to show on a row; '' when every row would repeat the prescription ("8x 20s:10s"). */
export const rowReps = (repsDisplay) =>
  String(repsDisplay ?? '')
    .replace(/^\d+x \d+s:\d+s ?/, '')
    .replace(/^\(Alt L\/R\)$/, 'Alternate sides');
