// Shared modal lifecycle: open/close animations, body scroll lock with an
// open-modal counter, and one Escape listener that closes the top-most modal.
// The iOS wrapper reaches openModalEl/closeModalEl through UI._openModalEl and
// UI._closeModalEl, so their behavior must stay as is.
import { BiomechanicalStickAnimator } from '../../core/index.js';

let activeModalCount = 0;
let lockedScrollY = 0;
let onCountChange = null;

/** Number of modals currently open (or opening). */
export function getActiveModalCount() {
  return activeModalCount;
}

/** Call `fn` after every lock/unlock (the facade re-checks the floating re-roll button). */
export function onActiveModalCountChange(fn) {
  onCountChange = fn;
}

/** True when the modal is shown and not in its closing animation. */
export function isModalShown(modal) {
  return Boolean(modal && !modal.classList.contains('hidden') && !modal._isClosing);
}

export function lockBodyScroll() {
  activeModalCount++;
  if (activeModalCount === 1) {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    lockedScrollY = scrollY;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0 && window.innerWidth === document.documentElement.clientWidth) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  if (onCountChange) onCountChange();
}

export function unlockBodyScroll() {
  activeModalCount = Math.max(0, activeModalCount - 1);
  if (activeModalCount === 0) {
    const scrollY = lockedScrollY || 0;
    document.documentElement.style.overflow = '';
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    if (scrollY) {
      window.scrollTo(0, scrollY);
    }
    lockedScrollY = 0;
  }
  if (onCountChange) onCountChange();
}

export function openModalEl(modal, card) {
  if (!modal) return;
  const wasHiddenOrClosing = modal.classList.contains('hidden') || modal._isClosing;
  if (modal._closeTimer) {
    clearTimeout(modal._closeTimer);
    modal._closeTimer = null;
  }
  modal._isClosing = false;

  modal.classList.remove('hidden', 'backdrop-fade-out');
  modal.classList.add('flex', 'backdrop-fade-in');

  if (card) {
    card.classList.remove('modal-fade-out', 'modal-open-anim');
    void card.offsetWidth;
    card.classList.add('modal-open-anim');
  }

  if (
    BiomechanicalStickAnimator &&
    typeof BiomechanicalStickAnimator.pushActiveRoot === 'function'
  ) {
    BiomechanicalStickAnimator.pushActiveRoot(modal);
  }

  if (wasHiddenOrClosing) {
    lockBodyScroll();
  }
}

export function closeModalEl(modal, card, onAfterClose = null) {
  if (!modal || modal.classList.contains('hidden') || modal._isClosing) return;
  modal._isClosing = true;

  modal.classList.remove('backdrop-fade-in');
  modal.classList.add('backdrop-fade-out');

  if (card) {
    card.classList.remove('modal-open-anim');
    void card.offsetWidth;
    card.classList.add('modal-fade-out');
  }

  modal._closeTimer = setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('flex', 'backdrop-fade-in', 'backdrop-fade-out');
    if (card) {
      card.classList.remove('modal-open-anim', 'modal-fade-out');
    }
    unlockBodyScroll();
    modal._isClosing = false;
    modal._closeTimer = null;
    if (
      BiomechanicalStickAnimator &&
      typeof BiomechanicalStickAnimator.removeActiveRoot === 'function'
    ) {
      BiomechanicalStickAnimator.removeActiveRoot(modal);
    }
    if (onAfterClose) onAfterClose();
  }, 240);
}

// ---------------------------------------------------------------------------
// Escape: one window listener closes the shown modal with the lowest priority
// number. The timer-reset <dialog> catches Escape earlier, in the capture phase.
// ---------------------------------------------------------------------------

/** Escape priority of each modal; lower closes first. */
export const ESCAPE_PRIORITY = {
  timerFocus: 10,
  movementDemo: 20,
  scale: 30,
  benchmarks: 40,
  advanced: 50
};

const escapeEntries = [];
let escapeListenerBound = false;

/**
 * Close `close()` on Escape while the modal with id `modalId` is shown and no
 * modal with a lower `priority` is.
 */
export function registerEscapeClose(modalId, priority, close) {
  escapeEntries.push({ modalId, priority, close });
  escapeEntries.sort((a, b) => a.priority - b.priority);
  if (escapeListenerBound || typeof window === 'undefined') return;
  escapeListenerBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    for (const entry of escapeEntries) {
      if (isModalShown(document.getElementById(entry.modalId))) {
        entry.close();
        return;
      }
    }
  });
}

/** Close the modal when its backdrop (the element with `modalId` itself) is clicked. */
export function bindBackdropClose(modalId, close) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.addEventListener('click', (e) => {
    if (e.target.id === modalId) close();
  });
}
