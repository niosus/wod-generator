// Where the intensity chart puts every movement, and how one is picked in it.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
globalThis.document = new Window({ url: 'http://localhost/' }).document;

const { MOVEMENTS_DB } = await import('../src/core/index.js');
const { dotForKey, layoutIntensityChart, nearestDot } = await import(
  '../src/ui/settings/intensity-chart.js'
);
const WIDTHS = [280, 325, 846];
const dotsOf = (layout) => layout.lanes.flatMap((lane) => lane.dots);

test('every movement counted in reps has one dot, inside the chart and clear of the others', () => {
  const inReps = MOVEMENTS_DB.filter((m) => (m.unit ?? 'reps') === 'reps');
  for (const width of WIDTHS) {
    const layout = layoutIntensityChart(MOVEMENTS_DB, width);
    const dots = dotsOf(layout);
    assert.deepEqual(dots.map((d) => d.mov.id).sort(), inReps.map((m) => m.id).sort());
    for (const [i, a] of dots.entries()) {
      assert.ok(a.cx > 5 && a.cx < width - 5, `${a.mov.id} at ${a.cx} of ${width}`);
      assert.ok(a.cy > 190 && a.cy < layout.bottom, `${a.mov.id} at ${a.cy}`);
      for (const b of dots.slice(i + 1)) {
        const apart = Math.hypot(a.cx - b.cx, a.cy - b.cy);
        assert.ok(apart > 9, `${a.mov.id} and ${b.mov.id}, ${apart} px apart at ${width}`);
      }
    }
  }
});

test('a harder movement is further right', () => {
  const dots = dotsOf(layoutIntensityChart(MOVEMENTS_DB, 846));
  dots.sort((a, b) => a.mov.intensity - b.mov.intensity);
  for (const [i, dot] of dots.entries()) assert.ok(i === 0 || dot.cx >= dots[i - 1].cx);
});

test('a touch picks the nearest dot, but none when it is far from all', () => {
  const layout = layoutIntensityChart(MOVEMENTS_DB, 325);
  for (const { mov, cx, cy } of dotsOf(layout))
    assert.equal(nearestDot(layout, cx, cy + 1), mov.id);
  assert.equal(nearestDot(layout, 0, 0), null);
});

test('arrow keys reach every movement', () => {
  const layout = layoutIntensityChart(MOVEMENTS_DB, 325);
  const start = dotForKey(layout, null, 'ArrowRight');
  const seen = new Set([start]);
  for (const id of seen) {
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      seen.add(dotForKey(layout, id, key));
    }
  }
  assert.equal(seen.size, dotsOf(layout).length);
  assert.equal(dotForKey(layout, start, 'ArrowLeft'), start, 'stops at the end');
});

test('every movement is on the line, except slow ones, which sit below it', () => {
  const below = [];
  for (const { mov, lineY } of dotsOf(layoutIntensityChart(MOVEMENTS_DB, 846))) {
    const [onLine] = dotsOf(layoutIntensityChart([{ ...mov, repSec: 0.1 }], 846));
    assert.ok(lineY >= onLine.lineY, `${mov.id} is above the line`);
    if (lineY > onLine.lineY) below.push(mov.id);
  }
  const slow = ['db_turkish_getup', 'dead_bugs', 'kb_turkish_getup', 'shuttle_runs'];
  assert.deepEqual(below.sort(), slow);
});

test('a touch on the line picks a movement of that intensity', () => {
  const layout = layoutIntensityChart(MOVEMENTS_DB, 846);
  for (const { mov, cx, lineY } of dotsOf(layout)) {
    const picked = MOVEMENTS_DB.find((m) => m.id === nearestDot(layout, cx, lineY));
    assert.equal(picked.intensity, mov.intensity, mov.id);
  }
});
