// Drag a sheet down to close it, or pull it up out of a bar at the bottom. Buttons do the same.
import { holdCard, isModalShown, moveCard, slidesUp } from './modal-base.js';
import { pullForward } from './sheet-stack.js';

/** Movement in px before a press becomes a drag. */
const DRAG_START = 6;
/** The speed of a drag is that of its last moments, in ms. */
const SPEED_WINDOW = 100;
/** A sheet pulled up less than this goes back, in px. */
const PULL_OPENS = 40;
/** For this long after a pull a click may still belong to it, in ms. */
const PULL_CLICK = 100;
/** Faster than this is a flick, in px per ms. */
const FLICK = 0.5;

/**
 * Whether a sheet let go here closes: after a third of its height, or a flick.
 * @param {object} drag
 * @param {number} drag.dy px below its place
 * @param {number} drag.height px
 * @param {number} drag.velocity px per ms, down is positive
 */
export function shouldDismiss({ dy, height, velocity }) {
  return dy >= height / 3 || (velocity > FLICK && dy > 24);
}

// How far down the sheet is right now, also while it is still coming up.
function currentOffset(card) {
  const { transform } = window.getComputedStyle(card);
  return transform.startsWith('matrix') ? new DOMMatrixReadOnly(transform).m42 : 0;
}

/** Let the sheet slide from where the finger let go to its place. */
function putInPlace(card) {
  const from = card.style.transform;
  card.style.transform = '';
  if (from) moveCard(card, [{ transform: from }, { transform: 'none' }]);
}

/**
 * Move `card` with the pointer that pressed with `down`, until that is let go.
 * @param {PointerEvent} down
 * @param {object} deps
 * @param {HTMLElement} deps.card
 * @param {(moved: { x: number, y: number }) => boolean} deps.isDrag
 * @param {() => number} deps.begin a drag begins; returns how far down the card is
 * @param {() => boolean} deps.isGone the sheet was closed another way
 * @param {(dy: number) => void} [deps.moved]
 * @param {(end: { dy: number, velocity: number }) => void} deps.letGo
 * @param {() => void} deps.cancelled
 * @returns {() => void} cancels it
 */
function followPointer(down, { card, isDrag, begin, isGone, moved, letGo, cancelled }) {
  let origin = null; // pointer height at which the sheet is in place; set once this is a drag
  let dy = 0;
  let recent = [];

  const follow = (event) => {
    if (origin === null) {
      const y = event.clientY - down.clientY;
      if (!isDrag({ x: event.clientX - down.clientX, y })) return;
      origin = down.clientY + Math.sign(y) * DRAG_START - begin();
      holdCard(card);
    }
    dy = Math.max(0, event.clientY - origin);
    card.style.transform = `translateY(${dy}px)`;
    moved?.(dy);
    recent = recent.filter(({ time }) => event.timeStamp - time <= SPEED_WINDOW);
    recent.push({ y: event.clientY, time: event.timeStamp });
  };
  const velocity = () => {
    const [first, last] = [recent[0], recent.at(-1)];
    return last.time > first.time ? (last.y - first.y) / (last.time - first.time) : 0;
  };
  const isOver = () => origin !== null && isGone();

  const move = (event) => {
    if (event.pointerId !== down.pointerId) return;
    if (isOver()) {
      end(); // and moving out already
    } else if (event.pointerType === 'mouse' && event.buttons === 0) {
      cancel(); // let go outside the window
    } else {
      follow(event);
    }
  };
  const up = (event) => {
    if (event.pointerId !== down.pointerId) return;
    end();
    if (origin === null || isGone()) return;
    follow(event);
    letGo({ dy, velocity: velocity() });
  };
  const lost = (event) => {
    if (event.pointerId === down.pointerId) cancel();
  };
  const cancel = () => {
    end();
    if (origin !== null && !isGone()) cancelled();
  };
  const listeners = { pointermove: move, pointerup: up, pointercancel: lost };
  const end = () => {
    for (const [type, listener] of Object.entries(listeners)) {
      document.removeEventListener(type, listener);
    }
  };
  for (const [type, listener] of Object.entries(listeners)) {
    document.addEventListener(type, listener);
  }
  return cancel;
}

