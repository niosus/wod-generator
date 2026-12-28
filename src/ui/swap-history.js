// Undo: how the workout was before each swap. A swap can change the other rows' reps and the
// workout's name, so all of it is kept.
import { WorkoutGenerator } from '../core/index.js';

export function createSwapHistory() {
  const swaps = [];
  return {
    /** Call before row `idx` is swapped. */
    push(wod, idx) {
      const before = { ...wod, items: wod.items.map((item) => ({ ...item })) };
      swaps.push({ idx, before });
    },
    /**
     * Take back the last swap. `wod` changes in place, so that the card, the timer and
     * sharing keep their object. The intensity stays the one picked last.
     * @returns {number | null} the row that changed, null when there is nothing to take back
     */
    undo(wod) {
      const swap = swaps.pop();
      if (!swap) return null;
      const { intensity } = wod;
      for (const key of Object.keys(wod)) {
        if (!(key in swap.before)) delete wod[key];
      }
      Object.assign(wod, swap.before);
      if (wod.intensity !== intensity) WorkoutGenerator.rescaleWodIntensity(wod, intensity);
      return swap.idx;
    },
    /** The row changed last, null when there is none. */
    lastRow: () => swaps.at(-1)?.idx ?? null,
    clear() {
      swaps.length = 0;
    }
  };
}
