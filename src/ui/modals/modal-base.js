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
// shows it beside Setup instead, opened with show(): the page is inert, Setup is not.
//
// The iOS wrapper reaches openModalEl/closeModalEl through UI._openModalEl and
// UI._closeModalEl for its own modals. Those have no data-surface and are not
// dialogs: they fade by CSS classes, and are hoisted into the top-most open
// dialog while one is open, so they stay on top and usable.
import { BiomechanicalStickAnimator } from '../../core/index.js';
import { giveFocus } from '../focus.js';
import { MS, play, reducedMotion, stop } from '../motion.js';
import { isWide } from '../wide-screen.js';
import { arrangeSheets, stacksOn } from './sheet-stack.js';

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
  document.documentElement.style.setProperty('--window-top', `${Math.max(0, window.scrollY)}px`);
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
const dialogStack = [];
/** The open panel beside Setup. It lies under all of them. */
let openPanel = null;
/** What the panel lies over. */
const BEHIND_PANEL = '.page-content, #appHeader';

/** Whether `modal` is shown as a panel beside Setup here. */
const isPanel = (modal) => modal.dataset.wide === 'panel' && isWide();
/** Hoisted element -> where it came from. */
const hoisted = new Map();
/** What is shown over the panel without being hoisted. */
const overPanel = new Set();

/**
 * While a modal <dialog> is open, everything outside it is inert and painted
 * below it. Move `el` (a toast, an iOS-wrapper modal) into the top-most one so
 * it stays visible and usable; it goes back when that dialog closes. The panel
 * is not modal, so over it `el` can stay where it is, until the panel becomes a sheet.
 */
export function hoistAboveModals(el) {
  const host = dialogStack[dialogStack.length - 1];
  if (el && !host && openPanel) overPanel.add(el);
  if (!el || !host || el.parentNode === host || el.contains(host)) return;
  if (!hoisted.has(el)) hoisted.set(el, { parent: el.parentNode, next: el.nextSibling });
  host.appendChild(el);
}

function restoreHoisted(el) {
  const origin = hoisted.get(el);
  if (!origin) return;
  hoisted.delete(el);
  if (openPanel) overPanel.add(el);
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

function setPanel(modal) {
  openPanel = modal;
  overPanel.clear();
  for (const el of document.querySelectorAll(BEHIND_PANEL)) el.inert = Boolean(modal);
}

function showDialog(modal) {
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
  if (modal === openPanel) setPanel(null);
  const i = dialogStack.indexOf(modal);
  if (i !== -1) dialogStack.splice(i, 1);
  if (modal.open) modal.close(); // returns focus to the element that opened it
  arrangeSheets(dialogStack);
}

/** The motion.js key of a sheet or dialog on its way in, out or back. */
export const SURFACE_MOTION = 'surface';

/** Whether `modal` comes up from the bottom edge here, and so can be dragged down. */
export function slidesUp(modal) {
  return modal.dataset.surface !== 'dialog' && !isWide();
}

const isEdge = (el) => el.classList.contains('page-edge');

/**
 * Put strips at the top and bottom edge of the screen, in the color of what is there
 * (css/styles.css): the card where it fills the screen, else the dimmed page. A sheet has
 * none at the bottom, where it goes on below the window. The strips don't fade with the
 * rest: Safari takes their color once, as soon as they are there.
 */
function prepareEdges(modal, card) {
  const { surface } = modal.dataset;
  // One that opens is not in the stack yet.
  const at = dialogStack.indexOf(modal);
  const below = at === -1 ? dialogStack.at(-1) : dialogStack[at - 1];
  const parent = surface === 'full' ? card : modal;
  const has = [...parent.children].filter(isEdge).map((el) => el.dataset.edge);
  for (const side of ['top', 'bottom']) {
    // Over another dialog, what is dimmed is what that one shows at this edge. A sheet
    // over a sheet dims nothing there.
    const behind = below?.style.getPropertyValue(`--edge-${side}`) || 'var(--page)';
    let color = `color-mix(in srgb, ${behind}, #000 var(--shade-amount))`;
    if (stacksOn(modal, below)) color = behind;
    if (surface === 'full') color = 'var(--card)';
    const isSheetEnd = surface === 'sheet' && side === 'bottom';
    if (isSheetEnd) color = 'var(--sheet)';
    modal.style.setProperty(`--edge-${side}`, color);
    if (isSheetEnd || has.includes(side)) continue;
    const edge = document.createElement('div');
    edge.className = 'page-edge';
    edge.dataset.edge = side;
    edge.setAttribute('aria-hidden', 'true');
    parent.prepend(edge);
  }
}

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
  const dimmed = modal.hasAttribute('data-stacked') ? clear : { backgroundColor: 'var(--shade)' };
  const options = { ms, key: SURFACE_MOTION };
  const moves = [
    play(card, isOpening ? [away, shown] : [dragged, away], options),
    play(modal, isOpening ? [clear, dimmed] : [dimmed, clear], options)
  ];
  card.style.transform = '';
  return Promise.all(moves);
}

/** Surfaces on their way out. The page may scroll again, but they stay in the window. */
const steppingAside = new Set();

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
  if (isDialog(modal)) hideDialog(modal);
  modal.inert = true;
  // Outside the top layer it would vanish behind the dialog below, and move with a page
  // that is pinned. A popover is in the top layer too, without making the rest inert.
  // The panel goes back under Setup, so it stays out of the top layer.
  if (modal.showPopover && !isPanel(modal)) {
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
    prepareEdges(modal, card);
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
  moveSurface(modal, card, false).then(() => {
    // Reopened meanwhile, and maybe closing again.
    if (modal._isClosing !== closing) return;
    endStepAside(modal);
    finishClosing(modal, onAfterClose);
  });
}

/**
 * Give every open dialog the shape it has in this window, without moving there. Call it when
 * the window has become wide or narrow. A panel is not modal and a sheet is, so such a dialog
 * is closed and opened again, and so is what is over it, to stay over it.
 */
export function reshapeModals() {
  for (const modal of [...steppingAside, ...dialogStack, openPanel].filter(Boolean)) {
    stop(modal, SURFACE_MOTION); // one on its way out is done with that
    stop(modal.querySelector('.surface'), SURFACE_MOTION);
  }
  const first = openPanel ? 0 : dialogStack.findIndex(isPanel);
  if (first !== -1) {
    const focused = document.activeElement;
    const reopened = dialogStack.splice(first);
    if (openPanel) reopened.unshift(openPanel);
    const shownOver = [...overPanel];
    setPanel(null);
    // Each gives the focus back to what opened it, and has to find it there again.
    const openers = new Map();
    for (const modal of [...reopened].reverse()) {
      modal.close();
      openers.set(modal, document.activeElement);
    }
    for (const modal of reopened) {
      openers.get(modal)?.focus({ preventScroll: true });
      showDialog(modal);
    }
    if (focused) giveFocus(focused);
    if (openPanel) releaseHoisted(openPanel);
    else for (const el of shownOver) hoistAboveModals(el);
  }
  for (const modal of dialogStack) {
    if (modal.dataset.surface) prepareEdges(modal, modal.querySelector('.surface'));
  }
  arrangeSheets(dialogStack, { still: true });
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
 * Close the modal when its backdrop (the element with `modalId` itself, or a dimmed strip
 * at the edge of the screen) is clicked. A drag that begins on the card and ends outside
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
