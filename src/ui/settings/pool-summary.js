// How many workouts the current settings can roll, under the settings in Setup, or
// a warning when nothing matches.

const plural = (count, singular, pluralWord = `${singular}s`) =>
  `${count.toLocaleString()} ${count === 1 ? singular : pluralWord}`;

/**
 * What Setup says for generator stats `stats`.
 * @param {object} stats WorkoutGenerator.getSelectionWorkoutStats()
 * @returns {{ text: string, isWarning: boolean }}
 */
export function describeSelectionPool(stats) {
  const warning = (text) => ({ text, isWarning: true });
  if (stats.activeMovementCount === 0) {
    return warning('No movements are turned on. Check Equipment and Movements.');
  }
  const benchmarks = plural(stats.benchmarkCount, 'benchmark');
  if (stats.mode === 'benchmark') {
    if (stats.benchmarkCount > 0) return { text: benchmarks, isWarning: false };
    const instead =
      stats.fallbackScope === 'broader' ? 'of any length' : 'that may need other equipment';
    return warning(`No benchmarks match these settings. Roll picks one ${instead}.`);
  }
  const generated = plural(stats.algoCount, 'generated workout');
  return {
    text: stats.mode === 'algorithmic' ? generated : `${generated} and ${benchmarks}`,
    isWarning: false
  };
}

/**
 * Draw it into Setup.
 * @param {object} stats WorkoutGenerator.getSelectionWorkoutStats()
 */
export function renderSelectionPoolSummary(stats) {
  const el = document.getElementById('setupPoolText');
  if (!el) return;
  const { text, isWarning } = describeSelectionPool(stats);
  // Screen readers announce every write, so only write what is new.
  if (el.textContent !== text) el.textContent = text;
  el.classList.toggle('text-rose', isWarning);
}
