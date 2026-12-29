// Sheets over sheets on a phone, as in iOS. The lower one stays open, steps back and
// shows its top edge above the upper one. This module says which cards are behind and
// where they go. css/styles.css ("Sheets over sheets") moves and darkens them:
//   data-stacked  on a dialog: its sheet lies over another one
//   data-back     on a card: another sheet lies over it. --back says how far it has
//                 stepped back, from 0 to 1, --back-y and --back-by where that leads
//   data-still    on such a card: it is there at once, without moving
import { isWide } from '../wide-screen.js';

/** How much of the lower sheet is seen above the upper one, in px. Also in the CSS. */
const PEEK = 10;
/** How much narrower the lower one gets on each side, in px. */
const SIDE = 16;

/** The open dialogs, from the lowest to the top one. */
let stack = [];
const above = (modal) => stack[stack.indexOf(modal) + 1];
const below = (modal) => stack[stack.indexOf(modal) - 1];
const cardOf = (modal) => modal.querySelector('.surface');

/** Whether `upper` is a sheet that stacks on the sheet `lower`. Others only cover it. */
export const stacksOn = (upper, lower) =>
  !isWide() && upper?.dataset.surface === 'sheet' && lower?.dataset.surface === 'sheet';

const stepsBack = (modal) => stacksOn(above(modal), modal);

/** Tell the card of `modal` where it goes under the sheet above it. */
function measure(modal, { still }) {
  const [card, upperCard] = [cardOf(modal), cardOf(above(modal))];
  // Both stand on the bottom edge, so their heights say where their tops are. Computed,
  // they are exact and don't change while the cards move.
  const height = (el) => Number.parseFloat(window.getComputedStyle(el).height);
  const y = height(card) - height(upperCard) - PEEK;
  // A sheet that is higher than the upper one stays where it is, and only gets darker.
  const [toY, by] = y < 0.5 ? [y, (2 * SIDE) / card.offsetWidth] : [0, 0];
  const place = { '--back-y': `${toY}px`, '--back-by': `${by}` };
  const isThere = ([name, value]) => card.style.getPropertyValue(name) === value;
  if (Object.entries(place).every(isThere)) return;
  card.toggleAttribute('data-still', still);
  for (const [name, value] of Object.entries(place)) card.style.setProperty(name, value);
}

const measureAll = (options) => {
  for (const modal of stack.filter(stepsBack)) measure(modal, options);
};

// The content of a sheet can get higher or lower.
const sizes =
  typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(() => measureAll({ still: false }));

function comeForward(card) {
  card?.removeAttribute('data-still');
  card?.removeAttribute('data-back');
  for (const name of ['--back', '--back-y', '--back-by']) card?.style.removeProperty(name);
}

/**
 * Put every sheet in its place, after one was opened or closed or the window has changed.
 * @param {HTMLDialogElement[]} dialogs the open ones, from the lowest to the top one
 * @param {{ still?: boolean }} [options] whether they are there at once
 */
export function arrangeSheets(dialogs, { still = false } = {}) {
  const gone = stack.filter((modal) => !dialogs.includes(modal));
  stack = [...dialogs];
  sizes?.disconnect();
  // First, because it moves the upper sheets a little down.
  for (const modal of stack) modal.toggleAttribute('data-stacked', stacksOn(modal, below(modal)));
  for (const modal of gone) comeForward(cardOf(modal));
  for (const modal of stack) {
    const card = cardOf(modal);
    if (!stepsBack(modal)) {
      comeForward(card);
      continue;
    }
    measure(modal, { still });
    card.toggleAttribute('data-still', still);
    card.toggleAttribute('data-back', true);
    card.style.setProperty('--back', '1');
    for (const el of [card, cardOf(above(modal))]) sizes?.observe(el);
  }
}

/**
 * While the sheet `modal` is dragged down, the one below it comes forward with the finger.
 * @param {HTMLDialogElement} modal
 * @param {number} share how much of its way out it has gone, from 0 to 1
 * @param {{ still: boolean }} options false when it was let go and goes back
 */
export function pullForward(modal, share, { still }) {
  const lower = below(modal);
  if (!stacksOn(modal, lower)) return;
  const card = cardOf(lower);
  card.toggleAttribute('data-still', still);
  card.style.setProperty('--back', String(1 - Math.min(1, share)));
}

if (typeof window !== 'undefined') {
  // Turned, or the browser's toolbar comes or goes.
  window.addEventListener?.('resize', () => measureAll({ still: true }));
}
