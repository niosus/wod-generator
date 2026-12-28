import './setup-globals.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const { MOVEMENTS_DB, DEFAULT_EQUIPMENT_STATES, EQUIPMENT_CATALOG } = await import(
  '../src/data/index.js'
);
const { AppState, STORAGE_KEY, LEGACY_STORAGE_KEY, sanitizePrefs } = await import(
  '../src/state/app-state.js'
);
const { WorkoutSharing } = await import('../src/core/index.js');

const hardIds = MOVEMENTS_DB.filter((m) => m.difficulty === 'hard').map((m) => m.id);
const normalIds = MOVEMENTS_DB.filter((m) => m.difficulty !== 'hard').map((m) => m.id);

function resetState() {
  localStorage.clear();
  AppState.equipmentStates = { ...DEFAULT_EQUIPMENT_STATES };
  AppState.includeHardMovements = false;
  AppState.excludedMovements = new Set();
  AppState.theme = 'system';
  AppState.mode = 'smart';
  AppState.format = 'ANY';
  AppState.duration = 'medium';
  AppState.recentWorkoutSignatures = [];
  AppState.recentNames = [];
}

function snapshot() {
  return {
    equipmentStates: { ...AppState.equipmentStates },
    includeHardMovements: AppState.includeHardMovements,
    excludedMovements: [...AppState.excludedMovements].sort(),
    theme: AppState.theme,
    mode: AppState.mode,
    format: AppState.format,
    duration: AppState.duration,
    recentWorkoutSignatures: [...AppState.recentWorkoutSignatures],
    recentNames: [...AppState.recentNames]
  };
}

function defaults() {
  resetState();
  AppState.initDefaultExclusions();
  return snapshot();
}

function loadRaw(raw, key = STORAGE_KEY) {
  resetState();
  localStorage.setItem(key, raw);
  AppState.loadFromStorage();
  return snapshot();
}

const load = (prefs, key) => loadRaw(JSON.stringify(prefs), key);

beforeEach(resetState);

test('defaults come from presets.js', () => {
  assert.deepEqual(AppState.equipmentStates, DEFAULT_EQUIPMENT_STATES);
  assert.notEqual(
    AppState.equipmentStates,
    DEFAULT_EQUIPMENT_STATES,
    'state holds a copy, not the shared object'
  );
});

test('no stored prefs leaves defaults', () => {
  const expected = defaults();
  resetState();
  AppState.loadFromStorage();
  assert.deepEqual(snapshot(), expected);
});

for (const raw of ['{not json', '', 'null', '42', '"smart"', '[]', '[1,2,3]', 'true', '{}']) {
  test(`corrupt or non-object JSON ${JSON.stringify(raw)} falls back to defaults`, () => {
    assert.deepEqual(loadRaw(raw), defaults());
  });
}

test('wrong types fall back to defaults field by field', () => {
  const state = load({
    theme: 7,
    mode: ['smart'],
    format: { f: 'AMRAP' },
    duration: true,
    includeHardMovements: 'yes',
    equipmentStates: ['available'],
    excludedMovements: 'pushups',
    recentWorkoutSignatures: { a: 1 }
  });
  assert.deepEqual(state, defaults());
});

test('unknown or out-of-range enum values fall back to defaults', () => {
  const state = load({ theme: 'neon', mode: 'random', format: 'TABATA', duration: 'forever' });
  assert.deepEqual(state, defaults());
});

test('one bad field does not reset the other preferences', () => {
  const state = load({
    theme: 'dark',
    mode: 'chaos',
    format: 'EMOM',
    duration: 'long',
    includeHardMovements: true,
    equipmentStates: { barbell: 'available', dumbbell: 'maybe' }
  });
  assert.equal(state.theme, 'dark');
  assert.equal(state.mode, 'smart', 'invalid mode falls back to default');
  assert.equal(state.format, 'EMOM');
  assert.equal(state.duration, 'long');
  assert.equal(state.includeHardMovements, true);
  assert.equal(state.equipmentStates.barbell, 'available');
  assert.equal(
    state.equipmentStates.dumbbell,
    DEFAULT_EQUIPMENT_STATES.dumbbell,
    'invalid state falls back'
  );
});

test('unknown equipment IDs and invalid equipment states are dropped', () => {
  const state = load({
    equipmentStates: {
      running_area: 'optional',
      kettlebell: 'available',
      hoverboard: 'available',
      barbell: 'AVAILABLE',
      row_erg: null
    }
  });
  const known = new Set(EQUIPMENT_CATALOG.map((e) => e.id));
  assert.deepEqual(Object.keys(state.equipmentStates).sort(), [...known].sort());
  assert.equal(state.equipmentStates.kettlebell, 'available');
  assert.equal(state.equipmentStates.barbell, DEFAULT_EQUIPMENT_STATES.barbell);
  assert.equal(state.equipmentStates.row_erg, DEFAULT_EQUIPMENT_STATES.row_erg);
});

