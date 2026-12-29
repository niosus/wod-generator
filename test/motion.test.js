// The animation helpers, with a fake Element.prototype.animate that records calls.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import {
  animateHeight,
  animateHeights,
  EASE,
  flip,
  MS,
  play,
  reducedMotion
} from '../src/ui/motion.js';

const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

let reduced = false;
window.matchMedia = (query) => ({ matches: reduced && query.includes('reduced-motion') });
const setReducedMotion = (value) => {
  reduced = value;
};

let calls = [];
window.Element.prototype.animate = function (keyframes, options) {
  const call = { el: this, keyframes, options, cancelled: false };
  const finished = new Promise((resolve, reject) => {
    call.finish = resolve;
    call.cancel = () => {
      call.cancelled = true;
      reject(new Error('AbortError'));
    };
  });
  calls.push(call);
  return { finished, cancel: call.cancel };
};

let el;
beforeEach(() => {
  calls = [];
  setReducedMotion(false);
  el = document.createElement('div');
  document.body.replaceChildren(el);
});

// happy-dom does no layout, so the tests say where the element is.
const place = (node, box) => {
  node.getBoundingClientRect = () => ({ left: 0, top: 0, height: 0, ...box() });
};

test('play animates with the shared curve and resolves when it ends', async () => {
  let done = false;
  const ended = play(el, [{ opacity: 0 }, { opacity: 1 }]).then(() => {
    done = true;
  });
  assert.deepEqual(calls[0].options, { duration: MS.move, easing: EASE });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(done, false);
  calls[0].finish();
  await ended;
  assert.equal(done, true);
});

test('until a delayed animation begins, the element shows its first keyframe', () => {
  play(el, [{ opacity: 0 }, { opacity: 1 }], { delay: 60 });
  assert.deepEqual(calls[0].options, {
    duration: MS.move,
    easing: EASE,
    delay: 60,
    fill: 'backwards'
  });
});

test('a new animation with the same key replaces the running one', async () => {
  const first = play(el, [{ opacity: 0 }, { opacity: 1 }], { key: 'fade' });
  play(el, [{ opacity: 1 }, { opacity: 0 }], { key: 'fade' });
  await first; // resolves, never hangs
  assert.equal(calls[0].cancelled, true);
  assert.equal(calls[1].cancelled, false);
});

test('the replacement starts where the running animation is', () => {
  play(el, [{ opacity: 0 }, { opacity: 1 }], { key: 'fade' });
  el.style.opacity = '0.4'; // stands for the computed value halfway through
  play(el, [{ opacity: 1 }, { opacity: 0 }], { key: 'fade' });
  assert.deepEqual(calls[1].keyframes, [{ opacity: '0.4' }, { opacity: 0 }]);
});

test('other keys and finished animations are left alone', async () => {
  const first = play(el, [{ opacity: 0 }, { opacity: 1 }], { key: 'fade' });
  play(el, [{ scale: 0.9 }, { scale: 1 }], { key: 'pop' });
  assert.equal(calls[0].cancelled, false);
  calls[0].finish();
  await first;
  play(el, [{ opacity: 1 }, { opacity: 0 }], { key: 'fade' });
  assert.equal(calls[0].cancelled, false);
});

test('play resolves at once with reduced motion, a hidden page or no animate', async () => {
  const frames = [{ opacity: 0 }, { opacity: 1 }];
  setReducedMotion(true);
  assert.equal(reducedMotion(), true);
  await play(el, frames);
  setReducedMotion(false);
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  await play(el, frames);
  delete document.hidden;
  await play({}, frames);
  assert.equal(calls.length, 0);
});

test('with reduced motion the change happens at once', async () => {
  setReducedMotion(true);
  let height = 100;
  place(el, () => ({ height }));
  await animateHeight(el, () => {
    height = 160;
  });
  assert.equal(height, 160);
  assert.equal(calls.length, 0);
});

test('animateHeight moves from the old height to the new one', () => {
  let height = 100;
  place(el, () => ({ height }));
  animateHeight(el, () => {
    height = 160;
  });
  const [from, to] = calls[0].keyframes;
  assert.equal(from.height, '100px');
  assert.equal(to.height, '160px');
});

test('animateHeights moves several elements around one change', () => {
  const other = document.createElement('div');
  document.body.append(other);
  let changes = 0;
  place(el, () => ({ height: changes ? 160 : 100 }));
  place(other, () => ({ height: changes ? 40 : 80 }));
  animateHeights([el, other], () => {
    changes += 1;
  });
  assert.equal(changes, 1);
  const moves = new Map(calls.map((c) => [c.el, c.keyframes.map((frame) => frame.height)]));
  assert.deepEqual(moves.get(el), ['100px', '160px']);
  assert.deepEqual(moves.get(other), ['80px', '40px']);
});

test('a second height change starts at the height on screen and ends at the true one', () => {
  let natural = 100;
  // While the first animation runs, the element is 130px tall.
  place(el, () => ({ height: calls[0] && !calls[0].cancelled ? 130 : natural }));
  animateHeight(el, () => {
    natural = 160;
  });
  animateHeight(el, () => {
    natural = 80;
  });
  const [from, to] = calls[1].keyframes;
  assert.equal(calls[0].cancelled, true);
  assert.equal(from.height, '130px');
  assert.equal(to.height, '80px');
});

test('flip slides only the elements that moved, from where they were', () => {
  const other = document.createElement('div');
  document.body.append(other);
  let top = 0;
  place(el, () => ({ top }));
  place(other, () => ({ top: 50 }));
  flip([el, other], () => {
    top = 40;
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].el, el);
  assert.deepEqual(calls[0].keyframes, [
    { transform: 'translate(0px, -40px)' },
    { transform: 'none' }
  ]);
});

test('flip runs the change and animates nothing with reduced motion', async () => {
  setReducedMotion(true);
  let top = 0;
  place(el, () => ({ top }));
  await flip([el], () => {
    top = 40;
  });
  assert.equal(top, 40);
  assert.equal(calls.length, 0);
});
