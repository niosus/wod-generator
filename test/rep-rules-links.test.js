// Links to workouts made with the second set of rep rules: the reader must see
// what the sender sees, and keep seeing it after the same edit.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { applyRollState, repsShown, swapCandidates } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const { WorkoutGenerator, WorkoutSharing, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = core;
const { REP_RULES } = await import('../src/generator/rep-rules.js');
const V408 = JSON.parse(
  fs.readFileSync(new URL('./fixtures/v4.0.8-encodings.json', import.meta.url), 'utf8')
);

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const TIERS = ['moderate', 'standard', 'high'];

/** A workout as the generator builds it, with the given moves and rules. */
function build({ format, ids, minutes, rounds, durationCategory = 'medium', kind, repRules = 2 }) {
  const movements = ids.map(byId);
  const intensity = 'standard';
  const isDescendingCouplet = kind === 'couplet';
  const scheme = (m) => {
    if (kind === 'couplet') return WorkoutGenerator.getDescendingCoupletScheme(m, intensity);
    if (kind === 'deathBy') return WorkoutGenerator.getAscendingEmomScheme(m, intensity, repRules);
    return null;
  };
  const wod = {
    isBenchmark: false,
    badgeType: 'ALGORITHMIC',
    format,
    minutes,
    rounds,
    durationCategory,
    intensity,
    repRules,
    ...(isDescendingCouplet ? { isDescendingCouplet } : {}),
    items: movements.map((movement) => ({ movement, customScheme: scheme(movement) })),
    ...WorkoutGenerator.buildAlgorithmicWodMetadata({
      format,
      isDescendingCouplet,
      minutes,
      rounds,
      intensity,
      movements,
      repRules
    })
  };
  wod.title = WorkoutGenerator.generateName({ ...wod, movements });
  return WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
}

const WORKOUTS = {
  AMRAP: { format: 'AMRAP', ids: ['air_squats', 'pushups', 'situps'], minutes: 15 },
  EMOM: { format: 'EMOM', ids: ['high_knees', 'pushups'], minutes: 16, rounds: 8 },
  'EMOM with calories': {
    format: 'EMOM',
    ids: ['row_erg_cal', 'pushups'],
    minutes: 16,
    rounds: 8
  },
  'Death By': {
    format: 'EMOM',
    ids: ['mountain_climbers'],
    minutes: 20,
    rounds: 0,
    kind: 'deathBy'
  },
  rounds: {
    format: 'FOR_TIME',
    ids: ['kb_swings', 'bb_thrusters', 'situps'],
    minutes: 16,
    rounds: 3
  },
  chipper: {
    format: 'FOR_TIME',
    ids: ['burpees', 'run', 'bb_deadlifts', 'situps', 'air_squats'],
    minutes: 28,
    rounds: 1,
    durationCategory: 'long'
  },
  '21-15-9': {
    format: 'FOR_TIME',
    ids: ['air_squats', 'pushups'],
    minutes: 11,
    durationCategory: 'short',
    kind: 'couplet'
  },
  Tabata: { format: 'INTERVALS', ids: ['air_squats', 'pushups'], minutes: 8 }
};

function swapFirst(wod) {
  const target = swapCandidates(core, wod)[0];
  const [first] = wod.items;
  if (first.customScheme !== null && first.customScheme !== undefined) {
    first.customScheme = WorkoutGenerator.convertCustomScheme(
      first.movement,
      target,
      first.formatKey,
      first.customScheme,
      WorkoutGenerator.buildWodContext(wod)
    );
  }
  first.movement = target;
  return WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
}

const viaBinary = async (wod) => {
  const payload = await WorkoutSharing.encodeWod(wod);
  assert.ok(!/^[zu]\./.test(payload), 'uses the binary format');
  return WorkoutSharing.decodeWod(payload);
};
const viaText = async (wod) => {
  const binary = WorkoutSharing.encodeWodBinary;
  WorkoutSharing.encodeWodBinary = () => null;
  try {
    const payload = await WorkoutSharing.encodeWod(wod);
    assert.ok(/^[zu]\./.test(payload), 'uses the text format');
    return await WorkoutSharing.decodeWod(payload);
  } finally {
    WorkoutSharing.encodeWodBinary = binary;
  }
};

