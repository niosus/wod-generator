/**
 * WODROLL - AMRAP round-count feedback
 *
 * Presentation-only layer for the "round counted" moment. It knows nothing
 * about the timer: the UI forwards `round` cues here (bump) and every normal
 * render passes the authoritative value (sync). Sound or haptics can later
 * subscribe to the same `round` cue without touching this file.
 *
 * What a bump does:
 *   - the number rolls to its new value (up for +1, down for -1);
 *   - the number is tinted (volt for +1, amber for -1) and fades back to its
 *     normal colour after about a second;
 *   - the compact pill pops, the card's top accent bar brightens, and the
 *     whole card outline pulses (every timer view).
 *
 * Markup contract (all optional except the counter):
 *   [data-round-counter]  the number. Owned by this module: nothing else may
 *                         write its text.
 *   [data-round-pop]      element that pops (compact card pill).
 *   [data-round-glow]     outline glow layer inside each timer card.
 *   [data-timer-accent]   the card's top accent bar.
 *
 * Robustness rules (rapid tapping must never stack artifacts):
 *   - the counter keeps exactly one "current" digit span; every bump first
 *     settles the previous animation (drops stale spans, cancels animations);
 *   - tint / pop / glow / accent animations are cancelled before restarting;
 *   - layout is read in one pass before any DOM write (no forced reflow);
 *   - only transform / opacity / colour are animated, all one-shot.
 */

const ROLL_MS = 180;
const TINT_MS = 1400;
const POP_MS = 320;
const GLOW_MS = 500;
const ACCENT_MS = 400;

const SCENE_SELECTOR = '#wodTimerCompactCard, #wodTimerDesktopCard, #timerFocusCard';
const TINT = {
  light: { up: '#0284c7', down: '#b45309' },
  dark: { up: '#38bdf8', down: '#fbbf24' }
};

const reduceMotionQuery =
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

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

/** Returns the counter's current digit span, creating the structure on first use. */
function currentDigits(el) {
  let cur = el.lastElementChild;
  if (!cur) {
    const text = el.textContent.trim() || '0';
    el.textContent = '';
    cur = document.createElement('span');
    cur.textContent = text;
    el.appendChild(cur);
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
  }
  return cur;
}

/** Drops any outgoing/stale spans and cancels animations; returns the current span. */
function settle(el) {
  const cur = currentDigits(el);
  Array.from(el.children).forEach((child) => {
    if (child !== cur) child.remove();
  });
  cancelAnimations(cur);
  cur.removeAttribute('aria-hidden');
  return cur;
}

function setInstant(el, value) {
  const cur = settle(el);
  cancelAnimations(el); // clears a running tint (reset must not stay coloured)
  const text = String(value);
  if (cur.textContent !== text) cur.textContent = text;
  el._roundValue = value;
}

function roll(el, delta, value) {
  const out = settle(el);
  const incoming = document.createElement('span');
  incoming.textContent = String(value);
  out.setAttribute('aria-hidden', 'true');
  el.appendChild(incoming);

  const dir = delta > 0 ? 1 : -1;
  const easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  out.animate(
    [
      { transform: 'translateY(0)', opacity: 1 },
      { transform: `translateY(${-dir * 100}%)`, opacity: 0 }
    ],
    { duration: ROLL_MS, easing, fill: 'forwards' }
  ).onfinish = () => out.remove();
  incoming.animate(
    [
      { transform: `translateY(${dir * 100}%)`, opacity: 0 },
      { transform: 'translateY(0)', opacity: 1 }
    ],
    { duration: ROLL_MS, easing } // resting style is the end state
  );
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

function popPill(pop) {
  restart(
    pop,
    [
      { transform: 'scale(1)', offset: 0 },
      { transform: 'scale(1.12)', offset: 0.3 },
      { transform: 'scale(1)', offset: 1 }
    ],
    { duration: POP_MS, easing: 'ease-out' }
  );
}

function flashAccent(accent) {
  restart(
    accent,
    [
      { filter: 'brightness(1)', offset: 0 },
      { filter: 'brightness(2)', offset: 0.2 },
      { filter: 'brightness(1)', offset: 1 }
    ],
    { duration: ACCENT_MS, easing: 'ease-out' }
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

function feedbackFor(entry, delta, reduce) {
  const { el, scene } = entry;
  const dir = delta > 0 ? 'up' : 'down';
  const root = scene || el.parentElement;
  if (!root) return;

  tintCounter(el, dir); // colour only: fine with reduced motion
  flashAccent(root.querySelector('[data-timer-accent]'));

  const glow = root.querySelector('[data-round-glow]');
  if (glow) flashGlow(glow, dir, entry.scrollTop);

  if (!reduce) popPill(root.querySelector('[data-round-pop]'));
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
      const reduce = !!(reduceMotionQuery && reduceMotionQuery.matches);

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
        if (reduce) {
          setInstant(el, value);
        } else {
          roll(el, delta, value);
        }
        if (!fed.has(scene || el)) {
          fed.add(scene || el);
          feedbackFor(entry, delta, reduce);
        }
      });
    } catch {
      // Feedback is cosmetic: never let it break counting.
      this.sync(value);
    }
  }
};