/**
 * Let the sheet `card` in `modal` be dragged down by `handle`. The content below
 * the header scrolls as usual.
 * @param {object} deps
 * @param {HTMLElement} deps.modal
 * @param {HTMLElement} deps.card
 * @param {HTMLElement} deps.handle its buttons and fields don't start a drag
 * @param {() => void} deps.close closes the modal; goes on from where the finger let go
 * @param {() => boolean} [deps.canDrag] false while the handle scrolls instead
 */
export function bindSheetDrag({ modal, card, handle, close, canDrag = () => true }) {
  let cancelDrag = null;

  handle.addEventListener('pointerdown', (down) => {
    if (!down.isPrimary || down.button !== 0 || down.target.closest('button, input, a')) return;
    if (!slidesUp(modal) || !canDrag()) return;
    cancelDrag?.();
    let dy = 0;

    // A sheet goes on below the window; only what is seen of it counts.
    const seenHeight = () => {
      const hidden = card.getBoundingClientRect().bottom - dy - window.innerHeight;
      return card.offsetHeight - Math.max(0, hidden);
    };
    const putBack = () => {
      putInPlace(card);
      pullForward(modal, 0, { still: false });
    };
    cancelDrag = followPointer(down, {
      card,
      isDrag: ({ y }) => Math.abs(y) >= DRAG_START,
      begin: () => currentOffset(card),
      isGone: () => !isModalShown(modal),
      moved: (now) => {
        dy = now;
        pullForward(modal, dy / seenHeight(), { still: true });
      },
      letGo: ({ velocity }) => {
        if (shouldDismiss({ dy, height: seenHeight(), velocity })) close();
        else putBack();
      },
      cancelled: putBack
    });
  });
}

/**
 * Let a sheet that fills the screen be pulled up by `handle`, a bar at the bottom. It is open
 * as soon as it is seen, and closes again when it was pulled up too little.
 * @param {object} deps
 * @param {HTMLElement} deps.modal
 * @param {HTMLElement} deps.card
 * @param {HTMLElement} deps.handle its buttons can start a pull as well, and still be tapped
 * @param {() => void} deps.open
 * @param {() => void} deps.close goes on from where the finger let go
 */
export function bindSheetPull({ modal, card, handle, open, close }) {
  let cancelPull = null;
  let wasPulled = false;
  let forgetting = null;
  const forgetPull = () => {
    clearTimeout(forgetting);
    forgetting = setTimeout(() => (wasPulled = false), PULL_CLICK);
  };
  document.addEventListener('pointerup', forgetPull);
  document.addEventListener('pointercancel', forgetPull);

  handle.addEventListener('pointerdown', (down) => {
    if (!down.isPrimary || down.button !== 0) return;
    cancelPull?.();
    clearTimeout(forgetting);
    wasPulled = false;
    let start = 0;
    cancelPull = followPointer(down, {
      card,
      isDrag: ({ x, y }) => y <= -DRAG_START && -y > Math.abs(x),
      begin: () => {
        const isClosed = modal.classList.contains('hidden');
        start = isClosed ? window.innerHeight : currentOffset(card);
        wasPulled = true;
        open();
        return start;
      },
      isGone: () => !isModalShown(modal),
      letGo: ({ dy, velocity }) => {
        if (start - dy > PULL_OPENS && velocity < FLICK) putInPlace(card);
        else close();
      },
      cancelled: close
    });
  });

  // A mouse that is let go over the button it pressed clicks it. `detail` is 0 for the keyboard.
  handle.addEventListener(
    'click',
    (event) => {
      if (!wasPulled || event.detail === 0) return;
      wasPulled = false;
      event.stopPropagation();
    },
    { capture: true }
  );
}