for (const [linkType, send] of [
  ['link', viaBinary],
  ['text link', viaText]
]) {
  for (const [name, spec] of Object.entries(WORKOUTS)) {
    test(`${linkType}, ${name}: same reps when opened and after every edit`, async () => {
      const opened = await send(build(spec));
      assert.equal(opened.repRules, REP_RULES);
      assert.deepEqual(repsShown(opened), repsShown(build(spec)));
      assert.equal(opened.stimulus, build(spec).stimulus);
      for (const tier of TIERS) {
        const theirs = WorkoutGenerator.rescaleWodIntensity(await send(build(spec)), tier);
        const mine = WorkoutGenerator.rescaleWodIntensity(build(spec), tier);
        assert.deepEqual(repsShown(theirs), repsShown(mine), tier);
        assert.equal(theirs.prescriptionHeader, mine.prescriptionHeader, tier);
        // And when the sender changed the intensity before sharing.
        assert.deepEqual(repsShown(await send(mine)), repsShown(mine), `${tier}, then shared`);
      }
      const theirs = swapFirst(await send(build(spec)));
      const mine = swapFirst(build(spec));
      assert.deepEqual(repsShown(theirs), repsShown(mine), 'swap');
      assert.deepEqual(repsShown(await send(mine)), repsShown(mine), 'swap, then shared');
    });
  }
}

test('sharing an opened workout again gives the same link', async () => {
  for (const [name, spec] of Object.entries(WORKOUTS)) {
    const payload = await WorkoutSharing.encodeWod(build(spec));
    const again = await WorkoutSharing.encodeWod(await WorkoutSharing.decodeWod(payload));
    assert.equal(again, payload, name);
  }
});

test('a count that matches the rules is automatic again; a pinned one stays', async () => {
  const wod = build(WORKOUTS.EMOM);
  assert.deepEqual(
    (await viaBinary(wod)).items.map((it) => it.customScheme),
    [null, null]
  );
  // 40 is what rules 1 would give and 33 is nobody's rule; rules 2 gives 56.
  for (const pinned of [40, 33]) {
    wod.items[0].customScheme = pinned;
    WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
    const opened = await viaBinary(wod);
    assert.equal(opened.items[0].customScheme, pinned);
    assert.match(opened.items[0].repsDisplay, new RegExp(`^${pinned} `));
  }
});

test('workouts without repRules encode and open as before', async () => {
  for (const [name, spec] of Object.entries(WORKOUTS)) {
    if (spec.kind === 'deathBy') continue;
    const opened = await viaBinary(build({ ...spec, repRules: null }));
    assert.equal('repRules' in opened, false, name);
    const bytes = WorkoutSharing.encodeWodBinary(build({ ...spec, repRules: null }));
    assert.equal(bytes[1] >> 7, 0, `${name}: no override byte`);
  }
});

test('a text link with a bad rules field opens with rules 1', async () => {
  for (const rr of ['x', 3, null, { a: 1 }]) {
    const data = { v: 1, f: 'AMRAP', m: 12, rr, it: [{ id: 'air_squats', rd: '10' }] };
    const json = zlib.deflateRawSync(JSON.stringify(data)).toString('base64url');
    const wod = await WorkoutSharing.decodeWod(`z.${json}`);
    assert.ok(wod, JSON.stringify(rr));
    assert.equal(wod.repRules, undefined);
  }
});

test('benchmarks never carry a rules mark', () => {
  for (const bm of CLASSICAL_BENCHMARKS) {
    const wod = WorkoutGenerator.formatBenchmarkWod(bm);
    const plain = WorkoutSharing.encodeWodBinary(wod);
    assert.deepEqual(WorkoutSharing.encodeWodBinary({ ...wod, repRules: 2 }), plain, bm.id);
  }
});

test('a timer saved before the update comes back with the same workout and reps', async () => {
  const { createTimerSnapshot, resolveRestoredState } = await import(
    '../src/timer/timer-persistence.js'
  );
  const { decodeStoredWorkout } = await import('../src/ui/timer/timer-restore.js');
  const baseline = JSON.parse(
    fs.readFileSync(new URL('./fixtures/structure-baseline.json', import.meta.url), 'utf8')
  );
  const now = Date.UTC(2026, 11, 27);
  for (const [i, roll] of V408.rolls.entries()) {
    applyRollState(core, roll);
    const wod = await WorkoutSharing.decodeWod(roll.payload);
    const snap = createTimerSnapshot({
      sig: WorkoutGenerator.getWodSignature(wod),
      payload: roll.payload,
      state: {
        status: 'paused',
        format: wod.format,
        totalSec: wod.minutes * 60,
        elapsedMs: 1000,
        countdownMs: 0,
        rounds: 0
      },
      now
    });
    const restored = await decodeStoredWorkout({ snap, restored: resolveRestoredState(snap, now) });
    assert.deepEqual(repsShown(restored), baseline.oldLinks[i].opened, roll.payload);
  }
});
