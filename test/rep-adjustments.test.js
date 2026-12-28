// Reps set by hand (src/data/rep-adjustments.js) and the page that sets them (tools/).
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const { MOVEMENTS_DB, REP_ADJUSTMENTS, WorkoutGenerator } = await import('../src/core/index.js');
const { REP_RULES, repsOnLine, repsPerRound } = await import('../src/generator/rep-rules.js');
const { repAdjustments, withAdjustments } = await import('../tools/rep-adjustments-file.js');
// setup-globals.js empties the adjustments for the tests; this copy has the real ones.
const real = await import('../src/data/rep-adjustments.js?real');
const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);

test('the adjustments are whole numbers for movements counted in reps', () => {
  for (const [id, reps] of Object.entries(real.REP_ADJUSTMENTS)) {
    assert.equal(byId(id)?.unit ?? 'reps', 'reps', id);
    assert.ok(byId(id), `no movement ${id}`);
    assert.ok(Number.isInteger(reps) && reps >= 1 && reps <= 100, `${id}: ${reps}`);
  }
});

test('an adjusted movement leaves the line in every format, and the others stay', () => {
  const count = (id, format) =>
    WorkoutGenerator.calculateDynamicReps(byId(id), format, {
      durationCategory: 'medium',
      totalMinutes: 16,
      intensity: 'standard',
      roundMovements: [byId(id)],
      repRules: REP_RULES
    });
  assert.deepEqual([count('burpees', 'EMOM'), count('burpees', 'AMRAP')], [9, 9]);
  REP_ADJUSTMENTS.burpees = 7;
  try {
    assert.equal(repsPerRound(byId('burpees')), 7);
    assert.equal(Math.round(repsOnLine(byId('burpees'))), 9);
    assert.deepEqual([count('burpees', 'EMOM'), count('burpees', 'AMRAP')], [7, 7]);
    assert.equal(count('pullups', 'AMRAP'), 10);
  } finally {
    delete REP_ADJUSTMENTS.burpees;
  }
});

const SOURCE = '/** Why. */\nexport const REP_ADJUSTMENTS = { old: 3 };\n';

test('the file keeps its comment and lists movements in order', () => {
  const text = withAdjustments(SOURCE, { situps: 20, burpees: 8 });
  assert.equal(
    text,
    '/** Why. */\nexport const REP_ADJUSTMENTS = {\n  burpees: 8,\n  situps: 20\n};\n'
  );
  assert.equal(withAdjustments(text, {}), '/** Why. */\nexport const REP_ADJUSTMENTS = {};\n');
  for (const bad of [{ burpees: 0 }, { burpees: 2.5 }, { burpees: '9' }, { 'x: 1}; //': 5 }]) {
    assert.throws(() => withAdjustments(SOURCE, bad), JSON.stringify(bad));
  }
});

test('the dev server saves valid adjustments and leaves the file alone otherwise', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'reps-')), 'rep-adjustments.js');
  fs.writeFileSync(file, SOURCE);
  let handle;
  repAdjustments(file).configureServer({ middlewares: { use: (_path, fn) => (handle = fn) } });
  const server = http.createServer(handle);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const send = async (body, type = 'application/json') => {
    const url = `http://127.0.0.1:${server.address().port}/`;
    const reply = await fetch(url, { method: 'POST', headers: { 'content-type': type }, body });
    return reply.status;
  };
  try {
    assert.equal(await send('{"burpees":7}', 'text/plain'), 405);
    assert.equal(await send('{"burpees":700}'), 400);
    assert.equal(await send('not json'), 400);
    assert.equal(fs.readFileSync(file, 'utf8'), SOURCE);
    assert.equal(await send('{"burpees":7}'), 200);
    assert.match(fs.readFileSync(file, 'utf8'), /burpees: 7/);
  } finally {
    server.close();
    fs.rmSync(path.dirname(file), { recursive: true });
  }
});
