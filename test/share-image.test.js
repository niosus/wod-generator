// The shared PNG card, drawn on a canvas that records its calls.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { BiomechanicalStickAnimator, CLASSICAL_BENCHMARKS, WorkoutGenerator, WorkoutSharing } =
  await import('../src/core/index.js');

// The figures have their own drawing and labels; most tests look only at the card around them.
const drawFigure = BiomechanicalStickAnimator.renderFrame;
BiomechanicalStickAnimator.renderFrame = () => {};
globalThis.Path2D = class {};

const benchmark = (id) =>
  WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === id));

/** Render `wod` and return the text it drew, in order, and the fonts it used. */
function renderCard(wod, shareUrl = '', isLight = undefined) {
  const texts = [];
  const fonts = new Set();
  const fills = [];
  const state = {
    measureText: (text) => ({ width: String(text).length * 12 }),
    fillText: (text) => {
      texts.push(text);
      fonts.add(state.font);
    },
    fillRect: () => fills.push(state.fillStyle),
    createLinearGradient: () => assert.fail('the card has no gradients')
  };
  const ctx = new Proxy(state, { get: (target, key) => target[key] ?? (() => {}) });
  const originalDocument = globalThis.document;
  globalThis.document = {
    documentElement: { classList: { contains: () => false } },
    createElement: () => ({ getContext: () => ctx })
  };
  try {
    WorkoutSharing.renderWodCardCanvas(wod, shareUrl, isLight);
  } finally {
    globalThis.document = originalDocument;
  }
  return { texts, fonts: [...fonts], background: fills[0] };
}

const count = (texts, text) => texts.filter((t) => t === text).length;

test('share image says what the workout card says, once', () => {
  const { texts } = renderCard(benchmark('fran'), 'https://example.com/?wod=agI');
  for (const text of [
    'FRAN',
    'Girls benchmark',
    '8:00 Cap',
    '43/30 kg',
    'Barbell Thrusters',
    'Pull-Ups',
    'WODROLL',
    'example.com/?wod=agI'
  ]) {
    assert.equal(count(texts, text), 1, `"${text}" in ${JSON.stringify(texts)}`);
  }
});

test('share image has no monospace text and no bullet separators', () => {
  for (const { id } of CLASSICAL_BENCHMARKS) {
    const { texts, fonts } = renderCard(benchmark(id));
    assert.ok(!texts.some((t) => /[•·]/.test(t)), `${id}: ${JSON.stringify(texts)}`);
    assert.ok(!fonts.some((f) => /mono|Fira/i.test(f)), `${id}: ${JSON.stringify(fonts)}`);
  }
});

test('share image states a Tabata interval only in the prescription', () => {
  const { texts } = renderCard(benchmark('tabata_gauntlet'));
  assert.equal(texts.filter((t) => /20s/.test(t)).length, 1);
  assert.equal(count(texts, 'Max Burpees'), 1);
});

test('share image and text leave out the minute of a ladder, which says nothing', () => {
  const wod = benchmark('death_by_pullups');
  assert.equal(wod.items[0].emomMinuteBadge, 'MIN N');
  const { texts } = renderCard(wod);
  assert.ok(!texts.some((t) => /^Min N/i.test(t)), JSON.stringify(texts));
  assert.equal(count(texts, '1, 2, 3, ... reps'), 1);
  // The other minutes are worth knowing.
  wod.items[0].emomMinuteBadge = 'MIN 2';
  assert.equal(count(renderCard(wod).texts, 'Min 2'), 1);

  const generated = { ...wod, items: [{ copyText: 'Min N: 3, 6, 9, ... Ring Dips' }] };
  assert.match(WorkoutSharing.buildWodText(generated), /^- 3, 6, 9, \.\.\. Ring Dips$/m);
  // There the minute explains the count.
  assert.match(WorkoutSharing.buildWodText(wod), /^- Min N: N Pull-Ups/m);
});

test('share image never shows swaps or easier versions', () => {
  for (const { id } of CLASSICAL_BENCHMARKS) {
    const wod = benchmark(id);
    for (const item of wod.items) {
      item.isOptionalGear = true;
      item.alternative = { movement: item.movement, text: 'SWAP' };
      item.scaleDown = { movement: item.movement, text: 'EASIER' };
    }
    const { texts } = renderCard(wod);
    assert.ok(!texts.some((t) => /SWAP|EASIER|\?$/.test(t)), `${id}: ${JSON.stringify(texts)}`);
  }
});

test('a figure label sits in its box whatever text alignment the canvas had', () => {
  const drawn = [];
  const state = {
    textBaseline: 'top',
    textAlign: 'right',
    measureText: () => ({ width: 50 }),
    fillText: (text) => drawn.push([text, state.textBaseline, state.textAlign])
  };
  const ctx = new Proxy(state, { get: (target, key) => target[key] ?? (() => {}) });
  const frame = BiomechanicalStickAnimator.computePose('step_back_lunge', 1200);
  drawFigure.call(BiomechanicalStickAnimator, ctx, frame);
  assert.equal(drawn.length, 1);
  assert.deepEqual(drawn[0].slice(1), ['alphabetic', 'left']);
});

test('the chosen theme colors the card and its figures, whatever the app shows', () => {
  const figures = [];
  const original = BiomechanicalStickAnimator.renderFrame;
  BiomechanicalStickAnimator.renderFrame = (_ctx, _frame, isLight) => figures.push(isLight);
  try {
    const wod = benchmark('fran');
    // The app is light in these tests.
    assert.equal(renderCard(wod).background, '#ffffff');
    assert.equal(renderCard(wod, '', true).background, '#ffffff');
    assert.equal(renderCard(wod, '', false).background, '#18181b');
    assert.deepEqual(figures, [true, true, true, true, false, false]);
  } finally {
    BiomechanicalStickAnimator.renderFrame = original;
  }
});

test('the fonts of the image are loaded before it is drawn', async () => {
  const loaded = new Set();
  let ready = false;
  const originalDocument = globalThis.document;
  const originalRender = WorkoutSharing.renderWodCardCanvas;
  globalThis.document = {
    fonts: {
      load: async (font) => {
        loaded.add(font.split(' ')[0]);
        if (font.startsWith('600')) throw new Error('offline');
        await new Promise((resolve) => setTimeout(resolve, 5));
        ready = true;
      }
    }
  };
  WorkoutSharing.renderWodCardCanvas = () => {
    assert.ok(ready, 'drawn before the fonts were there');
    return { toBlob: (done) => done('png') };
  };
  try {
    assert.equal(await WorkoutSharing.renderWodCardBlob(benchmark('fran')), 'png');
  } finally {
    WorkoutSharing.renderWodCardCanvas = originalRender;
    globalThis.document = originalDocument;
  }
  // Every weight that the image uses is among them.
  for (const { id } of CLASSICAL_BENCHMARKS) {
    for (const font of renderCard(benchmark(id), 'https://example.com/?wod=agI').fonts) {
      assert.ok(loaded.has(font.split(' ')[0]), font);
    }
  }
});

test('share image renders without movements', () => {
  const { texts } = renderCard({ title: 'Empty', format: 'AMRAP', minutes: 10, items: [] });
  assert.ok(texts.includes('No movements are turned on.'));
});
