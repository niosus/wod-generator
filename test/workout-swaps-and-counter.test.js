// More promises of docs/specs/2026-12-27-workout-structure-design.md: swaps stay
// calm, and the counter of available workouts follows the generator.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bigSwapShare, rollMany, setups } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const { WorkoutGenerator, AppState, MOVEMENTS_DB, DEFAULT_EQUIPMENT_STATES } = core;
const baseline = JSON.parse(
  fs.readFileSync(new URL('./fixtures/structure-baseline.json', import.meta.url), 'utf8')
);

for (const setup of ['default', 'full']) {
  test(`a swap moves the other reps by over 25% hardly more often than before, ${setup}`, () => {
    // One seed alone swings by about 0.015, so average three.
    const shares = [12, 13, 14].map((seed) =>
      bigSwapShare(core, rollMany(core, setup, 3000, seed, { format: 'FOR_TIME' }))
    );
    const now = shares.reduce((sum, share) => sum + share, 0) / shares.length;
    const before = baseline.bigSwapShare[setup];
    // One rep number for all formats costs about 0.03, and weighting continuous cardio at
    // 0.5x against CAP_SHARE adds a small shift when swapping cardio with strength moves.
    assert.ok(now <= before + 0.05, `${now}, was ${before}`);
  });
}

// Six moves in few patterns, two of them holds, so every size of set occurs.
const SMALL_POOL = ['pushups', 'air_squats', 'situps', 'plank', 'step_back_lunges', 'high_knees'];

for (const duration of ['short', 'medium', 'long']) {
  for (const size of [2, 3, 4, 5, 6]) {
    test(`the workout counter is right: For Time, ${duration}, ${size} moves`, () => {
      const pool = SMALL_POOL.slice(-size);
      const equipmentStates = setups(core).bodyweight;
      const excluded = MOVEMENTS_DB.map((m) => m.id).filter((id) => !pool.includes(id));
      const settings = {
        format: 'FOR_TIME',
        duration,
        equipmentStates,
        excludedMovements: excluded
      };
      const seen = new Set(
        rollMany(core, 'bodyweight', 1000, 5, settings).map((w) =>
          WorkoutGenerator.getWodMovementSignature(w)
        )
      );
      Object.assign(AppState, {
        mode: 'algorithmic',
        format: 'FOR_TIME',
        duration,
        equipmentStates,
        excludedMovements: new Set(excluded)
      });
      try {
        assert.equal(WorkoutGenerator.getSelectionWorkoutStats().algoCount, seen.size);
      } finally {
        AppState.equipmentStates = { ...DEFAULT_EQUIPMENT_STATES };
        AppState.initDefaultExclusions();
      }
    });
  }
}
