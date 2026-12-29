// What a counted round looks like, in every timer view. The timer's `round` cue comes here as
// `bump`, and every render as `sync`.
//
//   [data-round-counter]  the number. Only this module writes its text. It rolls to the new
//                         value and is blue (a round more) or amber (one less) for a moment.
//   .round-wave           one in each view, which clips it. It spreads from the finger.
//
// A new round takes over from what still moves, so fast taps never pile up.
import { play, stop } from './motion.js';
import { setRollingText } from './rolling-number.js';

const TINT_MS = 1100;
const WAVE_MS = 700;
const VIBRATE_MS = 15;

const VIEWS = '#wodTimerCompactCard, #wodTimerDesktopCard, #timerFocusCard';
const counters = () => document.querySelectorAll('[data-round-counter]');

/** The number each counter shows. */
const shown = new WeakMap();
/** Its color, while that fades. */
const tints = new WeakMap();

function show(el, value, options) {
  setRollingText(el, String(value), options);
  shown.set(el, value);
}

/** Color the number, and let that fade. Not through motion.js: it stays with reduced motion. */
function tint(el, color) {
  tints.get(el)?.cancel();
  if (!el.animate || document.hidden) return;
  // The last frame is left out: the number's own color.
  const frames = [{ color, offset: 0 }, { color, offset: 0.4 }, { offset: 1 }];
  tints.set(el, el.animate(frames, { duration: TINT_MS, easing: 'ease-out' }));
}

/** Where a tap was, in the window. Null for a click by keyboard, which has no place. */
export const tapOrigin = ({ detail, clientX, clientY }) =>
  detail > 0 ? { x: clientX, y: clientY } : null;

const middleOf = ({ left, top, width, height }) => ({ x: left + width / 2, y: top + height / 2 });

/** Let the wave of `view` spread from `origin` over all of it. */
function spread(view, origin) {
  const wave = view.querySelector('.round-wave');
  const box = view.getBoundingClientRect();
  const x = origin.x - box.left;
  const y = origin.y - box.top;
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  const size = `${Math.ceil(reach * 2.3)}px`; // its edge is soft
  Object.assign(wave.style, { left: `${x}px`, top: `${y}px`, width: size, height: size });
  stop(wave, 'wave'); // begins anew, not from where the last one is
  const at = (scale, opacity) => ({ transform: `translate(-50%, -50%) scale(${scale})`, opacity });
  play(wave, [at(0.04, 1), { ...at(1, 1), offset: 0.55 }, at(1, 0)], { ms: WAVE_MS, key: 'wave' });
}

export const RoundFeedback = {
  /** Show `value` everywhere at once: after a reset, or when a view opens. */
  sync(value) {
    for (const el of counters()) {
      if (shown.get(el) === value) continue;
      tints.get(el)?.cancel();
      show(el, value, { animate: false });
    }
  },

  /**
   * A round was added or removed.
   * @param {number} delta
   * @param {number} value the new number
   * @param {{ x: number, y: number } | null} [origin] where the finger was. Without one the
   *   wave starts at the number.
   */
  bump(delta, value, origin = null) {
    if (delta > 0) globalThis.navigator?.vibrate?.(VIBRATE_MS);
    for (const el of counters()) {
      if (el.getClientRects().length === 0) {
        show(el, value, { animate: false });
        continue;
      }
      show(el, value);
      tint(el, delta > 0 ? 'var(--blue)' : 'var(--amber)');
      if (delta > 0) spread(el.closest(VIEWS), origin ?? middleOf(el.getBoundingClientRect()));
    }
  }
};
