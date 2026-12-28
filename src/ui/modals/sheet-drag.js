// Drag a sheet down by its header to close it. The Close button does the same.
import { play, stop } from '../motion.js';
import { isModalShown, slidesUp, SURFACE_MOTION } from './modal-base.js';
import { pullForward } from './sheet-stack.js';

/** Movement in px before a press becomes a drag. */
const DRAG_START = 6;
/** The speed of a drag is that of its last moments, in ms. */
const SPEED_WINDOW = 100;

/**
 * Whether a sheet let go here closes: after a third of its height, or a flick.
 * @param {object} drag
 * @param {number} drag.dy px below its place
 * @param {number} drag.height px
 * @param {number} drag.velocity px per ms, down is positive
 */
export function shouldDismiss({ dy, height, velocity }) {
  return dy >= height / 3 || (velocity > 0.5 && dy > 24);
}

// How far down the sheet is right now, also while it is still coming up.
function currentOffset(card) {
  const { transform } = window.getComputedStyle(card);
  return transform.startsWith('matrix') ? new DOMMatrixReadOnly(transform).m42 : 0;
}

/**
 * Let the sheet `card` in `modal` be dragged down by `handle`. The content below
 * the header scrolls as usual.
 * @param {object} deps
 * @param {HTMLElement} deps.modal
 * @param {HTMLElement} deps.card
 * @param {HTMLElement} deps.handle its buttons and fields don't start a drag
 * @param {() => void} deps.close closes the modal; goes on from where the finger let go
 */
export function bindSheetDrag({ modal, card, handle, close }) {
  let endGesture = null;

  handle.addEventListener('pointerdown', (down) => {
    if (!down.isPrimary || down.button !== 0 || down.target.closest('button, input, a')) return;
    if (!slidesUp(modal)) return;
    endGesture?.();
    let origin = null; // pointer height at which the sheet is in place; set once this is a drag
    let dy = 0;
    let recent = [];

    // A sheet goes on below the window; only what is seen of it counts.
    const seenHeight = () => {
      const hidden = card.getBoundingClientRect().bottom - dy - window.innerHeight;
      return card.offsetHeight - Math.max(0, hidden);
    };
    const follow = (event) => {
      if (origin === null) {
        const moved = event.clientY - down.clientY;
        if (Math.abs(moved) < DRAG_START) return;
        origin = down.clientY + Math.sign(moved) * DRAG_START - currentOffset(card);
        stop(card, SURFACE_MOTION);
      }
      dy = Math.max(0, event.clientY - origin);
      card.style.transform = `translateY(${dy}px)`;
      pullForward(modal, dy / seenHeight(), { still: true });
      recent = recent.filter(({ time }) => event.timeStamp - time <= SPEED_WINDOW);
      recent.push({ y: event.clientY, time: event.timeStamp });
    };
    const velocity = () => {
      const [first, last] = [recent[0], recent.at(-1)];
      return last.time > first.time ? (last.y - first.y) / (last.time - first.time) : 0;
    };
    const putBack = () => {
      end();
      const from = card.style.transform;
      card.style.transform = '';
      if (!from || !isModalShown(modal)) return;
      play(card, [{ transform: from }, { transform: 'none' }], { key: SURFACE_MOTION });
      pullForward(modal, 0, { still: false });
    };

    const move = (event) => {
      if (event.pointerId !== down.pointerId) return;
      if (!isModalShown(modal)) {
        end(); // closed another way, and moving out already
      } else if (event.pointerType === 'mouse' && event.buttons === 0) {
        putBack(); // let go outside the window
      } else {
        follow(event);
      }
    };
    const up = (event) => {
      if (event.pointerId !== down.pointerId) return;
      end();
      if (origin === null || !isModalShown(modal)) return;
      follow(event);
      if (shouldDismiss({ dy, height: seenHeight(), velocity: velocity() })) close();
      else putBack();
    };
    const cancel = (event) => {
      if (event.pointerId === down.pointerId) putBack();
    };
    const listeners = { pointermove: move, pointerup: up, pointercancel: cancel };
    const end = () => {
      for (const [type, listener] of Object.entries(listeners)) {
        document.removeEventListener(type, listener);
      }
      endGesture = null;
    };
    for (const [type, listener] of Object.entries(listeners)) {
      document.addEventListener(type, listener);
    }
    endGesture = putBack;
  });
}
