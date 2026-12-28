/**
 * WODROLL - AMRAP round-count feedback
 *
 * Presentation-only layer for the "round counted" moment. It knows nothing
 * about the timer: the UI forwards `round` cues here (bump) and every normal
 * render passes the authoritative value (sync). Sound or haptics can later
 * subscribe to the same `round` cue without touching this file.
 *
 * What a bump does:
 *   - the number rolls to its new value (rolling-number.js);
 *   - the number is tinted (volt for +1, amber for -1) and fades back to its
 *     normal colour after about a second;
 *   - the outline of the bar or card pulses (every timer view).
 *
 * Markup contract (all optional except the counter):
 *   [data-round-counter]  the number. Owned by this module: nothing else may
 *                         write its text.
 *   [data-round-glow]     outline glow layer inside each timer card.
 *
 * Robustness rules (rapid tapping must never stack artifacts):
 *   - a roll takes over from the one before it, and tint and glow are cancelled
 *     before they start again;
 *   - layout is read in one pass before any DOM write (no forced reflow);
 *   - only transform / opacity / colour are animated, all one-shot.
 */
import { setRollingText } from './rolling-number.js';

const TINT_MS = 1400;
const GLOW_MS = 500;

const SCENE_SELECTOR = '#wodTimerCompactCard, #wodTimerDesktopCard, #timerFocusCard';
const TINT = {
  light: { up: '#0284c7', down: '#b45309' },
  dark: { up: '#38bdf8', down: '#fbbf24' }
};

const supportsAnimations =
  typeof Element !== 'undefined' &&
  typeof Element.prototype.animate === 'function' &&
  typeof Element.prototype.getAnimations === 'function';

let counterCache = [];

function getCounters() {
  if (counterCache.length === 0 || counterCache.some((el) => !el.isConnected)) {
    counterCache = Array.from(document.querySelectorAll('[data-round-counter]'));
  }
  return counterCache;
}

function cancelAnimations(node) {
  if (!node || !supportsAnimations) return;
  node.getAnimations().forEach((a) => {
    a.cancel();
  });
}

function setInstant(el, value) {
  cancelAnimations(el); // clears a running tint (reset must not stay coloured)
  setRollingText(el, String(value), { animate: false });
  el._roundValue = value;
}

function roll(el, value) {
  setRollingText(el, String(value));
  el._roundValue = value;
}

function restart(node, keyframes, options) {
  if (!node) return;
  cancelAnimations(node);
  node.animate(keyframes, options);
}

/** Colour the number for a moment, then fade back to its normal colour. */
function tintCounter(el, dir) {
  const palette = document.documentElement.classList.contains('dark') ? TINT.dark : TINT.light;
  restart(
    el,
    [
      { color: palette[dir], offset: 0 },
      { color: palette[dir], offset: 0.55 },
      { offset: 1 } // implicit end: the element's own colour
    ],
    { duration: TINT_MS, easing: 'ease-out' }
  );
}

function flashGlow(glow, dir, scrollTop) {
  glow.dataset.dir = dir;
  // The card can scroll; keep the glow pinned to the visible area.
  glow.style.transform = scrollTop ? `translateY(${scrollTop}px)` : '';
  restart(
    glow,
    [
      { opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.2 },
      { opacity: 0, offset: 1 }
    ],
    { duration: GLOW_MS, easing: 'ease-out' }
  );
}

function feedbackFor(entry, delta) {
  const { el, scene } = entry;
  const dir = delta > 0 ? 'up' : 'down';
  const root = scene || el.parentElement;
  if (!root) return;

  tintCounter(el, dir); // colour only: fine with reduced motion

  const glow = root.querySelector('[data-round-glow]');
  if (glow) flashGlow(glow, dir, entry.scrollTop);
}

export const RoundFeedback = {
  /** Make every counter show `value` immediately (render path, reset, modal open). */
  sync(value) {
    getCounters().forEach((el) => {
      if (el._roundValue !== value) setInstant(el, value);
    });
  },

  /** A round was added or removed: show `value` with animated feedback. */
  bump(delta, value) {
    try {
      if (!delta) {
        this.sync(value);
        return;
      }
      const animate = supportsAnimations && !document.hidden;

      // Pass 1: read layout only.
      const entries = getCounters().map((el) => {
        const visible =
          animate && el.getClientRects().length > 0 && !el.closest('.timer-card-covered');
        const scene = visible ? el.closest(SCENE_SELECTOR) : null;
        return { el, visible, scene, scrollTop: scene ? scene.scrollTop : 0 };
      });

      // Pass 2: write.
      const fed = new Set();
      entries.forEach((entry) => {
        const { el, visible, scene } = entry;
        if (el._roundValue === value) return;
        if (!visible) {
          setInstant(el, value);
          return;
        }
        roll(el, value);
        if (!fed.has(scene || el)) {
          fed.add(scene || el);
          feedbackFor(entry, delta);
        }
      });
    } catch {
      // Feedback is cosmetic: never let it break counting.
      this.sync(value);
    }
  }
};
