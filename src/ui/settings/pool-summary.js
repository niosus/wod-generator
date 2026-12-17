// Selection pool summary: how many workouts the current settings can roll, in
// the quick bar (#selectionPoolSummary) and the advanced modal's badge.
import { html } from 'lit-html';
import { renderOwned } from '../render-owned.js';

const FORMAT_LABELS = {
  AMRAP: 'AMRAP',
  EMOM: 'EMOM',
  FOR_TIME: 'For Time',
  INTERVALS: 'Tabata'
};

const plural = (count, singular, pluralWord = `${singular}s`) =>
  count === 1 ? singular : pluralWord;

const num = (val, extraClass = 'text-zinc-900 dark:text-zinc-100') =>
  html`<strong class="font-mono font-bold tabular-nums ${extraClass}">${val.toLocaleString()}</strong>`;

const dotSep = html`<span class="text-zinc-300 dark:text-zinc-700 mx-1">·</span>`;

const EMPTY = 'text-rose-600 dark:text-rose-400';
const NO_MATCH = 'text-amber-700 dark:text-amber-300';

/**
 * The quick bar headline, its breakdown line, the modal badge text and the
 * tooltip both share, for generator stats `stats`.
 * @param {object} stats WorkoutGenerator.getSelectionWorkoutStats()
 */
export function describeSelectionPool(stats) {
  const formatPrefix =
    stats.format && stats.format !== 'ANY'
      ? `${FORMAT_LABELS[stats.format] || stats.format} · `
      : '';

  if (stats.activeMovementCount === 0) {
    return {
      headline: html`${num(0, EMPTY)} algorithmic${dotSep}${num(0, EMPTY)} classics`,
      breakdown: 'Enable at least 1 movement in Tune',
      modalText: html`${num(0, EMPTY)} algo${dotSep}${num(0, EMPTY)} classics`,
      tooltip:
        'No movements are currently active. Enable at least 1 equipment type and movement to generate workouts.'
    };
  }
  if (stats.mode === 'benchmark') {
    if (stats.benchmarkCount > 0) {
      return {
        headline: html`${num(stats.benchmarkCount)} classic ${plural(stats.benchmarkCount, 'benchmark')}`,
        breakdown: `${formatPrefix}${stats.activeMovementCount} ${plural(stats.activeMovementCount, 'movement')}`,
        modalText: html`${num(stats.benchmarkCount)} ${plural(stats.benchmarkCount, 'classic')}`,
        tooltip: `${stats.benchmarkCount} classical benchmark ${plural(stats.benchmarkCount, 'workout')} match your current gear, format, and duration.`
      };
    }
    const fallbackScopeLabel =
      stats.fallbackScope === 'broader' ? 'other durations' : 'all-gear classics';
    return {
      headline: html`${num(0, NO_MATCH)} matching classics`,
      breakdown: `${formatPrefix}Falls back to ${stats.fallbackBenchmarkCount} across ${fallbackScopeLabel}`,
      modalText: html`${num(0, NO_MATCH)} exact (${stats.fallbackBenchmarkCount} fallback)`,
      tooltip: `0 classical benchmarks match your exact gear, format, and duration; rolling will fall back to ${stats.fallbackBenchmarkCount} ${fallbackScopeLabel}.`
    };
  }
  if (stats.mode === 'algorithmic') {
    return {
      headline: html`${num(stats.algoCount)} algorithmic ${plural(stats.algoCount, 'workout')}`,
      breakdown: `${formatPrefix}${stats.activeMovementCount} ${plural(stats.activeMovementCount, 'movement')}`,
      modalText: html`${num(stats.algoCount)} algo`,
      tooltip: `${stats.algoCount.toLocaleString()} unique algorithmic ${plural(stats.algoCount, 'workout')} from ${stats.effectiveMovementCount} eligible movements (${stats.activeMovementCount} active).`
    };
  }
  return {
    headline: html`${num(stats.algoCount)} algorithmic${dotSep}${num(stats.benchmarkCount)} ${plural(stats.benchmarkCount, 'classic')}`,
    breakdown: `${formatPrefix}${stats.activeMovementCount} ${plural(stats.activeMovementCount, 'movement')}`,
    modalText: html`${num(stats.algoCount)} algo${dotSep}${num(stats.benchmarkCount)} ${plural(stats.benchmarkCount, 'classic')}`,
    tooltip: `${stats.algoCount.toLocaleString()} algorithmic ${plural(stats.algoCount, 'workout')} (from ${stats.effectiveMovementCount} eligible movements) and ${stats.benchmarkCount} matching classical ${plural(stats.benchmarkCount, 'benchmark')} (from ${stats.activeMovementCount} active movements).`
  };
}

/**
 * Draw the pool summary for generator stats `stats`.
 * @param {object} stats WorkoutGenerator.getSelectionWorkoutStats()
 */
export function renderSelectionPoolSummary(stats) {
  const headlineEl = document.getElementById('selectionPoolHeadline');
  const breakdownEl = document.getElementById('selectionPoolBreakdown');
  const summaryEl = document.getElementById('selectionPoolSummary');
  const modalBadgeEl = document.getElementById('modalSelectionPoolBadge');
  const modalTextEl = document.getElementById('modalSelectionPoolText');

  const { headline, breakdown, modalText, tooltip } = describeSelectionPool(stats);

  if (headlineEl) renderOwned(headline, headlineEl);
  if (breakdownEl) breakdownEl.textContent = breakdown;
  if (summaryEl) summaryEl.title = tooltip;
  if (modalTextEl) renderOwned(modalText, modalTextEl);
  if (modalBadgeEl) {
    modalBadgeEl.title = tooltip;
    const isEmpty = stats.activeMovementCount === 0;
    modalBadgeEl.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] ml-auto sm:ml-0 transition ${
      isEmpty
        ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
    }`;
  }
}
