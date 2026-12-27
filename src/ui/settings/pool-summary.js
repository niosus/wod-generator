// How many workouts the current settings can roll: a count in the Tune modal,
// and a warning under the quick bar when nothing matches.

const plural = (count, singular, pluralWord = `${singular}s`) =>
  `${count.toLocaleString()} ${count === 1 ? singular : pluralWord}`;

/**
 * The Tune modal's count and the quick bar's warning ('' when all is well) for
 * generator stats `stats`.
 * @param {object} stats WorkoutGenerator.getSelectionWorkoutStats()
 * @returns {{ count: string, warning: string }}
 */
export function describeSelectionPool(stats) {
  if (stats.activeMovementCount === 0) {
    return {
      count: 'No workouts',
      warning: 'No movements are turned on. Choose equipment in Tune.'
    };
  }
  const benchmarks = plural(stats.benchmarkCount, 'benchmark');
  if (stats.mode === 'benchmark') {
    if (stats.benchmarkCount > 0) return { count: benchmarks, warning: '' };
    const instead =
      stats.fallbackScope === 'broader' ? 'of any duration' : 'that may need other equipment';
    return {
      count: 'No matching benchmarks',
      warning: `No benchmarks match these settings. Re-roll picks one ${instead}.`
    };
  }
  const generated = plural(stats.algoCount, 'generated workout');
  return {
    count: stats.mode === 'algorithmic' ? generated : `${generated} and ${benchmarks}`,
    warning: ''
  };
}

/**
 * Draw the count and the warning for generator stats `stats`.
 * @param {object} stats WorkoutGenerator.getSelectionWorkoutStats()
 */
export function renderSelectionPoolSummary(stats) {
  const { count, warning } = describeSelectionPool(stats);
  const countEl = document.getElementById('modalSelectionPoolText');
  if (countEl) countEl.textContent = count;
  const warningEl = document.getElementById('selectionPoolWarning');
  if (warningEl) {
    warningEl.textContent = warning;
    warningEl.classList.toggle('hidden', !warning);
  }
}
