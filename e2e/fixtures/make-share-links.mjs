// One-off generator for e2e/fixtures/share-links.json.
//
// The JSON file stands in for share links already "out in the wild": once
// committed it must NOT be regenerated, because the point of the e2e test is
// that links created by older builds keep opening the same workout. Only run
// this again to ADD new link formats (and keep the existing entries).
//
//   node e2e/fixtures/make-share-links.mjs > e2e/fixtures/share-links.json
import '../../test/setup-globals.js';
import { withSeededRandom } from '../../test/helpers/seeded-random.js';

const { WorkoutGenerator, WorkoutSharing, AppState, DEFAULT_EQUIPMENT_STATES } = await import(
  '../../src/core/index.js'
);

function roll(seed, { mode, format, duration, gear = 'default' }) {
  return withSeededRandom(seed, () => {
    AppState.equipmentStates =
      gear === 'full'
        ? Object.fromEntries(Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [k, 'available']))
        : { ...DEFAULT_EQUIPMENT_STATES };
    AppState.includeHardMovements = false;
    AppState.initDefaultExclusions();
    Object.assign(AppState, {
      mode,
      format,
      duration,
      currentWod: null,
      recentWorkoutSignatures: []
    });
    return WorkoutGenerator.generate();
  });
}

async function legacyPayload(wod, { compressed }) {
  const origBinary = WorkoutSharing.encodeWodBinary;
  const origCS = globalThis.CompressionStream;
  WorkoutSharing.encodeWodBinary = () => null;
  if (!compressed) globalThis.CompressionStream = undefined;
  try {
    return await WorkoutSharing.encodeWod(wod);
  } finally {
    WorkoutSharing.encodeWodBinary = origBinary;
    globalThis.CompressionStream = origCS;
  }
}

async function expectedFor(payload) {
  const wod = await WorkoutSharing.decodeWod(payload);
  if (!wod) throw new Error('payload does not decode: ' + payload);
  return {
    title: wod.title,
    movementIds: wod.items.map((i) => i.movement.id),
    prescriptions: wod.items.map((i) => i.prescriptionText)
  };
}

const links = [];
async function addWod(name, format, path, payload) {
  links.push({ name, format, path, expected: await expectedFor(payload) });
}

const amrap = roll(11, { mode: 'algorithmic', format: 'AMRAP', duration: 'medium' });
const binA = await WorkoutSharing.encodeWod(amrap);
await addWod('binary v2, algorithmic AMRAP (?wod=)', 'binary-v2', `?wod=${binA}`, binA);

const bench = roll(12, { mode: 'benchmark', format: 'FOR_TIME', duration: 'long', gear: 'full' });
const binB = await WorkoutSharing.encodeWod(bench);
await addWod('binary v2, benchmark (?wod=)', 'binary-v2', `?wod=${binB}`, binB);

const emom = roll(13, { mode: 'algorithmic', format: 'EMOM', duration: 'short' });
const binC = await WorkoutSharing.encodeWod(emom);
await addWod('binary v2, EMOM in hash (#wod=)', 'binary-v2', `#wod=${binC}`, binC);

const intervals = roll(14, { mode: 'algorithmic', format: 'INTERVALS', duration: 'medium' });
const u = await legacyPayload(intervals, { compressed: false });
if (!u.startsWith('u.')) throw new Error('expected u. payload');
await addWod('legacy u. JSON (?wod=u.)', 'u.', `?wod=${u}`, u);

const forTime = roll(15, {
  mode: 'algorithmic',
  format: 'FOR_TIME',
  duration: 'long',
  gear: 'full'
});
const z = await legacyPayload(forTime, { compressed: true });
if (!z.startsWith('z.')) throw new Error('expected z. payload');
await addWod('legacy z. deflate (#z.)', 'z.', `#${z}`, z);

// Setup link: dark theme, Classics mode, For Time, long, full gym.
const cfgState = {
  theme: 'dark',
  mode: 'benchmark',
  format: 'FOR_TIME',
  duration: 'long',
  includeHardMovements: false,
  equipmentStates: Object.fromEntries(
    Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [k, 'available'])
  )
};
const cfg = WorkoutSharing.encodeConfig(cfgState);
links.push({
  name: 'setup link (?cfg=)',
  format: 'cfg',
  path: `?cfg=${cfg}`,
  expected: {
    prefs: {
      theme: 'dark',
      mode: 'benchmark',
      format: 'FOR_TIME',
      duration: 'long',
      equipmentStates: cfgState.equipmentStates
    }
  }
});

console.log(JSON.stringify(links, null, 2));
