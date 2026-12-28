// Shared by the workout-structure tests and make-structure-baseline.mjs. Takes
// the app's modules as arguments, so the script can run it on an older build.
import { mulberry32 } from './seeded-random.js';

const gearStates = (defaults, state) =>
  Object.fromEntries(Object.keys(defaults).map((k) => [k, state]));

/** Four kinds of gym, as equipmentStates. */
export function setups({ DEFAULT_EQUIPMENT_STATES }) {
  const off = gearStates(DEFAULT_EQUIPMENT_STATES, 'off');
  const bodyweight = { ...off, bodyweight: 'available' };
  return {
    default: { ...DEFAULT_EQUIPMENT_STATES },
    bodyweight,
    barbell: {
      ...bodyweight,
      barbell: 'available',
      pullup_bar: 'available',
      row_erg: 'available'
    },
    full: gearStates(DEFAULT_EQUIPMENT_STATES, 'available')
  };
}

/** `n` seeded rolls, short, medium and long in turn unless `settings` says otherwise. */
export function rollMany(core, setup, n, seed, settings = {}) {
  const rng = mulberry32(seed);
  const equipmentStates = setups(core)[setup];
  const durations = ['short', 'medium', 'long'];
  return Array.from({ length: n }, (_, i) =>
    core.generateWorkout(
      { mode: 'algorithmic', duration: durations[i % 3], equipmentStates, ...settings },
      { rng }
    )
  );
}

/** The first number a row shows: 12 for "12 reps (6 L/R)", NaN when there is none. */
export const leadingNumber = (item) => Number(String(item.repsDisplay).match(/^\d+/)?.[0]);

export const repsShown = (wod) => wod.items.map((it) => it.repsDisplay);

/** Share of rolls each movement appears in. */
export function moveShares(wods) {
  const counts = {};
  for (const wod of wods) {
    for (const { movement } of wod.items) counts[movement.id] = (counts[movement.id] || 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(counts)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([id, n]) => [id, Number((n / wods.length).toFixed(5))])
  );
}

/** Movements that can take the place of row 0: same pattern and gear, not in the workout. */
export function swapCandidates({ MOVEMENTS_DB }, wod) {
  const first = wod.items[0].movement;
  const used = new Set(wod.items.map((it) => it.movement.id));
  return MOVEMENTS_DB.filter(
    (m) =>
      m.pattern === first.pattern &&
      m.equipment === first.equipment &&
      m.difficulty !== 'hard' &&
      !used.has(m.id)
  );
}

/**
 * Swaps the first move of every medium or long For Time workout and returns the
 * share of swaps that change another row's reps by more than a quarter.
 */
export function bigSwapShare(core, wods) {
  let swaps = 0;
  let big = 0;
  wods.forEach((wod, i) => {
    if (wod.format !== 'FOR_TIME' || wod.isDescendingCouplet) return;
    if (wod.durationCategory === 'short') return;
    const options = swapCandidates(core, wod);
    if (options.length === 0) return;
    const before = wod.items.slice(1).map(leadingNumber);
    wod.items[0].movement = options[i % options.length];
    core.WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
    const after = wod.items.slice(1).map(leadingNumber);
    swaps++;
    if (after.some((n, k) => Math.abs(n - before[k]) / before[k] > 0.25)) big++;
  });
  return Number((big / swaps).toFixed(4));
}

/** The AppState a roll in v4.0.8-encodings.json was made with. */
export function applyRollState(
  { AppState, DEFAULT_EQUIPMENT_STATES },
  { mode, format, duration, gear }
) {
  AppState.equipmentStates =
    gear === 'default'
      ? // v4.0.8 links were made when the pull-up bar was on by default.
        { ...DEFAULT_EQUIPMENT_STATES, pullup_bar: 'available' }
      : Object.fromEntries(
          Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [
            k,
            gear === 'full' || k === 'bodyweight' ? 'available' : 'off'
          ])
        );
  AppState.includeHardMovements = false;
  AppState.initDefaultExclusions();
  Object.assign(AppState, {
    mode,
    format,
    duration,
    currentWod: null,
    recentWorkoutSignatures: []
  });
}

/** What an old link shows when opened, at each other intensity, and after a swap. */
export async function editsOfLink(core, roll) {
  const { WorkoutSharing, WorkoutGenerator } = core;
  const open = () => {
    applyRollState(core, roll);
    return WorkoutSharing.decodeWod(roll.payload);
  };
  const rescaled = async (tier) =>
    repsShown(WorkoutGenerator.rescaleWodIntensity(await open(), tier));
  const wod = await open();
  const opened = repsShown(wod);
  const target = swapCandidates(core, wod)[0];
  let swapped = null;
  if (target) {
    const [first] = wod.items;
    if (first.customScheme !== null && first.customScheme !== undefined) {
      first.customScheme = WorkoutGenerator.convertCustomScheme(
        first.movement,
        target,
        first.formatKey || wod.format,
        first.customScheme,
        WorkoutGenerator.buildWodContext(wod)
      );
    }
    first.movement = target;
    delete first.benchmarkCustomLabel;
    WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
    swapped = repsShown(wod);
  }
  return {
    payload: roll.payload,
    opened,
    moderate: await rescaled('moderate'),
    high: await rescaled('high'),
    swapped
  };
}
