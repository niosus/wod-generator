// Shared modal lifecycle: open/close animations, body scroll lock with an
// open-modal counter, and one Escape listener that closes the top-most modal.
//
// The app's modals are native <dialog>s opened with showModal(): top layer,
// inert page, role and name for assistive tech, and focus returns to the
// opener on close(). With data-surface="sheet | full | dialog" they are sheets
// on a phone and dialogs on a wide screen (css/styles.css) and move with
// motion.js. They stop being modal as soon as they start to close, so the page
// takes the next tap while they are still on their way out. On a phone a sheet
// over a sheet stacks (sheet-stack.js). With data-wide="panel" a wide screen
// shows it beside Setup instead, opened with show(): the page is inert, Setup is not
// (side-panel.js). reshape-modals.js fits what is open to a window that gets wide or narrow.
//
// The iOS wrapper reaches openModalEl/closeModalEl through UI._openModalEl and
// UI._closeModalEl for its own modals. Those have no data-surface and are not
// dialogs: they fade by CSS classes, and are hoisted into the top-most open
// dialog while one is open, so they stay on top and usable.
import { BiomechanicalStickAnimator } from '../../core/index.js';
import { MS, play, reducedMotion, stop } from '../motion.js';
import { isWide } from '../wide-screen.js';
import { arrangeSheets, stacksOn } from './sheet-stack.js';
import { getOpenPanel, isPanel, overPanel, setPanel } from './side-panel.js';

let activeModalCount = 0;
let lockedScrollY = 0;
let touchPage = false;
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
  // A phone moves the page to show a text field above its keyboard.
  if (touchPage && document.activeElement?.matches('input, textarea')) return;
  putPageBack();
}

function putPageBack() {
  if (Math.abs(window.scrollY - lockedScrollY) > 0.5) {
    window.scrollTo({ top: lockedScrollY, behavior: 'instant' });
  }
}

/** Write down where the window is in the page: the sheets are placed there (css/styles.css). */
function markWindowTop() {
  const root = document.documentElement;
  root.style.setProperty('--window-top', `${Math.max(0, window.scrollY)}px`);
  // How much of the page is below the window. A sheet on its way out must not make the page
  // longer, which can be scrolled again by then.
  const below = document.body.getBoundingClientRect().bottom - window.innerHeight;
  root.style.setProperty('--page-below', `${Math.max(0, below)}px`);
}

/**
 * Stop the page behind a modal from scrolling.
 * @param {object} [options]
 * @param {boolean} [options.pin] on a touch screen, also take the page out of the scrolling
 *   document: the surest way to hold it there. Not for our sheets, which are part of it,
 *   so that Safari draws them under its toolbar: it cuts off everything in a fixed element
 *   at the edge of the window.
 */
