// One-off generator for test/fixtures/v4.0.8-encodings.json: share links as the
// v4.0.8 build (75f0fc8, the last release before format versions 3) wrote them.
// Frozen: do NOT regenerate. test/share-registry.test.js checks that the
// current build decodes all of them the same way, and that it still writes
// exactly the same bytes for any link that needs no newly registered ID.
//
// It was run against an extracted copy of that commit:
//   git archive 75f0fc8 src test | tar -x -C /tmp/wodroll-4.0.8
//   node test/fixtures/make-v4.0.8-encodings.mjs /tmp/wodroll-4.0.8
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.argv[2] || '.');
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
await load('test/setup-globals.js');
const { withSeededRandom } = await load('test/helpers/seeded-random.js');
const { WorkoutGenerator, WorkoutSharing, AppState, DEFAULT_EQUIPMENT_STATES, MOVEMENTS_DB } =
  await load('src/core/index.js');

export const GEARS = ['default', 'bodyweight', 'full'];
function setState({ mode, format, duration, gear }) {
  AppState.equipmentStates =
    gear === 'default'
      ? { ...DEFAULT_EQUIPMENT_STATES }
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

const summary = (wod) => ({
  title: wod.title,
  format: wod.format,
  movementIds: wod.items.map((i) => i.movement.id),
  prescriptions: wod.items.map((i) => i.prescriptionText)
});

const rolls = [];
let seed = 1000;
for (const mode of ['algorithmic', 'smart', 'benchmark']) {
  for (const format of ['AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS']) {
    for (const duration of ['short', 'medium', 'long']) {
      for (const gear of GEARS) {
        const roll = { seed: seed++, mode, format, duration, gear };
        const wod = withSeededRandom(roll.seed, () => {
          setState(roll);
          return WorkoutGenerator.generate();
        });
        const payload = await WorkoutSharing.encodeWod(wod);
        const decoded = await WorkoutSharing.decodeWod(payload);
        rolls.push({ ...roll, payload, expected: summary(decoded) });
      }
    }
  }
}

const benchmarks = [];
for (const bm of globalThis.CLASSICAL_BENCHMARKS) {
  const payload = await WorkoutSharing.encodeWod(WorkoutGenerator.formatBenchmarkWod(bm));
  benchmarks.push({
    id: bm.id,
    payload,
    expected: summary(await WorkoutSharing.decodeWod(payload))
  });
}

// Setup links. `exclude`/`include` adjust the default exclusions (hard movements).
const cfgCases = [
  { name: 'defaults', includeHard: false, exclude: [], include: [] },
  { name: 'hard movements on', includeHard: true, exclude: [], include: [] },
  {
    name: 'custom exclusions below index 96, hard on',
    includeHard: true,
    exclude: [MOVEMENTS_DB[0].id, MOVEMENTS_DB[40].id, MOVEMENTS_DB[95].id],
    include: []
  },
  {
    name: 'custom exclusion of the last movement (index >= 96)',
    includeHard: false,
    exclude: [MOVEMENTS_DB[MOVEMENTS_DB.length - 1].id],
    include: []
  }
];
const configs = [];
for (const c of cfgCases) {
  setState({ mode: 'smart', format: 'ANY', duration: 'medium', gear: 'default' });
  AppState.theme = 'dark';
  AppState.includeHardMovements = c.includeHard;
  AppState.initDefaultExclusions();
  for (const id of c.exclude) AppState.excludedMovements.add(id);
  const state = {
    theme: AppState.theme,
    mode: AppState.mode,
    format: AppState.format,
    duration: AppState.duration,
    includeHardMovements: AppState.includeHardMovements,
    equipmentStates: { ...AppState.equipmentStates },
    excludedMovements: [...AppState.excludedMovements].sort()
  };
  const payload = WorkoutSharing.encodeConfig(AppState);
  const decoded = WorkoutSharing.decodeConfig(payload);
  configs.push({
    name: c.name,
    state,
    payload,
    decodedExcludedMovements: [...decoded.excludedMovements].sort()
  });
}

const out = { generatedWith: 'v4.0.8 (75f0fc8)', rolls, benchmarks, configs };
fs.writeFileSync(
  new URL('./v4.0.8-encodings.json', import.meta.url),
  JSON.stringify(out, null, 2) + '\n'
);
console.log(
  `wrote ${rolls.length} rolls, ${benchmarks.length} benchmarks, ${configs.length} configs`
);
