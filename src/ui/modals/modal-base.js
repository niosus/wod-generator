// Shared modal lifecycle: open/close animations, body scroll lock with an
// open-modal counter, and one Escape listener that closes the top-most modal.
//
// The app's modals are native <dialog>s opened with showModal(): top layer,
// inert page, role and name for assistive tech, and focus returns to the
// opener on close(). With data-surface="sheet | full | dialog" they are sheets
// on a phone and dialogs on a wide screen (css/styles.css) and move with
// motion.js. They stop being modal as soon as they start to close, so the page
// takes the next tap while they are still on their way out.
//
// The iOS wrapper reaches openModalEl/closeModalEl through UI._openModalEl and
// UI._closeModalEl for its own modals. Those have no data-surface and are not
// dialogs: they fade by CSS classes, and are hoisted into the top-most open
// dialog while one is open, so they stay on top and usable.
import { BiomechanicalStickAnimator } from '../../core/index.js';
import { MS, play, reducedMotion, stop } from '../motion.js';
import { isWide } from '../wide-screen.js';

let activeModalCount = 0;
let lockedScrollY = 0;
let pinnedBody = false;

/** Number of modals currently open (or opening). */
export function getActiveModalCount() {
  return activeModalCount;
}

/** True when the modal is shown and not in its closing animation. */
export function isModalShown(modal) {
  return Boolean(modal && !modal.classList.contains('hidden') && !modal._isClosing);
}

/** True inside a scrolling part of a dialog; CSS (overscroll-behavior) keeps its scroll there. */
function isInScroller(el) {
  for (let node = el; node && node !== document.body; node = node.parentElement) {
    if (
      node.scrollHeight > node.clientHeight &&
      /auto|scroll/.test(getComputedStyle(node).overflowY)
    )
      return true;
  }
  return false;
}

function blockPageWheel(e) {
  // Ctrl + wheel is a pinch or page zoom.
  if (!e.ctrlKey && !isInScroller(e.target)) e.preventDefault();
}

/** Undo page scrolling that isn't from a wheel, such as keys or dragging the scroll bar. */
function holdPageScroll() {
  if (Math.abs(window.scrollY - lockedScrollY) > 0.5) {
    window.scrollTo({ top: lockedScrollY, behavior: 'instant' });
  }
}