test('legacy rings_dips key still maps to gym_rings and parallel_bars', () => {
  const state = load({ equipmentStates: { bodyweight: 'available', rings_dips: 'available' } });
  assert.equal(state.equipmentStates.gym_rings, 'available');
  assert.equal(state.equipmentStates.parallel_bars, 'available');
  assert.ok(!('rings_dips' in state.equipmentStates));
  assert.equal(
    state.equipmentStates.running_area,
    'optional',
    'had other gear, so running area is optional'
  );
});

test('prefs saved before running_area existed keep the bodyweight-only migration', () => {
  const state = load({ equipmentStates: { bodyweight: 'available', pullup_bar: 'off' } });
  assert.equal(state.equipmentStates.running_area, 'off');
});

test('equipment saved as the old Minimal preset moves to the new one, once', () => {
  const oldMinimal = { ...DEFAULT_EQUIPMENT_STATES, pullup_bar: 'available' };
  load({ equipmentStates: oldMinimal });
  assert.equal(AppState.equipmentStates.pullup_bar, 'optional');
  assert.equal(AppState.getActiveEquipmentPreset(), 'minimal');

  // Turning the bar back to Have afterwards is a choice, and it sticks.
  AppState.equipmentStates.pullup_bar = 'available';
  AppState.saveToStorage();
  AppState.loadFromStorage();
  assert.equal(AppState.equipmentStates.pullup_bar, 'available');

  // Any other saved setup keeps its pull-up bar.
  load({ equipmentStates: { ...oldMinimal, barbell: 'available' } });
  assert.equal(AppState.equipmentStates.pullup_bar, 'available');
});

test('unknown movement IDs are dropped from exclusions; hard movements stay excluded', () => {
  const kept = normalIds[0];
  const state = load({ excludedMovements: [kept, 'not-a-movement', 42, null, { id: kept }] });
  assert.ok(state.excludedMovements.includes(kept));
  assert.ok(!state.excludedMovements.includes('not-a-movement'));
  assert.ok(state.excludedMovements.every((id) => typeof id === 'string'));
  for (const id of hardIds) assert.ok(state.excludedMovements.includes(id));
});

test('recent workout signatures keep only non-empty strings, capped at 25', () => {
  const sigs = Array.from({ length: 30 }, (_, i) => `sig-${i}`);
  const state = load({ recentWorkoutSignatures: [...sigs, 5, null, '', { s: 1 }] });
  assert.deepEqual(state.recentWorkoutSignatures, sigs.slice(-25));
});

test('recent names keep only numbers of real names, the last 20, once each', () => {
  const bad = [-1, 1.5, '3', null, 99999, { n: 1 }];
  const many = Array.from({ length: 30 }, (_, i) => i);
  const state = load({ theme: 'dark', recentNames: [...many, ...bad, 29, 28] });
  assert.deepEqual(state.recentNames, [...many.slice(10, 28), 29, 28]);
  assert.equal(state.theme, 'dark');
  assert.deepEqual(load({ theme: 'dark', recentNames: 'x' }).recentNames, []);
});

test('showing a workout remembers its name with one save', () => {
  let writes = 0;
  const { setItem } = localStorage;
  localStorage.setItem = (...args) => {
    writes++;
    return setItem.apply(localStorage, args);
  };
  try {
    AppState.addRecentWorkout('a', 5);
    AppState.addRecentWorkout('b', 6);
    AppState.addRecentWorkout('c'); // a benchmark
    AppState.addRecentWorkout('a', 5);
  } finally {
    localStorage.setItem = setItem;
  }
  assert.equal(writes, 4);
  assert.deepEqual(AppState.recentNames, [6, 5]);
  assert.deepEqual(AppState.recentWorkoutSignatures, ['b', 'c', 'a']);
});

test('legacy storage key is read and copied to the current key', () => {
  const state = load({ theme: 'light', format: 'AMRAP', mode: 'nope' }, LEGACY_STORAGE_KEY);
  assert.equal(state.theme, 'light');
  assert.equal(state.format, 'AMRAP');
  assert.equal(state.mode, 'smart');
  assert.ok(localStorage.getItem(STORAGE_KEY), 'legacy prefs copied to the current key');
});

test('corrupt legacy storage entry falls back to defaults', () => {
  assert.deepEqual(loadRaw('{{{', LEGACY_STORAGE_KEY), defaults());
});

