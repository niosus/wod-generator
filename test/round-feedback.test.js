// What a counted round looks like: the number rolls, takes a color for a moment, and a wave
// spreads from the finger. happy-dom runs no animations, so they are recorded.
import './setup-globals.js';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIndexHtml } from './helpers/app-dom.js';

const window = loadIndexHtml();
let reduced = false;
const setReducedMotion = (value) => {
  reduced = value;
};
window.matchMedia = (query) => ({ matches: reduced && query.includes('reduced-motion') });

let calls = [];
window.Element.prototype.animate = function (keyframes, options) {
  const call = { el: this, keyframes, options, isOver: false };
  const finished = new Promise((resolve) => {
    call.end = () => {
      call.isOver = true;
      resolve();
    };
  });
  calls.push(call);
  return { finished, cancel: call.end };
};
// happy-dom has no layout: every timer view is shown, and 300 by 400 at (100, 200).
window.Element.prototype.getClientRects = () => [{}];
window.Element.prototype.getBoundingClientRect = function () {
  return this.matches('[data-round-counter]')
    ? { left: 240, top: 290, width: 20, height: 20 }
    : { left: 100, top: 200, width: 300, height: 400 };
};
const buzzes = [];
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { vibrate: (ms) => buzzes.push(ms) }
});

const { RoundFeedback, tapOrigin } = await import('../src/ui/round-feedback.js');

const counter = () => document.querySelector('[data-round-counter]');
const scenes = () =>
  document.querySelectorAll('#wodTimerCompactCard, #wodTimerDesktopCard, #timerFocusCard');
const wavesOf = (list) => list.filter(({ el }) => el.matches('.round-wave'));
const waveAnimations = () => wavesOf(calls).length;
const rollAnimations = () => calls.filter(({ el }) => /^roll-/.test(el.className)).length;
/** Which color the number has now: 'up', 'down' or none. */
const tint = () => {
  const running = calls.filter(({ el, isOver }) => el === counter() && !isOver);
  assert.ok(running.length <= 1, 'one color at a time');
  return { 'var(--blue)': 'up', 'var(--amber)': 'down' }[running[0]?.keyframes[0].color];
};
const finishAnimations = async () => {
  for (const call of calls) call.end();
  await new Promise((resolve) => setImmediate(resolve));
};

beforeEach(async () => {
  await finishAnimations();
  setReducedMotion(false);
  RoundFeedback.sync(0);
  calls = [];
  buzzes.length = 0;
});

test('twenty fast taps: right number, one wave per timer view', async () => {
  for (let n = 1; n <= 20; n += 1) RoundFeedback.bump(1, n, { x: 10, y: 10 });
  assert.equal(counter().textContent, '20');
  assert.equal(document.querySelectorAll('.round-wave').length, scenes().length);
  assert.equal(wavesOf(calls).filter(({ isOver }) => !isOver).length, scenes().length);
  await finishAnimations();
  assert.equal(counter().childNodes.length, 1);
});

test('removing a round has no wave', () => {
  RoundFeedback.sync(3);
  RoundFeedback.bump(-1, 2, { x: 10, y: 10 });
  assert.equal(waveAnimations(), 0);
  assert.equal(tint(), 'down');
});

test('with reduced motion only the color changes', () => {
  setReducedMotion(true);
  RoundFeedback.bump(1, 1, null);
  assert.equal(waveAnimations(), 0);
  assert.equal(rollAnimations(), 0);
  assert.equal(tint(), 'up');
});

test('the wave grows from the finger and reaches the farthest corner', () => {
  RoundFeedback.bump(1, 1, { x: 130, y: 240 }); // 30 and 40 px into each view
  const [wave] = wavesOf(calls);
  const radius = Math.hypot(300 - 30, 400 - 40);
  const { left, top, width, height } = wave.el.style;
  assert.deepEqual([left, top], ['30px', '40px']);
  assert.ok(Number.parseFloat(width) / 2 >= radius, `${width} is too small`);
  assert.equal(width, height);
  assert.match(wave.keyframes[0].transform, /scale\(0/);
  assert.equal(wave.keyframes.at(-1).opacity, 0);
});

test('without a finger it starts at the number', () => {
  RoundFeedback.bump(1, 1);
  const { left, top } = wavesOf(calls)[0].el.style;
  assert.deepEqual([left, top], ['150px', '100px']);
});

test('the phone vibrates once for a round added, and not for one removed', () => {
  RoundFeedback.bump(1, 1, { x: 10, y: 10 });
  assert.deepEqual(buzzes, [15]);
  RoundFeedback.bump(-1, 0, { x: 10, y: 10 });
  assert.deepEqual(buzzes, [15]);
});

test('a reset takes the color away', () => {
  RoundFeedback.bump(1, 1);
  RoundFeedback.sync(0);
  assert.equal(tint(), undefined);
  assert.equal(counter().textContent, '0');
});

test('a tap has a place, a click by keyboard has none', () => {
  assert.deepEqual(tapOrigin({ detail: 1, clientX: 12, clientY: 34 }), { x: 12, y: 34 });
  assert.equal(tapOrigin({ detail: 0, clientX: 0, clientY: 0 }), null);
});
