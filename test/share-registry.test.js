// Guards the v2 share-link ID registries in src/sharing/workout-sharing.js.
// Every shared ?wod= link names movements and benchmarks by their index in
// these arrays, so they must cover the whole catalog and only ever grow at
// the end. See the comment above V2_CANONICAL_MOVEMENT_IDS.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';

import { applyRollState } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const { WorkoutSharing, WorkoutGenerator, AppState, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = core;
const {
  V2_CANONICAL_MOVEMENT_IDS,
  V2_CANONICAL_BENCHMARK_IDS,
  V2_EXTENDED_CODE,
  V2_MAX_REGISTRY_SIZE
} = await import('../src/sharing/workout-sharing.js');
const BENCHMARKS = CLASSICAL_BENCHMARKS;

const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8'));
const SNAPSHOT = readJson('./fixtures/share-registry.json');
const LEGACY = readJson('./fixtures/legacy-catalog-links.json');
const E2E_LINKS = readJson('../e2e/fixtures/share-links.json');
const V408 = readJson('./fixtures/v4.0.8-encodings.json');

const sha256 = (list) => crypto.createHash('sha256').update(JSON.stringify(list)).digest('hex');

const REGISTRIES = [
  {
    name: 'V2_CANONICAL_MOVEMENT_IDS',
    registry: V2_CANONICAL_MOVEMENT_IDS,
    snapshot: SNAPSHOT.movements,
    catalog: MOVEMENTS_DB,
    catalogName: 'MOVEMENTS_DB',
    // The registry as shipped up to v4.0.7: 85 entries.
    original: {
      length: 85,
      sha256: 'cc38cf4b4f0ac0ad17774f4a955a802c51bafe98424c7077e9ed643897577813'
    }
  },
  {
    name: 'V2_CANONICAL_BENCHMARK_IDS',
    registry: V2_CANONICAL_BENCHMARK_IDS,
    snapshot: SNAPSHOT.benchmarks,
    catalog: BENCHMARKS,
    catalogName: 'CLASSICAL_BENCHMARKS',
    original: {
      length: 46,
      sha256: '6b0520e7cf6b3437838537abe3365666aefe8abf6fa84682d699f7e2c767d1d9'
    }
  }
];

function decodedSummary(wod) {
  return {
    title: wod.title,
    format: wod.format,
    movementIds: wod.items.map((i) => i.movement.id),
    prescriptions: wod.items.map((i) => i.prescriptionText)
  };
}

// Moves renamed since the fixtures were written: their links must show the new name.
const RENAMED = {
  'Kettlebell Cleans (From Floor / Swing)': 'Kettlebell Power Cleans (From Floor / Swing)'
};
const withNewNames = (summary) => ({
  ...summary,
  prescriptions: summary.prescriptions.map((name) => RENAMED[name] ?? name)
});

const wodVersion = (payload) => WorkoutSharing.fromBase64Url(payload)[0] & 7;

// Walks the catalog references of a binary v2/v3 payload and returns their codes.
function catalogCodes(payload) {
  const bytes = WorkoutSharing.fromBase64Url(payload);
  assert.ok([2, 3].includes(bytes[0] & 7), 'not a binary v2/v3 payload');
  const codes = [];
  const read = (offset, list, catalog) => {
    codes.push(bytes[offset.pos] & 0x7f);
    return WorkoutSharing.readCatalogRef(bytes, offset, list, catalog);
  };
  const offset = { pos: 1 };
  if (bytes[0] & 8) {
    const bm = read(offset, V2_CANONICAL_BENCHMARK_IDS, BENCHMARKS);
    if (bm.flag) {
      const n = bytes[offset.pos++];
      for (let i = 0; i < n; i++) {
        const ref = read(offset, V2_CANONICAL_MOVEMENT_IDS, MOVEMENTS_DB);
        if (ref.flag) WorkoutSharing.readCompactScheme(bytes, offset);
      }
    }
  } else {
    offset.pos = 4;
    const n = (bytes[1] >> 3) & 7;
    for (let i = 0; i < n; i++) read(offset, V2_CANONICAL_MOVEMENT_IDS, MOVEMENTS_DB);
  }
  return codes;
}

for (const r of REGISTRIES) {
  test(`${r.name} lists every ${r.catalogName} id`, () => {
    const listed = new Set(r.registry);
    const missing = r.catalog.map((e) => e.id).filter((id) => !listed.has(id));
    assert.deepEqual(
      missing,
      [],
      `${r.catalogName} has ids missing from ${r.name} in src/sharing/workout-sharing.js: ` +
        `${missing.join(', ')}. Append them to the END of ${r.name} and of "${r.name === 'V2_CANONICAL_MOVEMENT_IDS' ? 'movements' : 'benchmarks'}" ` +
        'in test/fixtures/share-registry.json. Never insert, reorder or remove entries: ' +
        'shared links depend on their indices.'
    );
  });

  test(`${r.name} has no duplicates and fits the code space`, () => {
    assert.equal(new Set(r.registry).size, r.registry.length, `${r.name} has a duplicate id`);
    assert.ok(
      r.registry.length <= V2_MAX_REGISTRY_SIZE,
      `${r.name} has ${r.registry.length} entries; codes only reach ${V2_MAX_REGISTRY_SIZE}. ` +
        'Add a new escape code to writeCatalogRef/readCatalogRef before growing it further.'
    );
  });

  test(`${r.name} is an append-only extension of its committed snapshot`, () => {
    // The snapshot itself must still start with the registry as shipped in v4.0.7.
    assert.equal(
      sha256(r.snapshot.slice(0, r.original.length)),
      r.original.sha256,
      'test/fixtures/share-registry.json no longer starts with the original registry. ' +
        'Restore it from git: the snapshot may only be appended to.'
    );
    for (let i = 0; i < r.snapshot.length; i++) {
      assert.equal(
        r.registry[i],
        r.snapshot[i],
        `${r.name}[${i}] is "${r.registry[i]}" but was "${r.snapshot[i]}". Entries must never be ` +
          'reordered, renamed or removed, or links already shared would open the wrong workout. ' +
          'Restore the original order and append new ids at the end.'
      );
    }
    assert.equal(
      r.registry.length,
      r.snapshot.length,
      `${r.name} has new ids at the end (${r.registry.slice(r.snapshot.length).join(', ')}). ` +
        'Append them to test/fixtures/share-registry.json too, so they are frozen.'
    );
  });

  test(`every ${r.catalogName} id round-trips through its compact registry code`, () => {
    const map = new Map(r.registry.map((id, i) => [id, i]));
    for (const entry of r.catalog) {
      for (const flag of [false, true]) {
        const out = [];
        assert.ok(WorkoutSharing.writeCatalogRef(out, entry.id, flag, map, r.catalog));
        const index = map.get(entry.id);
        const expected =
          index < V2_EXTENDED_CODE
            ? [index | (flag ? 0x80 : 0)]
            : [V2_EXTENDED_CODE | (flag ? 0x80 : 0), index - V2_EXTENDED_CODE];
        assert.deepEqual([...out], expected, `${entry.id} did not encode by index`);
        const ref = WorkoutSharing.readCatalogRef(
          new Uint8Array(out),
          { pos: 0 },
          r.registry,
          r.catalog
        );
        assert.equal(ref.item?.id, entry.id);
        assert.equal(ref.flag, flag);
      }
    }
  });
}

test('ids that old links may name by hash still hash uniquely', () => {
  // Links from before v4.0.9 name these ids by a 16-bit hash, and the decoder
  // takes the first catalog entry with that hash. A new id with the same hash
  // would hijack those links.
  const legacy = [
    [LEGACY.newMovementIds, MOVEMENTS_DB],
    [LEGACY.newBenchmarkIds, BENCHMARKS]
  ];
  for (const [ids, catalog] of legacy) {
    for (const id of ids) {
      const h = WorkoutSharing.hashId16(id);
      const clashes = catalog.filter((e) => e.id !== id && WorkoutSharing.hashId16(e.id) === h);
      assert.deepEqual(
        clashes.map((e) => e.id),
        [],
        `hashId16 of "${id}" clashes; old share links naming "${id}" by hash would break. Pick another id.`
      );
    }
  }
});

test('legacy hash- and literal-form links still decode to the same workout', async () => {
  assert.equal(LEGACY.links.length, 34);
  for (const link of LEGACY.links) {
    const codes = catalogCodes(link.payload);
    assert.ok(codes.includes(link.form === 'hash' ? 126 : 127), `${link.name}: wrong fixture form`);
    const wod = await WorkoutSharing.decodeWod(link.payload);
    assert.ok(wod, `${link.name} no longer decodes`);
    assert.deepEqual(decodedSummary(wod), withNewNames(link.expected), link.name);
  }
});

test('legacy links cover every id that was missing from the registries', () => {
  const movements = new Set();
  const benchmarks = new Set();
  for (const link of LEGACY.links) {
    for (const id of link.expected.movementIds) movements.add(id);
    const bm = BENCHMARKS.find((b) => b.title === link.expected.title);
    if (bm) benchmarks.add(bm.id);
  }
  for (const id of LEGACY.newMovementIds) assert.ok(movements.has(id), id);
  for (const id of LEGACY.newBenchmarkIds) assert.ok(benchmarks.has(id), id);
});

test('re-sharing a legacy link uses index codes, is shorter and opens the same workout', async () => {
  for (const link of LEGACY.links) {
    const wod = await WorkoutSharing.decodeWod(link.payload);
    const fresh = await WorkoutSharing.encodeWod(wod);
    const codes = catalogCodes(fresh);
    assert.ok(
      codes.every((c) => c <= V2_EXTENDED_CODE),
      `${link.name}: re-encoded link still uses a hash or literal ref`
    );
    assert.ok(fresh.length < link.payload.length, `${link.name}: ${fresh} is not shorter`);
    assert.deepEqual(
      decodedSummary(await WorkoutSharing.decodeWod(fresh)),
      withNewNames(link.expected)
    );
  }
});

test('e2e share-link fixtures decode identically under Node', async () => {
  for (const link of E2E_LINKS) {
    if (link.format === 'cfg') continue;
    const payload =
      new URLSearchParams(link.path.replace(/^[?#]/, '')).get('wod') ?? link.path.slice(1);
    const wod = await WorkoutSharing.decodeWod(payload);
    assert.ok(wod, `${link.name} no longer decodes`);
    const { format: _format, ...summary } = decodedSummary(wod);
    assert.deepEqual(summary, link.expected, link.name);
  }
});

// ---- Format versions: links that need no new ID stay byte-identical --------

const ORIGINAL_MOVEMENTS = new Set(SNAPSHOT.movements.slice(0, 85));
const ORIGINAL_BENCHMARKS = new Set(SNAPSHOT.benchmarks.slice(0, 46));
const movementIndex = new Map(V2_CANONICAL_MOVEMENT_IDS.map((id, i) => [id, i]));

test('every v4.0.8 ?wod= link still decodes to the same workout', async () => {
  assert.equal(V408.rolls.length + V408.benchmarks.length, 159);
  for (const link of [...V408.rolls, ...V408.benchmarks]) {
    const wod = await WorkoutSharing.decodeWod(link.payload);
    assert.ok(wod, `${link.payload} no longer decodes`);
    assert.deepEqual(decodedSummary(wod), withNewNames(link.expected), link.payload);
  }
});

test('re-sharing a v4.0.8 roll is byte-identical unless it uses a new ID; v3 only for extended refs', async () => {
  let identical = 0;
  for (const roll of V408.rolls) {
    applyRollState(core, roll);
    const wod = await WorkoutSharing.decodeWod(roll.payload);
    const payload = await WorkoutSharing.encodeWod(wod);
    const ids = wod.items.map((i) => i.movement.id);
    const bm = wod.isBenchmark ? BENCHMARKS.find((b) => b.title === wod.title) : null;
    const allOriginal =
      ids.every((id) => ORIGINAL_MOVEMENTS.has(id)) && (!bm || ORIGINAL_BENCHMARKS.has(bm.id));
    if (allOriginal) {
      assert.equal(
        payload,
        roll.payload,
        `seed ${roll.seed}: link changed though it uses no new ID`
      );
      identical++;
    } else {
      // Unmodified benchmarks carry no movement refs.
      const refIds = bm && payload.length <= 4 ? [] : ids;
      const extended = refIds.some((id) => movementIndex.get(id) >= V2_EXTENDED_CODE);
      assert.equal(wodVersion(payload), extended ? 3 : 2, `seed ${roll.seed}: wrong version`);
      assert.ok(
        catalogCodes(payload).every((c) => c <= V2_EXTENDED_CODE),
        `seed ${roll.seed}`
      );
      assert.ok(payload.length <= roll.payload.length, `seed ${roll.seed}: link got longer`);
    }
    assert.deepEqual(
      decodedSummary(await WorkoutSharing.decodeWod(payload)),
      withNewNames(roll.expected)
    );
  }
  assert.ok(identical >= 30, `only ${identical} rolls used original IDs only`);
});

test('benchmark links: original 46 byte-identical to v4.0.8, new ones shorter and version 2', async () => {
  for (const link of V408.benchmarks) {
    const bm = BENCHMARKS.find((b) => b.id === link.id);
    const payload = await WorkoutSharing.encodeWod(WorkoutGenerator.formatBenchmarkWod(bm));
    if (ORIGINAL_BENCHMARKS.has(link.id)) assert.equal(payload, link.payload, link.id);
    else assert.ok(payload.length < link.payload.length, link.id);
    assert.equal(wodVersion(payload), 2, link.id);
  }
});

test('a workout using a movement at registry index >= 125 encodes as version 3 and round-trips', async () => {
  const last = V2_CANONICAL_MOVEMENT_IDS.at(-1);
  const wod = {
    format: 'AMRAP',
    intensity: 'standard',
    durationCategory: 'medium',
    minutes: 20,
    rounds: 0,
    items: ['pushups', last].map((id) => ({
      movement: MOVEMENTS_DB.find((m) => m.id === id),
      customScheme: null,
      isOptionalGear: false
    }))
  };
  const payload = await WorkoutSharing.encodeWod(wod);
  assert.equal(wodVersion(payload), 3);
  assert.equal(WorkoutSharing.isLegacyWodPayload(payload), false);
  const decoded = await WorkoutSharing.decodeWod(payload);
  assert.deepEqual(
    decoded.items.map((i) => i.movement.id),
    ['pushups', last]
  );
  // Swap the last movement for one at index < 125: back to version 2.
  wod.items[1].movement = MOVEMENTS_DB.find((m) => m.id === V2_CANONICAL_MOVEMENT_IDS[124]);
  assert.equal(wodVersion(await WorkoutSharing.encodeWod(wod)), 2);
});

// ---- Setup links (?cfg=): exclusions past MOVEMENTS_DB index 96 ------------

function configState({ includeHard, exclude }) {
  applyRollState(core, { mode: 'smart', format: 'ANY', duration: 'medium', gear: 'default' });
  AppState.theme = 'dark';
  AppState.includeHardMovements = includeHard;
  AppState.initDefaultExclusions();
  for (const id of exclude) AppState.excludedMovements.add(id);
  return AppState;
}

/** Drops the moves added after v4.0.8, which its links can't mention. */
const IDS_IN_V408 = new Set(V2_CANONICAL_MOVEMENT_IDS.slice(0, 160));
const knownInV408 = (ids) => [...ids].filter((id) => IDS_IN_V408.has(id)).sort();
/** Rx+ since the links were made: left out with the other hard moves, unless a link lists its own. */
const HARD_SINCE_V408 = ['bb_power_snatch'];
const withNewHardMoves = (ids, includesHard) =>
  includesHard ? ids : [...ids, ...HARD_SINCE_V408].sort();

test('v4.0.8 setup links decode identically and re-encode byte-identically unless v2 would drop exclusions', () => {
  assert.equal(V408.configs.length, 4);
  for (const c of V408.configs) {
    const decoded = WorkoutSharing.decodeConfig(c.payload);
    const includesHard = c.state.includeHardMovements;
    const listsItsOwn = c.name.startsWith('custom');
    assert.deepEqual(
      knownInV408(decoded.excludedMovements),
      withNewHardMoves(c.decodedExcludedMovements, includesHard || listsItsOwn),
      c.name
    );
    // Later moves are only left out when they are hard and hard moves are off.
    for (const id of decoded.excludedMovements) {
      if (IDS_IN_V408.has(id)) continue;
      assert.equal(c.state.includeHardMovements, false, `${c.name}: ${id}`);
      assert.equal(MOVEMENTS_DB.find((m) => m.id === id).difficulty, 'hard', id);
    }
    const state = configState({
      includeHard: c.state.includeHardMovements,
      exclude: c.state.excludedMovements
    });
    assert.deepEqual(
      knownInV408(state.excludedMovements),
      withNewHardMoves(c.state.excludedMovements, includesHard),
      c.name
    );
    const payload = WorkoutSharing.encodeConfig(state);
    const lossy = c.decodedExcludedMovements.length !== c.state.excludedMovements.length;
    if (lossy) {
      assert.equal(WorkoutSharing.fromBase64Url(payload)[0] & 7, 3, c.name);
      assert.deepEqual(
        [...WorkoutSharing.decodeConfig(payload).excludedMovements].sort(),
        [...state.excludedMovements].sort(),
        c.name
      );
    } else {
      assert.equal(payload, c.payload, `${c.name}: setup link changed`);
    }
  }
  assert.ok(
    V408.configs.some((c) => c.decodedExcludedMovements.length !== c.state.excludedMovements.length)
  );
});

test('setup link round-trips an exclusion of the last movement in the registry and in MOVEMENTS_DB', () => {
  let v3 = 0;
  const lastHard = MOVEMENTS_DB.findLast((m) => m.difficulty === 'hard').id;
  for (const id of [V2_CANONICAL_MOVEMENT_IDS.at(-1), MOVEMENTS_DB.at(-1).id, lastHard]) {
    for (const includeHard of [false, true]) {
      const state = configState({ includeHard, exclude: [id] });
      const payload = WorkoutSharing.encodeConfig(state);
      // Excluding a hard movement with hard movements off is the default, not custom.
      const expectedVersion = state.hasCustomMovementExclusions() ? 3 : 2;
      assert.equal(WorkoutSharing.fromBase64Url(payload)[0] & 7, expectedVersion, id);
      const decoded = WorkoutSharing.decodeConfig(payload);
      assert.deepEqual(
        [...decoded.excludedMovements].sort(),
        [...state.excludedMovements].sort(),
        `${id} (hard ${includeHard ? 'on' : 'off'})`
      );
      assert.equal(decoded.includeHardMovements, includeHard);
      assert.equal(decoded.theme, 'dark');
      if (expectedVersion === 3) v3++;
    }
  }
  assert.equal(v3, 5); // all but the hard one with hard movements off
});

test('setup link without custom exclusions past index 96 stays version 2', () => {
  for (const includeHard of [false, true]) {
    const payload = WorkoutSharing.encodeConfig(configState({ includeHard, exclude: [] }));
    assert.equal(WorkoutSharing.fromBase64Url(payload)[0] & 7, 2);
  }
  const lowOnly = configState({ includeHard: true, exclude: [MOVEMENTS_DB[95].id] });
  assert.equal(WorkoutSharing.fromBase64Url(WorkoutSharing.encodeConfig(lowOnly))[0] & 7, 2);
});

test('version 3 setup links with a malformed length are rejected', () => {
  const ok = WorkoutSharing.fromBase64Url(
    WorkoutSharing.encodeConfig(
      configState({ includeHard: false, exclude: [MOVEMENTS_DB.at(-1).id] })
    )
  );
  assert.equal(WorkoutSharing.decodeConfig(WorkoutSharing.toBase64Url(ok.slice(0, 6))), null);
  const long = new Uint8Array(6 + 49);
  long.set(ok.slice(0, 6));
  assert.equal(WorkoutSharing.decodeConfig(WorkoutSharing.toBase64Url(long)), null);
});
