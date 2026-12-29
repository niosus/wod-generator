// Reading a link from its address, as the iPhone app does with a link that was tapped.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { AppState, CLASSICAL_BENCHMARKS, MOVEMENTS_DB, WorkoutGenerator, WorkoutSharing } =
  await import('../src/core/index.js');

const links = JSON.parse(
  readFileSync(new URL('../e2e/fixtures/share-links.json', import.meta.url), 'utf8')
);
const read = (path) => WorkoutSharing.readSharedLink(`https://wodroll.app/${path}`);
const linkTo = async (wod) => `?wod=${await WorkoutSharing.encodeWod(wod)}`;
const payload = (bytes) => WorkoutSharing.toBase64Url(new Uint8Array(bytes));

test('every kind of workout link ever shared is read from an address', async () => {
  const workouts = links.filter((l) => l.expected.movementIds);
  assert.ok(workouts.length > 5);
  for (const { name, path, expected } of workouts) {
    const link = await read(path);
    assert.equal(link.kind, 'workout', name);
    assert.deepEqual(
      link.wod.items.map((i) => i.movement.id),
      expected.movementIds,
      name
    );
  }
});

test('a setup link gives its settings', async () => {
  const encoded = WorkoutSharing.encodeConfig({ ...AppState, duration: 'long' });
  for (const path of [`?cfg=${encoded}`, `#cfg=${encoded}`]) {
    const link = await read(path);
    assert.equal(link.kind, 'setup');
    assert.equal(link.config.duration, 'long');
  }
});

/** Read a link to `wod` in a version that lacks its first movement. */
async function readWithoutFirstMovement(wod) {
  const path = await linkTo(wod);
  const at = MOVEMENTS_DB.findIndex((m) => m.id === wod.items[0].movement.id);
  const [movement] = MOVEMENTS_DB.splice(at, 1);
  try {
    return await read(path);
  } finally {
    MOVEMENTS_DB.splice(at, 0, movement);
  }
}

test('a movement this version does not have is reported, not replaced', async () => {
  AppState.mode = 'algorithmic';
  const link = await readWithoutFirstMovement(WorkoutGenerator.generate());
  assert.deepEqual(link, { kind: 'unknown' });
});

test('a movement this version does not have in a changed benchmark is reported', async () => {
  const wod = WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS[0]);
  const other = MOVEMENTS_DB.find((m) => wod.items.every((item) => item.movement !== m));
  const [first, ...rest] = wod.items;
  const items = [{ ...first, movement: other, benchmarkCustomLabel: undefined }, ...rest];
  assert.deepEqual(await readWithoutFirstMovement({ ...wod, items }), { kind: 'unknown' });
});

test('a benchmark or a format this version does not have is reported', async () => {
  const isBenchmark = 1 << 3;
  // Code 127: an ID written out, here "x".
  assert.deepEqual(await read(`?wod=${payload([2 | isBenchmark, 127, 1, 120])}`), {
    kind: 'unknown'
  });
  assert.deepEqual(await read(`?wod=${payload([4, 1, 2, 3, 4])}`), { kind: 'unknown' });
  assert.deepEqual(await read(`?cfg=${payload([4, 1, 2, 3, 4, 5])}`), { kind: 'unknown' });
});

test('a broken link is invalid, and one without a workout has none', async () => {
  for (const path of ['?wod=%25%25%25', '?wod=z.AAAA', '?cfg=%25', '?cfg=AQ']) {
    assert.deepEqual(await read(path), { kind: 'invalid' }, path);
  }
  for (const path of ['', '?wod=', '#about', '?utm_source=mail']) {
    assert.deepEqual(await read(path), { kind: 'none' }, path);
  }
  assert.deepEqual(await WorkoutSharing.readSharedLink('not an address'), { kind: 'none' });
});
