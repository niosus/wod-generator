// Undo: each changed row can go back to the movement it had before, in any order. A swap can
// change the other rows' reps and the workout's name, so the workout is kept as it was before
// each swap. To take back an older one, the later ones are made again without it.
import { WorkoutGenerator } from '../core/index.js';
import { nameFits } from '../generator/workout-names.js';

/** @typedef {{ movement: object, customScheme?: unknown }} Change
 *   without `customScheme` the row keeps the one it has */

const copyOf = (wod) => ({ ...wod, items: wod.items.map((item) => ({ ...item })) });

/** Make `wod` equal to `before`. The object stays: the card, the timer and sharing hold it. */
function restore(wod, before) {
  for (const key of Object.keys(wod)) {
    if (!(key in before)) delete wod[key];
  }
  Object.assign(wod, before);
}

function rescale(wod, intensity) {
  if (wod.intensity !== intensity) WorkoutGenerator.rescaleWodIntensity(wod, intensity);
}

export function createSwapHistory() {
  let swaps = [];

  /** Give row `idx` another movement. */
  function swap(wod, idx, change) {
    swaps.push({ idx, change, before: copyOf(wod) });
    const item = wod.items[idx];
    item.movement = change.movement;
    if (change.customScheme !== undefined) item.customScheme = change.customScheme;
    delete item.benchmarkCustomLabel;
    WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
    WorkoutGenerator.renameAfterSwap(wod);
  }

  return {
    swap,
    /**
     * Take back the last swap of row `idx`. The intensity stays the one picked last.
     * @returns {boolean} false when the row has none
     */
    undo(wod, idx) {
      const at = swaps.findLastIndex((entry) => entry.idx === idx);
      if (at < 0) return false;
      const { intensity, title, nameId } = wod;
      const [{ before }, ...later] = swaps.slice(at);
      swaps = swaps.slice(0, at);
      restore(wod, before);
      for (const entry of later) {
        rescale(wod, entry.before.intensity);
        swap(wod, entry.idx, entry.change);
      }
      rescale(wod, intensity);
      // Made again, a swap picks a new name. The one that is shown is as good if it fits.
      const isRenamed = wod.nameId !== before.nameId && wod.nameId !== nameId;
      if (
        isRenamed &&
        nameFits(
          nameId,
          wod.items.map((item) => item.movement)
        )
      ) {
        Object.assign(wod, { title, nameId });
      }
      return true;
    },
    /** Whether row `idx` has a swap to take back. */
    has: (idx) => swaps.some((entry) => entry.idx === idx),
    clear() {
      swaps = [];
    }
  };
}
