// What the design promises about rolled workouts, checked on thousands of seeded
// rolls (docs/specs/2026-12-27-workout-structure-design.md, "How we know it works").
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leadingNumber, moveShares, rollMany, setups } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const { WorkoutGenerator } = core;
const { REP_RULES, CARDIO_CAP_WEIGHT, moveClass } = await import('../src/generator/rep-rules.js');
const { bestOrder, scoreSet } = await import('../src/generator/set-score.js');
const baseline = JSON.parse(
  fs.readFileSync(new URL('./fixtures/structure-baseline.json', import.meta.url), 'utf8')
);

const movesOf = (wod) => wod.items.map((it) => it.movement);
const workMinutes = (wod) =>
  (wod.items.reduce((sec, it) => {
    const unit = it.movement.unit ?? 'reps';
    const weight = unit === 'm' || unit === 'cal' ? CARDIO_CAP_WEIGHT : 1;
    return sec + leadingNumber(it) * it.movement.repSec * weight;
  }, 0) *
    wod.rounds) /
  60;
const isRounds = (wod) => wod.format === 'FOR_TIME' && wod.rounds > 1;
const isChipper = (wod) => wod.format === 'FOR_TIME' && wod.rounds === 1;
const isDeathBy = (wod) => wod.format === 'EMOM' && wod.rounds === 0;

for (const setup of Object.keys(setups(core))) {
  test(`rolled workouts, ${setup} gear`, async (t) => {
    const wods = rollMany(core, setup, 3000, 7);
    const several = wods.filter((w) => w.items.length > 1);
    const share = (list, fn) => list.filter(fn).length / list.length;

    await t.test('every workout records its rep rules', () => {
      assert.ok(wods.every((w) => w.repRules === REP_RULES));
    });

    await t.test('no row, swap or easier option is without a number', () => {
      for (const wod of wods) assert.doesNotMatch(JSON.stringify(wod), /NaN|undefined|Infinity/);
    });

    await t.test('neighbours clash in under 2%', () => {
      const clash = (a, b) => scoreSet([a, b], { limitGear: false }) >= 2;
      const neighboursClash = (w) => movesOf(w).some((m, i, all) => i > 0 && clash(all[i - 1], m));
      assert.ok(share(several, neighboursClash) < 0.02, `${share(several, neighboursClash)}`);
    });

    await t.test('bar weights differ in under 3%', () => {
      const barLoads = (w) =>
        new Set(
          movesOf(w)
            .filter((m) => m.equipment === 'barbell' && m.load)
            .map((m) => m.load)
        );
      assert.ok(share(several, (w) => barLoads(w).size > 1) < 0.03);
    });

    await t.test('light EMOM moves fill 12 to 40 seconds, half of them 22 or more', () => {
      const seconds = wods
        .filter((w) => w.format === 'EMOM' && !isDeathBy(w))
        .flatMap((w) => w.items)
        .filter((it) => (it.movement.unit ?? 'reps') === 'reps')
        .filter((it) => moveClass(it.movement) === 'light')
        .map((it) => leadingNumber(it) * it.movement.repSec)
        .sort((x, y) => x - y);
      assert.ok(seconds.length > 20, `${seconds.length} moves`);
      assert.ok(seconds[0] >= 12 && seconds.at(-1) <= 40, `${seconds[0]} to ${seconds.at(-1)}`);
      // 22 to 27, depending on the seed.
      assert.ok(seconds[seconds.length >> 1] >= 22, `median ${seconds[seconds.length >> 1]}`);
    });

    await t.test('no 21-15-9 has a hold', () => {
      const couplets = wods.filter((w) => w.isDescendingCouplet);
      assert.ok(couplets.length > 50);
      assert.ok(couplets.every((w) => movesOf(w).every((m) => m.unit !== 'sec')));
    });

    await t.test('chippers have 5 moves when medium and 6 when long', () => {
      const chippers = wods.filter(isChipper);
      assert.ok(chippers.length > 50);
      for (const w of chippers) {
        assert.equal(w.items.length, w.durationCategory === 'long' ? 6 : 5);
      }
    });

    await t.test('every move still comes up, a third to 2.5 times as often as before', () => {
      const now = moveShares(wods);
      for (const [id, before] of Object.entries(baseline.shares[setup])) {
        // Moves that became Rx+ since then no longer come up unless Rx+ is on.
        if (core.MOVEMENTS_DB.find((m) => m.id === id).difficulty === 'hard') continue;
        const ratio = (now[id] ?? 0) / before;
        assert.ok(ratio > 0.33 && ratio < 2.5, `${id}: ${ratio.toFixed(2)} times`);
      }
    });

    await t.test('rules 2 never raises a count above the limit for its class', () => {
      const limits = { light: 120, medium: 60, hard: 50 };
      for (const wod of wods.filter((w) => w.format === 'FOR_TIME' && !w.isDescendingCouplet)) {
        const context = { ...WorkoutGenerator.buildWodContext(wod), repRules: undefined };
        for (const it of wod.items) {
          const { movement } = it;
          const before = WorkoutGenerator.calculateDynamicReps(movement, 'FOR_TIME', context);
          const unit = movement.unit ?? 'reps';
          const limit = { sec: 90, m: before * 2, cal: 60 }[unit] ?? limits[moveClass(movement)];
          const shown = leadingNumber(it);
          assert.ok(shown <= Math.max(limit, before), `${shown} ${movement.id}, was ${before}`);
        }
      }
    });

    await t.test('medium and long rounds fill about 40% of the cap', () => {
      for (const duration of ['medium', 'long']) {
        const rounds = rollMany(core, setup, 1500, 8, { format: 'FOR_TIME', duration }).filter(
          isRounds
        );
        const filled = rounds.map((w) => workMinutes(w) / w.minutes).sort((a, b) => a - b);
        const median = filled[filled.length >> 1];
        assert.ok(median > 0.38 && median < 0.43, `${duration} median ${median}`);
        const over = filled.filter((x) => x > 0.46).length / filled.length;
        assert.ok(over < 0.05, `${duration}: ${over} over 46%`);
      }
    });
  });
}

test('six moves for six places are put in order once, not once per try', () => {
  // All push moves, so no order is good enough to stop at.
  const pool = core.MOVEMENTS_DB.filter((m) => m.pattern === 'PUSH' && m.difficulty === 'normal');
  assert.ok(pool.length >= 6);
  const count = (tries) => {
    let reads = 0;
    const moves = pool.slice(0, 6).map((mov) => {
      const { muscleFocus } = mov;
      return Object.defineProperty({ ...mov }, 'muscleFocus', {
        get() {
          reads++;
          return muscleFocus;
        }
      });
    });
    tries(moves);
    return reads;
  };
  const once = count((moves) => bestOrder(moves, { repeats: true, limitGear: true }));
  const rolled = count((moves) => WorkoutGenerator.selectBalancedMovements(moves, 6));
  assert.ok(rolled < once * 2, `${rolled} reads, one ordering takes about ${once}`);
});