test('valid prefs round-trip through saveToStorage and loadFromStorage', () => {
  resetState();
  AppState.theme = 'dark';
  AppState.mode = 'benchmark';
  AppState.format = 'INTERVALS';
  AppState.duration = 'short';
  AppState.includeHardMovements = true;
  AppState.equipmentStates = {
    ...DEFAULT_EQUIPMENT_STATES,
    barbell: 'available',
    wall_ball: 'optional'
  };
  AppState.excludedMovements = new Set([normalIds[1], hardIds[0]]);
  AppState.recentWorkoutSignatures = ['a', 'b'];
  AppState.recentNames = [7, 0, 412];
  AppState.saveToStorage();
  const saved = snapshot();
  const stored = localStorage.getItem(STORAGE_KEY);

  resetState();
  localStorage.setItem(STORAGE_KEY, stored);
  AppState.loadFromStorage();
  assert.deepEqual(snapshot(), saved);
});

test('applyConfig ignores invalid fields and keeps current values', () => {
  resetState();
  AppState.theme = 'dark';
  AppState.format = 'EMOM';
  AppState.applyConfig({
    theme: 'purple',
    mode: 'algorithmic',
    format: 3,
    duration: 'eternal',
    includeHardMovements: 'no',
    equipmentStates: { kettlebell: 'available', laser: 'available', barbell: 'sometimes' },
    excludedMovements: new Set(['bogus', normalIds[2]])
  });
  assert.equal(AppState.theme, 'dark');
  assert.equal(AppState.mode, 'algorithmic');
  assert.equal(AppState.format, 'EMOM');
  assert.equal(AppState.duration, 'medium');
  assert.equal(AppState.includeHardMovements, false);
  assert.equal(AppState.equipmentStates.kettlebell, 'available');
  assert.equal(AppState.equipmentStates.barbell, DEFAULT_EQUIPMENT_STATES.barbell);
  assert.ok(!('laser' in AppState.equipmentStates));
  assert.ok(!AppState.excludedMovements.has('bogus'));
  assert.ok(AppState.excludedMovements.has(normalIds[2]));
});

for (const cfg of [null, undefined, 'cfg', 42, [], ['smart']]) {
  test(`applyConfig(${JSON.stringify(cfg)}) changes nothing`, () => {
    const before = defaults();
    AppState.applyConfig(cfg);
    assert.deepEqual(snapshot(), before);
  });
}

test('?cfg= encode/decode/apply round trip is unchanged', () => {
  resetState();
  AppState.theme = 'light';
  AppState.mode = 'algorithmic';
  AppState.format = 'FOR_TIME';
  AppState.duration = 'long';
  AppState.equipmentStates = {
    ...DEFAULT_EQUIPMENT_STATES,
    dumbbell: 'available',
    jump_rope: 'off'
  };
  AppState.initDefaultExclusions();
  AppState.excludedMovements.add(normalIds[3]);
  const expected = snapshot();
  const encoded = WorkoutSharing.encodeConfig(AppState);

  resetState();
  AppState.applyConfig(WorkoutSharing.decodeConfig(encoded));
  const { recentWorkoutSignatures, ...got } = snapshot();
  const { recentWorkoutSignatures: _, ...want } = expected;
  assert.deepEqual(got, want);
});

for (const payload of ['', '!!!', 'AAAA', '____________', 'not-base64-at-all', '%%%']) {
  test(`malformed ?cfg= payload ${JSON.stringify(payload)} decodes to nothing usable`, () => {
    let decoded;
    try {
      decoded = WorkoutSharing.decodeConfig(payload);
    } catch {
      decoded = null;
    }
    const before = defaults();
    AppState.applyConfig(decoded);
    const after = snapshot();
    for (const key of ['theme', 'mode', 'format', 'duration']) {
      assert.ok(typeof after[key] === 'string' && after[key].length > 0);
    }
    if (!decoded) assert.deepEqual(after, before);
  });
}

test('sanitizePrefs returns only valid fields', () => {
  assert.deepEqual(sanitizePrefs({ theme: 'dark', mode: 'x', extra: 1 }), { theme: 'dark' });
  assert.deepEqual(sanitizePrefs(null), {});
  assert.deepEqual(sanitizePrefs([]), {});
});

test('resolveUniqueAlternative returns null instead of MOVEMENTS_DB[0] when nothing fits', () => {
  resetState();
  const kb = MOVEMENTS_DB.find((m) => m.equipment === 'kettlebell');
  AppState.equipmentStates = Object.fromEntries(EQUIPMENT_CATALOG.map((e) => [e.id, 'off']));
  const forbidden = new Set(MOVEMENTS_DB.map((m) => m.id));
  assert.equal(
    AppState.resolveUniqueAlternative({ ...kb, fallbackCandidates: [] }, forbidden),
    null
  );
});
