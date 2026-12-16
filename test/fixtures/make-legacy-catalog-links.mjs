// One-off generator for test/fixtures/legacy-catalog-links.json.
//
// Binary v2 share links (?wod=, byte0 & 7 === 2) name movements and benchmarks
// by index into the append-only registries in src/sharing/workout-sharing.js.
// Before v4.0.9 many catalog IDs were missing from those registries, so the
// encoder wrote them as a 16-bit FNV hash (code 126) or, on a hash clash, as the
// literal ID (code 127). Links like that are out in the wild and must keep
// decoding to the same workout forever.
//
// This script was run ONCE against v4.0.7 (commit c1587d2), before those IDs
// were added to the registries, and its output is frozen: do NOT regenerate it.
// Running it on a newer build would produce index-form links instead, which
// would defeat the point. `newIds` below is the list of IDs that were missing.
//
//   node test/fixtures/make-legacy-catalog-links.mjs
import fs from 'node:fs';
import '../setup-globals.js';

const { WorkoutSharing, WorkoutGenerator, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = await import(
  '../../src/core/index.js'
);
const BENCHMARKS = CLASSICAL_BENCHMARKS;

const src = fs.readFileSync(
  new URL('../../src/sharing/workout-sharing.js', import.meta.url),
  'utf8'
);
const registry = (name) =>
  [
    ...src
      .split(`const ${name} = Object.freeze([`)[1]
      .split(']);')[0]
      .matchAll(/'([^']+)'/g)
  ].map((m) => m[1]);
const knownMovements = new Set(registry('V2_CANONICAL_MOVEMENT_IDS'));
const knownBenchmarks = new Set(registry('V2_CANONICAL_BENCHMARK_IDS'));
const newMovements = MOVEMENTS_DB.filter((m) => !knownMovements.has(m.id)).sort((a, b) =>
  a.id < b.id ? -1 : 1
);
const newBenchmarks = BENCHMARKS.filter((b) => !knownBenchmarks.has(b.id));
if (newMovements.length === 0) throw new Error('registry already complete: wrong build');

// `literal` forces the code-127 path the old encoder took on a hash clash.
async function encode(wod, { literal }) {
  const orig = WorkoutSharing.hashId16;
  if (literal) WorkoutSharing.hashId16 = () => 0;
  try {
    return await WorkoutSharing.encodeWod(wod);
  } finally {
    WorkoutSharing.hashId16 = orig;
  }
}

async function expectedFor(payload) {
  const wod = await WorkoutSharing.decodeWod(payload);
  if (!wod) throw new Error('payload does not decode: ' + payload);
  return {
    title: wod.title,
    format: wod.format,
    movementIds: wod.items.map((i) => i.movement.id),
    prescriptions: wod.items.map((i) => i.prescriptionText)
  };
}

const links = [];
async function add(name, wod, form) {
  const payload = await encode(wod, { literal: form === 'literal' });
  const raw = WorkoutSharing.fromBase64Url(payload);
  if ((raw[0] & 7) !== 2) throw new Error('not a binary v2 payload: ' + name);
  const tag = form === 'literal' ? 127 : 126;
  if (!raw.some((b) => (b & 0x7f) === tag)) throw new Error(`no ${form} ref in ${name}`);
  links.push({ name: `${name} (${form})`, form, payload, expected: await expectedFor(payload) });
}

const formats = ['AMRAP', 'FOR_TIME', 'EMOM', 'INTERVALS'];
for (let i = 0; i * 7 < newMovements.length; i++) {
  const chunk = newMovements.slice(i * 7, i * 7 + 7);
  const format = formats[i % formats.length];
  const wod = {
    format,
    intensity: 'standard',
    durationCategory: 'medium',
    minutes: 20,
    rounds: 0,
    items: chunk.map((movement) => ({ movement, customScheme: null, isOptionalGear: false }))
  };
  for (const form of ['hash', 'literal']) {
    await add(`${format}: ${chunk.map((m) => m.id).join(', ')}`, wod, form);
  }
}

for (const bm of newBenchmarks) {
  const wod = WorkoutGenerator.formatBenchmarkWod(bm);
  for (const form of ['hash', 'literal']) await add(`benchmark ${bm.id}`, wod, form);
}

// Modified benchmark: a new benchmark whose first station is swapped for a new movement.
const mod = WorkoutGenerator.formatBenchmarkWod(newBenchmarks[0]);
mod.items[0] = { ...mod.items[0], movement: newMovements[0], customScheme: '21-15-9' };
for (const form of ['hash', 'literal']) {
  await add(`modified benchmark ${newBenchmarks[0].id} + ${newMovements[0].id}`, mod, form);
}

const out = {
  generatedWith: 'v4.0.7 (c1587d2)',
  newMovementIds: newMovements.map((m) => m.id),
  newBenchmarkIds: newBenchmarks.map((b) => b.id),
  links
};
fs.writeFileSync(
  new URL('./legacy-catalog-links.json', import.meta.url),
  JSON.stringify(out, null, 2) + '\n'
);
console.log(`wrote ${links.length} links`);
