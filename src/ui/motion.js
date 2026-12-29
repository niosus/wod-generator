// The one way to animate. One curve and a few durations (CSS has them in
// css/tokens.css), a running animation gives way to the next one, and with
// reduced motion every change happens at once.

export const EASE = 'cubic-bezier(.32,.72,0,1)';
export const MS = { quick: 200, dialog: 300, move: 340, sheet: 400 };

/** Whether the user asked for less motion. */
export function reducedMotion() {
  return Boolean(globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** Whether `el` can be animated now. */
export const canMove = (el) =>
  !reducedMotion() && !globalThis.document?.hidden && Boolean(el.animate);

// The running animation of each key, per element.
const running = new WeakMap();

/** End the running animation with this `key` on `el`, if there is one. */
export function stop(el, key) {
  running.get(el)?.get(key)?.cancel();
  running.get(el)?.delete(key);
}

const KEYFRAME_SETTINGS = ['offset', 'easing', 'composite'];

// `keyframes`, changed to begin with what `el` shows right now.
function fromHere(el, keyframes) {
  const style = el.ownerDocument.defaultView.getComputedStyle(el);
  const here = {};
  for (const property of keyframes.flatMap(Object.keys)) {
    if (!KEYFRAME_SETTINGS.includes(property)) here[property] = style[property];
  }
  if (keyframes.length < 2) return [here, ...keyframes];
  const [first, ...rest] = keyframes;
  return [{ ...first, ...here }, ...rest];
}

/**
 * Animate `el`. A running animation with the same `key` on `el` is replaced,
 * and the new one starts where that one is.
 * @param {Element} el
 * @param {Keyframe[]} keyframes
 * @param {{ ms?: number, delay?: number, key?: string }} [opts] until `delay` ms have passed,
 *   `el` shows the first keyframe
 * @returns {Promise<void>} resolves when the animation ends or is replaced
 */
export function play(el, keyframes, { ms = MS.move, delay = 0, key } = {}) {
  const replacing = key !== undefined && running.get(el)?.has(key);
  const animates = canMove(el);
  const frames = replacing && animates ? fromHere(el, keyframes) : keyframes;
  if (replacing) stop(el, key);
  if (!animates) return Promise.resolve();

  const timing = { duration: ms, easing: EASE };
  if (delay) Object.assign(timing, { delay, fill: 'backwards' });
  const animation = el.animate(frames, timing);
  if (key !== undefined) {
    if (!running.has(el)) running.set(el, new Map());
    running.get(el).set(key, animation);
  }
  const done = () => {
    if (running.get(el)?.get(key) === animation) running.get(el).delete(key);
  };
  return animation.finished.then(done, done);
}

/** Let an icon come in that has just taken the place of another one. */
export const pop = (el) =>
  play(
    el,
    [
      { opacity: 0.4, transform: 'scale(0.9)' },
      { opacity: 1, transform: 'none' }
    ],
    { ms: MS.quick, key: 'pop' }
  );

/**
 * Run `change`, then move `el` from its old height to its new one.
 * @param {HTMLElement} el
 * @param {() => void} change
 * @returns {Promise<void>}
 */
export function animateHeight(el, change) {
  const before = el.getBoundingClientRect().height;
  change();
  // A running height animation would hide the new height.
  stop(el, 'height');
  const after = el.getBoundingClientRect().height;
  if (before === after) return Promise.resolve();
  return play(
    el,
    [
      { height: `${before}px`, overflow: 'clip' },
      { height: `${after}px`, overflow: 'clip' }
    ],
    { key: 'height' }
  );
}

/**
 * Run `change`, then move each of `els` from its old height to its new one. `animateHeight`
 * measures before and after its change, so the calls are nested around the same one.
 * @param {HTMLElement[]} els
 * @param {() => void} change
 * @returns {Promise<void[]>}
 */
export function animateHeights(els, change) {
  const moves = [];
  const measureAround = (inner, el) => () => {
    moves.push(animateHeight(el, inner));
  };
  els.reduce(measureAround, change)();
  return Promise.all(moves);
}

/**
 * Run `change`, then slide `els` from where they were.
 * @param {Element[]} els
 * @param {() => void} change
 * @returns {Promise<void>}
 */
export async function flip(els, change) {
  const before = els.map((el) => el.getBoundingClientRect());
  change();
  await Promise.all(
    els.map((el, i) => {
      // A running slide would hide the new place.
      stop(el, 'flip');
      if (!el.isConnected) return null;
      const now = el.getBoundingClientRect();
      const x = before[i].left - now.left;
      const y = before[i].top - now.top;
      if (!x && !y) return null;
      return play(el, [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
        key: 'flip'
      });
    })
  );
}