export function lockBodyScroll({ pin = true } = {}) {
  activeModalCount++;
  if (activeModalCount > 1) return;
  lockedScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
  const { body, documentElement: root } = document;
  touchPage = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  pinnedBody = touchPage && pin;
  if (pinnedBody) {
    body.style.position = 'fixed';
    body.style.top = `-${lockedScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
  } else {
    // With a mouse, hiding the overflow would make the scroll bar vanish and come
    // back, so leave the page's styles alone and stop the scrolling itself.
    document.addEventListener('wheel', blockPageWheel, { passive: false });
    window.addEventListener('scroll', holdPageScroll);
    window.visualViewport?.addEventListener('resize', holdPageScroll); // the keyboard has gone
    // What gets the focus in a sheet is not under the page's bars.
    root.style.scrollPadding = '0';
  }
  if (touchPage) root.style.overflow = 'hidden';
  markWindowTop();
}

export function unlockBodyScroll() {
  activeModalCount = Math.max(0, activeModalCount - 1);
  if (activeModalCount > 0) return;
  const { body, documentElement: root } = document;
  document.removeEventListener('wheel', blockPageWheel);
  window.removeEventListener('scroll', holdPageScroll);
  window.visualViewport?.removeEventListener('resize', holdPageScroll);
  root.style.overflow = '';
  root.style.scrollPadding = '';
  for (const name of ['position', 'top', 'left', 'right', 'width', 'overflow']) {
    body.style[name] = '';
  }
  if (touchPage) putPageBack();
  markWindowTop(); // for a sheet that is still on its way out
  touchPage = false;
  lockedScrollY = 0;
}

const isDialog = (el) =>
  typeof HTMLDialogElement !== 'undefined' &&
  el instanceof HTMLDialogElement &&
  typeof el.showModal === 'function';

/** Open modal <dialog>s, in showModal() order (the last one is on top). */
export const dialogStack = [];
/** Hoisted element -> where it came from. */
const hoisted = new Map();

/**
 * While a modal <dialog> is open, everything outside it is inert and painted
 * below it. Move `el` (a toast, an iOS-wrapper modal) into the top-most one so
 * it stays visible and usable; it goes back when that dialog closes. The panel
 * is not modal, so over it `el` can stay where it is, until the panel becomes a sheet.
 */
export function hoistAboveModals(el) {
  const host = dialogStack[dialogStack.length - 1];
  if (el && !host && getOpenPanel()) overPanel.add(el);
  if (!el || !host || el.parentNode === host || el.contains(host)) return;
  if (!hoisted.has(el)) hoisted.set(el, { parent: el.parentNode, next: el.nextSibling });
  host.appendChild(el);
}

function restoreHoisted(el) {
  const origin = hoisted.get(el);
  if (!origin) return;
  hoisted.delete(el);
  if (getOpenPanel()) overPanel.add(el);
  if (!origin.parent?.isConnected) return;
  const next = origin.next && origin.next.parentNode === origin.parent ? origin.next : null;
  origin.parent.insertBefore(el, next);
}

/** Before `dialog` closes: hand its hoisted elements to the dialog below, or put them back. */
export function releaseHoisted(dialog) {
  for (const el of [...hoisted.keys()]) {
    if (el.parentNode !== dialog) continue;
    const below = dialogStack.filter((d) => d !== dialog).pop();
    if (below) below.appendChild(el);
    else restoreHoisted(el);
  }
}

export function showDialog(modal) {
  const asPanel = isPanel(modal);
  if (!modal.open) {
    try {
      if (asPanel) modal.show();
      else modal.showModal();
    } catch {
      return; // not connected or open non-modally: leave it as a plain overlay
    }
  }
  if (asPanel) setPanel(modal);
  else if (!dialogStack.includes(modal)) dialogStack.push(modal);
  // Focus the dialog itself (it carries autofocus and tabindex=-1), not its
  // first control, so a search field doesn't pop the on-screen keyboard.
  if (document.activeElement !== modal) modal.focus({ preventScroll: true });
  // showModal() may scroll the window to the dialog. A pinned page has nothing to scroll,
  // and a sheet over it would stay that much too high.
  if (pinnedBody) window.scrollTo({ top: 0, behavior: 'instant' });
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
  modal._wasOver = dialogStack[dialogStack.indexOf(modal) - 1];
  if (modal === getOpenPanel()) setPanel(null);
  const i = dialogStack.indexOf(modal);
  if (i !== -1) dialogStack.splice(i, 1);
  if (modal.open) modal.close(); // returns focus to the element that opened it
  arrangeSheets(dialogStack);
}

/** The motion.js key of a sheet or dialog on its way in, out or back. */
export const SURFACE_MOTION = 'surface';

/** Whether `modal` comes up from the bottom edge here, and so can be dragged down. */
export function slidesUp(modal) {
  const { surface, wide } = modal.dataset;
  return surface !== 'dialog' && (!isWide() || wide === 'full');
}

/** Which movement of a card is the last one. */
const lastMove = new WeakMap();

/** A finger moves the card now. `data-moving` is for CSS. */
export function holdCard(card) {
  lastMove.delete(card);
  card.dataset.moving = '';
  stop(card, SURFACE_MOTION);
}

/** Move the card itself. Resolves when it is there, or when something else moves it. */
export async function moveCard(card, keyframes, ms) {
  const move = {};
  lastMove.set(card, move);
  card.dataset.moving = '';
  await play(card, keyframes, { ms, key: SURFACE_MOTION });
  if (lastMove.get(card) === move) delete card.dataset.moving;
}

const isEdge = (el) => el.classList.contains('page-edge');

/**
 * Put a strip at the top edge of the screen, in the color of what is there
 * (css/styles.css): the card where it fills the screen, else the dimmed page. It doesn't fade
 * with the rest: Safari takes its color once, as soon as it is there. The bottom edge has
 * none: everything goes on below the window there.
 */
export function prepareEdge(modal, card) {
  const { surface } = modal.dataset;
  // One that opens is not in the stack yet.
  const at = dialogStack.indexOf(modal);
  const below = at === -1 ? dialogStack.at(-1) : dialogStack[at - 1];
  // Over another dialog, what is dimmed is what that one shows at the edge. A sheet over a
  // sheet dims nothing there.
  const behind = below?.style.getPropertyValue('--edge-top') || 'var(--page)';
  let color = `color-mix(in srgb, ${behind}, #000 var(--shade-amount))`;
  if (stacksOn(modal, below)) color = behind;
  if (surface === 'full') color = 'var(--page)';
  modal.style.setProperty('--edge-top', color);

  const parent = surface === 'full' ? card : modal;
  if ([...parent.children].some(isEdge)) return;
  const edge = document.createElement('div');
  edge.className = 'page-edge';
  edge.setAttribute('aria-hidden', 'true');
  parent.prepend(edge);
}

/** Whether `modal` covers all of the page here, so that there is nothing to dim. */
const coversPage = (modal) => modal.dataset.surface === 'full' && slidesUp(modal);

/** Move the card in or out, and the dimming of the page (the dialog's background) with it. */
function moveSurface(modal, card, isOpening) {
  const shown = { transform: 'none', opacity: 1 };
  let away = { transform: 'translateY(6px) scale(0.985)', opacity: 0 };
  let ms = MS.dialog;
  if (slidesUp(modal)) {
    away = { transform: `translateY(${modal.clientHeight - card.offsetTop}px)`, opacity: 1 };
    ms = MS.sheet;
  } else if (isPanel(modal)) {
    away = { transform: 'translateX(-104%)', opacity: 1 }; // with its shadow
    ms = MS.sheet;
  }
  // A drag leaves the card where the finger let go.
  const dragged = card.style.transform ? { ...shown, transform: card.style.transform } : shown;
  const clear = { backgroundColor: 'transparent' };
  const moves = [moveCard(card, isOpening ? [away, shown] : [dragged, away], ms)];
  if (!coversPage(modal)) {
    const dimmed = modal.hasAttribute('data-stacked') ? clear : { backgroundColor: 'var(--shade)' };
    moves.push(
      play(modal, isOpening ? [clear, dimmed] : [dimmed, clear], { ms, key: SURFACE_MOTION })
    );
  }
  card.style.transform = '';
  return Promise.all(moves);
}

/** Surfaces on their way out. The page may scroll again, but they stay in the window. */
export const steppingAside = new Set();

function followWindow() {
  if (activeModalCount === 0) markWindowTop(); // else the page is held
}

/** What was over `modal` and still moves out stays over it. */
function raiseOver(modal) {
  for (const other of steppingAside) {
    if (other._wasOver !== modal) continue;
    other.hidePopover();
    other.showPopover();
    raiseOver(other);
  }
}

/**
 * Give the page (or the dialog below) back at once: focus, taps and scrolling.
 * What is left of `modal` on the screen is only a picture that moves away.
 */
function stepAside(modal) {
  const isUnder = dialogStack.includes(modal) && dialogStack.at(-1) !== modal;
  if (isDialog(modal)) hideDialog(modal);
  modal.inert = true;
  // Outside the top layer it would vanish behind the dialog below, and move with a page
  // that is pinned. A popover is in the top layer too, without making the rest inert.
  // The panel goes back under Setup, and one under an open dialog stays there, so they are
  // not in the top layer.
  if (modal.showPopover && !isPanel(modal) && !isUnder) {
    modal.popover = 'manual';
    modal.showPopover();
    raiseOver(modal);
  }
  steppingAside.add(modal);
  window.addEventListener('scroll', followWindow);
}

function endStepAside(modal) {
  steppingAside.delete(modal);
  if (steppingAside.size === 0) window.removeEventListener('scroll', followWindow);
  modal.inert = false;
  modal.removeAttribute('popover');
}

// The page is locked once per open modal, however often it is reopened while it closes.
function holdPage(modal) {
  if (modal._holdsPage) return;
  modal._holdsPage = true;
  lockBodyScroll({ pin: !modal.dataset.surface });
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
    prepareEdge(modal, card);
  } else {
    modal.classList.add('backdrop-fade-in');
    if (card) {
      card.classList.remove('modal-fade-out', 'modal-open-anim');
      void card.offsetWidth;
      card.classList.add('modal-open-anim');
    }
  }

  holdPage(modal); // before it shows: a sheet is placed where the page is held
  if (isDialog(modal)) {
    showDialog(modal);
    arrangeSheets(dialogStack);
  } else {
    hoistAboveModals(modal);
  }
  if (isSurface && !wasShown) moveSurface(modal, card, true);

  BiomechanicalStickAnimator.pushActiveRoot(modal);
}

function finishClosing(modal, onAfterClose) {
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  modal._isClosing = false;
  modal.removeAttribute('data-stacked'); // kept until here, for its colors on the way out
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
  // The figures of the page move again, and those of a new workout are drawn.
  BiomechanicalStickAnimator.removeActiveRoot(modal);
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
// The modals of the page and how each is closed: for Escape, and to close them all.
// Escape: one window listener closes the dialog on top, or the shown modal with the
// lowest priority number. The timer-reset <dialog> catches Escape earlier, in the capture phase.
// ---------------------------------------------------------------------------

/** Escape priority of each modal. Lower closes first, but the dialog on top before all. */
export const ESCAPE_PRIORITY = {
  timerFocus: 10,
  movementDemo: 20,
  scale: 30,
  benchmarks: 40,
  share: 45,
  advanced: 50,
  equipment: 55,
  setup: 60,
  sidebar: 70
};

const escapeEntries = [];
let escapeListenerBound = false;

function closeRegistered(modalId) {
  const entry = escapeEntries.find((e) => e.modalId === modalId);
  if (entry) entry.close();
}

/**
 * Call `close()` on Escape while the modal with id `modalId` is the open dialog on top, or,
 * without one, while it is shown and no modal with a lower `priority` is.
 * @param {string} modalId
 * @param {number} priority from ESCAPE_PRIORITY
 * @param {() => void} close
 * @param {() => boolean} [isShown] only for what is part of the page and no modal, such as
 *   the sidebar: closeAllModals() leaves it open
 */
export function registerEscapeClose(modalId, priority, close, isShown) {
  escapeEntries.push({ modalId, priority, close, isShown });
  escapeEntries.sort((a, b) => a.priority - b.priority);
  if (escapeListenerBound || typeof window === 'undefined') return;
  escapeListenerBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const top = dialogStack.at(-1)?.id;
    const entry =
      escapeEntries.find(({ modalId }) => modalId === top) ??
      escapeEntries.find(({ modalId, isShown }) =>
        isShown ? isShown() : isModalShown(document.getElementById(modalId))
      );
    if (!entry) return;
    // Cancel the native close request, so the <dialog> closes animated.
    e.preventDefault();
    entry.close();
  });
}

/** Close every modal that is shown. The timer-reset question is not one: it needs its answer. */
export function closeAllModals() {
  for (const { modalId, close, isShown } of escapeEntries) {
    if (!isShown && isModalShown(document.getElementById(modalId))) close();
  }
}

/**
 * Close the modal when its backdrop (the element with `modalId` itself, or the dimmed
 * strip at the top of the screen) is clicked. A drag that begins on the card and ends outside
 * it, such as a text selection, also sends a click there, but doesn't count.
 */
export function bindBackdropClose(modalId, close) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  const isBackdrop = (el) => el === modal || (el?.parentElement === modal && isEdge(el));
  let pressed = null;
  modal.addEventListener('pointerdown', (e) => {
    pressed = e.target;
  });
  modal.addEventListener('click', (e) => {
    if (isBackdrop(e.target) && isBackdrop(pressed)) close();
  });
}
