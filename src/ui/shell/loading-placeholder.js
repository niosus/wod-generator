// The full-page loading placeholder in index.html (#appLoadingPlaceholder):
// kept up for a minimum time after first paint, then faded out while the first
// workout's stick figures start their preview.
import { BiomechanicalStickAnimator } from '../../core/index.js';

let placeholderState = 'visible';
let revealTimer = null;

export const getPlaceholderState = () => placeholderState;
export const getRevealTimer = () => revealTimer;

/**
 * Resolves once the placeholder has been visible for `minVisibleMs` since first
 * contentful paint (immediately when the page is hidden or not in a browser).
 * @param {number} [minVisibleMs]
 */
export function waitForInitialPlaceholder(minVisibleMs = 550) {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return Promise.resolve();
  }
  if (typeof document !== 'undefined' && document.hidden) {
    return Promise.resolve();
  }

  const waitNextFrame = () =>
    typeof requestAnimationFrame === 'function'
      ? new Promise((resolve) => requestAnimationFrame(() => resolve()))
      : Promise.resolve();

  return waitNextFrame().then(() => {
    let visibleSince = performance.now();
    if (typeof performance.getEntriesByType === 'function') {
      const paintEntries = performance.getEntriesByType('paint');
      const fcp =
        paintEntries &&
        (paintEntries.find((e) => e.name === 'first-contentful-paint') || paintEntries[0]);
      if (fcp && typeof fcp.startTime === 'number') {
        visibleSince = fcp.startTime;
      }
    }
    const visibleElapsed = Math.max(0, performance.now() - visibleSince);
    const remaining = Math.max(0, minVisibleMs - visibleElapsed);
    if (remaining < 16) return waitNextFrame();
    return new Promise((resolve) => setTimeout(resolve, remaining)).then(waitNextFrame);
  });
}

/**
 * Fade the placeholder out (or drop it at once with `immediate` or reduced
 * motion) and start the workout's preview animation.
 * @param {{ immediate?: boolean }} [opts]
 */
export function hideLoadingPlaceholder({ immediate = false } = {}) {
  const placeholder = document.getElementById('appLoadingPlaceholder');
  if (!placeholder) {
    placeholderState = 'hidden';
    return;
  }
  if (placeholderState === 'hidden') return;

  const finishHide = () => {
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }
    placeholderState = 'hidden';
    placeholder.remove();
  };

  const startInitialPreview = () => {
    const listEl = document.getElementById('wodMovementsList');
    if (listEl && typeof BiomechanicalStickAnimator.playPreview === 'function') {
      BiomechanicalStickAnimator.playPreview(listEl);
    }
  };

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (immediate || reducedMotion) {
    finishHide();
    startInitialPreview();
    return;
  }

  if (placeholderState === 'hiding') return;
  placeholderState = 'hiding';
  placeholder.classList.add('app-placeholder-fade-out');
  startInitialPreview();
  revealTimer = setTimeout(finishHide, 290);
}