export function lockBodyScroll() {
  activeModalCount++;
  if (activeModalCount === 1) {
    lockedScrollY = window.scrollY || window.pageYOffset || 0;
    const { body } = document;
    pinnedBody = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (pinnedBody) {
      // iOS keeps scrolling a page that only hides its overflow, so pin the body.
      body.style.position = 'fixed';
      body.style.top = `-${lockedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      // With a mouse, hiding the overflow would make the scroll bar vanish and come
      // back, so leave the page's styles alone and stop the scrolling itself.
      document.addEventListener('wheel', blockPageWheel, { passive: false });
      window.addEventListener('scroll', holdPageScroll);
    }
  }
}

export function unlockBodyScroll() {
  activeModalCount = Math.max(0, activeModalCount - 1);
  if (activeModalCount === 0) {
    document.removeEventListener('wheel', blockPageWheel);
    window.removeEventListener('scroll', holdPageScroll);
    document.documentElement.style.overflow = '';
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.overflow = '';
    if (pinnedBody && lockedScrollY) {
      window.scrollTo(0, lockedScrollY);
    }
    lockedScrollY = 0;
  }
}

const isDialog = (el) =>
  typeof HTMLDialogElement !== 'undefined' &&
  el instanceof HTMLDialogElement &&
  typeof el.showModal === 'function';

/** Open <dialog>s, in showModal() order (the last one is on top). */
const dialogStack = [];
/** Hoisted element -> where it came from. */
const hoisted = new Map();

/**
 * While an app <dialog> is open, everything outside it is inert and painted
 * below it. Move `el` (a toast, an iOS-wrapper modal) into the top-most open
 * dialog so it stays visible and usable; it goes back when that dialog closes.
 */
export function hoistAboveModals(el) {
  const host = dialogStack[dialogStack.length - 1];
  if (!el || !host || el.parentNode === host || el.contains(host)) return;
  if (!hoisted.has(el)) hoisted.set(el, { parent: el.parentNode, next: el.nextSibling });
  host.appendChild(el);
}

function restoreHoisted(el) {
  const origin = hoisted.get(el);
  if (!origin) return;
  hoisted.delete(el);
  if (!origin.parent?.isConnected) return;
  const next = origin.next && origin.next.parentNode === origin.parent ? origin.next : null;
  origin.parent.insertBefore(el, next);
}

/** Before `dialog` closes: hand its hoisted elements to the dialog below, or put them back. */
function releaseHoisted(dialog) {
  for (const el of [...hoisted.keys()]) {
    if (el.parentNode !== dialog) continue;
    const below = dialogStack.filter((d) => d !== dialog).pop();
    if (below) below.appendChild(el);
    else restoreHoisted(el);
  }
}

function showDialog(modal) {
  if (!modal.open) {
    try {
      modal.showModal();
    } catch {
      return; // not connected or open non-modally: leave it as a plain overlay
    }
  }
  if (!dialogStack.includes(modal)) dialogStack.push(modal);
  // Focus the dialog itself (it carries autofocus and tabindex=-1), not its
  // first control, so a search field doesn't pop the on-screen keyboard.
  if (document.activeElement !== modal) modal.focus({ preventScroll: true });
  if (!modal._dialogEventsBound) {
    modal._dialogEventsBound = true;
    // Escape is handled by the keydown listener below (which cancels the
    // native close request). Any other close request (e.g. Android back) is
    // routed through the same per-modal close so the animation still runs.
    modal.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeRegistered(modal.id);
    });
    // If the browser closed it anyway, finish our close so state stays right.
    // The event comes late: by then the modal may be open again.
    modal.addEventListener('close', () => {
      if (!modal.open && isModalShown(modal)) closeRegistered(modal.id);
    });
  }
}

function hideDialog(modal) {
  releaseHoisted(modal);
  const i = dialogStack.indexOf(modal);
  if (i !== -1) dialogStack.splice(i, 1);
  if (modal.open) modal.close(); // returns focus to the element that opened it
}

/** The motion.js key of a sheet or dialog on its way in, out or back. */
export const SURFACE_MOTION = 'surface';

/** Whether `modal` comes up from the bottom edge here, and so can be dragged down. */
export function slidesUp(modal) {
  return modal.dataset.surface !== 'dialog' && !isWide();
}

/** Move the card in or out, and the dimming of the page (the dialog's background) with it. */
function moveSurface(modal, card, isOpening) {
  const slides = slidesUp(modal);
  const shown = { transform: 'none', opacity: 1 };
  const away = slides
    ? { transform: `translateY(${modal.clientHeight - card.offsetTop}px)`, opacity: 1 }
    : { transform: 'translateY(6px) scale(0.985)', opacity: 0 };
  // A drag leaves the card where the finger let go.
  const dragged = card.style.transform ? { ...shown, transform: card.style.transform } : shown;
  const clear = { backgroundColor: 'transparent' };
  const dimmed = { backgroundColor: 'var(--shade)' };
  const options = { ms: slides ? MS.sheet : MS.dialog, key: SURFACE_MOTION };
  const moves = [
    play(card, isOpening ? [away, shown] : [dragged, away], options),
    play(modal, isOpening ? [clear, dimmed] : [dimmed, clear], options)
  ];
  card.style.transform = '';
  return Promise.all(moves);
}

/**
 * Give the page (or the dialog below) back at once: focus, taps and scrolling.
 * What is left of `modal` on the screen is only a picture that moves away.
 */
function stepAside(modal) {
  if (isDialog(modal)) hideDialog(modal);
  modal.inert = true;
  // Outside the top layer it would vanish behind the dialog below. A popover is
  // in the top layer too, without making the rest inert.
  if (dialogStack.length > 0 && modal.showPopover) {
    modal.popover = 'manual';
    modal.showPopover();
  }
}

function endStepAside(modal) {
  modal.inert = false;
  modal.removeAttribute('popover');
}

// The page is locked once per open modal, however often it is reopened while it closes.
function holdPage(modal) {
  if (modal._holdsPage) return;
  modal._holdsPage = true;
  lockBodyScroll();
}

function releasePage(modal) {
  if (!modal._holdsPage) return;
  modal._holdsPage = false;
  unlockBodyScroll();
}

export function openModalEl(modal, card) {
  if (!modal) return;
  const wasShown = isModalShown(modal);
  const isSurface = Boolean(modal.dataset.surface);
  clearTimeout(modal._closeTimer);
  modal._closeTimer = null;
  modal._isClosing = false;

  modal.classList.remove('hidden', 'backdrop-fade-out');
  modal.classList.add('flex');
  if (isSurface) {
    endStepAside(modal);
  } else {
    modal.classList.add('backdrop-fade-in');
    if (card) {
      card.classList.remove('modal-fade-out', 'modal-open-anim');
      void card.offsetWidth;
      card.classList.add('modal-open-anim');
    }
  }

  if (isDialog(modal)) showDialog(modal);
  else hoistAboveModals(modal);
  if (isSurface && !wasShown) moveSurface(modal, card, true);

  BiomechanicalStickAnimator.pushActiveRoot(modal);
  holdPage(modal);
}

function finishClosing(modal, onAfterClose) {
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  modal._isClosing = false;
  BiomechanicalStickAnimator.removeActiveRoot(modal);
  if (onAfterClose) onAfterClose();
}

/**
 * Close a sheet or dialog without moving it out, also while it still moves. For when
 * the page around it changes, so that nothing of it is left behind.
 */
export function closeModalAtOnce(modal, card) {
  if (modal.classList.contains('hidden')) return;
  stepAside(modal);
  releasePage(modal);
  stop(card, SURFACE_MOTION);
  stop(modal, SURFACE_MOTION);
  card.style.transform = '';
  endStepAside(modal);
  finishClosing(modal);
}

function closeSurface(modal, card, onAfterClose) {
  const closing = {};
  modal._isClosing = closing;
  stepAside(modal);
  releasePage(modal);
  moveSurface(modal, card, false).then(() => {
    // Reopened meanwhile, and maybe closing again.
    if (modal._isClosing !== closing) return;
    endStepAside(modal);
    finishClosing(modal, onAfterClose);
  });
}

export function closeModalEl(modal, card, onAfterClose = null) {
  if (!modal || modal.classList.contains('hidden') || modal._isClosing) return;
  if (modal.dataset.surface) {
    closeSurface(modal, card, onAfterClose);
    return;
  }
  modal._isClosing = true;

  modal.classList.remove('backdrop-fade-in');
  modal.classList.add('backdrop-fade-out');

  if (card) {
    card.classList.remove('modal-open-anim');
    void card.offsetWidth;
    card.classList.add('modal-fade-out');
  }

  modal._closeTimer = setTimeout(
    () => {
      modal.classList.remove('backdrop-fade-in', 'backdrop-fade-out');
      if (card) card.classList.remove('modal-open-anim', 'modal-fade-out');
      if (isDialog(modal)) hideDialog(modal);
      else restoreHoisted(modal);
      releasePage(modal);
      modal._closeTimer = null;
      finishClosing(modal, onAfterClose);
    },
    // With reduced motion the fade-out is instant (css/styles.css), so don't
    // keep a closed-looking modal around.
    reducedMotion() ? 0 : 240
  );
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
  share: 45,
  advanced: 50,
  setup: 60
};

const escapeEntries = [];
let escapeListenerBound = false;

function closeRegistered(modalId) {
  const entry = escapeEntries.find((e) => e.modalId === modalId);
  if (entry) entry.close();
}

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
        // Cancel the native close request, so the <dialog> closes animated.
        e.preventDefault();
        entry.close();
        return;
      }
    }
  });
}

/**
 * Close the modal when its backdrop (the element with `modalId` itself) is
 * clicked. A drag that begins on the card and ends outside it, such as a text
 * selection, also sends a click there, but doesn't count.
 */
export function bindBackdropClose(modalId, close) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  let pressed = null;
  modal.addEventListener('pointerdown', (e) => {
    pressed = e.target;
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal && pressed === modal) close();
  });
}
