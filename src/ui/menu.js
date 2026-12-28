// A menu that grows from its button: one choice out of a few, as in Setup's
// rows. One menu is open at a time. It is added to the button's dialog, or to
// the page, so nothing around the button can clip it.
import { html, render } from 'lit-html';
import { icon } from './icon.js';
import { MS, play } from './motion.js';

/** How far the menu lies over its button, in px. */
const OVERLAP = 4;

/** @type {{ anchor: HTMLElement, menu: HTMLElement, stopListening: () => void } | null} */
let current = null;

const itemTemplate = ({ value, label }, isChosen) => html`
  <button
    type="button"
    class="menu-item"
    role="menuitemradio"
    aria-checked=${isChosen ? 'true' : 'false'}
    tabindex="-1"
    data-value=${value}
  ><span>${label}</span>${isChosen ? icon('check') : ''}</button>
`;

/** Below `anchor` with their right edges in line, or above it if only that has the room. */
function place(menu, anchor) {
  const doc = menu.ownerDocument;
  const box = anchor.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = menu;
  // css/styles.css keeps the distance to the screen's edges, with the safe areas, here.
  const style = doc.defaultView.getComputedStyle(menu);
  const gap = (side) => Number.parseFloat(style[`scrollMargin${side}`]) || 8;
  const first = gap('Top');
  const last = doc.defaultView.innerHeight - gap('Bottom');

  const top = box.bottom - OVERLAP;
  const bottom = box.top + OVERLAP;
  const opensUp = height > last - top && bottom - first > last - top;
  const y = opensUp ? bottom - height : top;
  menu.style.top = `${Math.max(Math.min(y, last - height), first)}px`;
  menu.style.left = `${Math.max(box.right - width, gap('Left'))}px`;
  menu.style.transformOrigin = opensUp ? 'right bottom' : 'right top';
}

function onKey(event, menu, pick) {
  const items = [...menu.querySelectorAll('.menu-item')];
  const at = items.indexOf(menu.ownerDocument.activeElement);
  const moves = {
    ArrowDown: (at + 1) % items.length,
    ArrowUp: (at - 1 + items.length) % items.length,
    Home: 0,
    End: items.length - 1
  };
  if (event.key === 'Tab') {
    // The browser goes on from the button, which has the focus again.
    closeMenu();
    return;
  }
  if (event.key === 'Escape') {
    // Not for the dialog around it, which would close as well.
    event.stopPropagation();
    closeMenu();
  } else if (event.key === 'Enter' || event.key === ' ') {
    // Held down since it opened the menu, the key does not pick at once.
    if (!event.repeat) pick(items[at]);
  } else if (event.key in moves) {
    items[moves[event.key]].focus();
  } else return;
  event.preventDefault();
}

/**
 * Call `close` for a press outside `menu`, a resize, or a scroll that moves `anchor`.
 * A press on `anchor` is its own, and the event of a scroll can come after the tap
 * that ended it.
 */
function listenOutside(menu, anchor, close) {
  const doc = menu.ownerDocument;
  const view = doc.defaultView;
  const onPress = (event) => {
    if (!menu.contains(event.target) && !anchor.contains(event.target)) close();
  };
  const { top } = anchor.getBoundingClientRect();
  const onScroll = () => {
    if (Math.abs(anchor.getBoundingClientRect().top - top) > 1) close();
  };
  doc.addEventListener('pointerdown', onPress, true);
  doc.addEventListener('scroll', onScroll, true);
  view.addEventListener('resize', close);
  return () => {
    doc.removeEventListener('pointerdown', onPress, true);
    doc.removeEventListener('scroll', onScroll, true);
    view.removeEventListener('resize', close);
  };
}

/**
 * Open a menu at `anchor`, with the focus on the chosen option. Opening the menu
 * that is already open closes it, as a second tap on its button does.
 * @param {HTMLElement} anchor the button it belongs to; the focus returns to it
 * @param {object} props
 * @param {string} props.label accessible name
 * @param {string} props.value the chosen option
 * @param {{ value: string, label: string }[]} props.options
 * @param {(value: string) => void} props.onPick called after the menu has closed
 */
export function openMenu(anchor, { label, value, options, onPick }) {
  const isSame = current?.anchor === anchor;
  closeMenu();
  if (isSame) return;

  const menu = anchor.ownerDocument.createElement('div');
  menu.className = 'menu glass';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', label);
  render(
    options.map((option) => itemTemplate(option, option.value === value)),
    menu
  );
  const pick = (item) => {
    if (!item) return;
    closeMenu();
    onPick(item.dataset.value);
  };
  menu.addEventListener('click', (event) => pick(event.target.closest('.menu-item')));
  menu.addEventListener('keydown', (event) => onKey(event, menu, pick));
  // A press beside the options would take the focus, and the keys with it, out of the menu.
  menu.addEventListener('mousedown', (event) => event.preventDefault());

  (anchor.closest('dialog') ?? anchor.ownerDocument.body).append(menu);
  anchor.setAttribute('aria-expanded', 'true');
  place(menu, anchor);
  current = { anchor, menu, stopListening: listenOutside(menu, anchor, closeMenu) };
  const chosen = menu.querySelector('[aria-checked="true"]') ?? menu.querySelector('.menu-item');
  chosen.focus({ preventScroll: true });
  play(
    menu,
    [
      { opacity: 0, transform: 'scale(0.94)' },
      { opacity: 1, transform: 'none' }
    ],
    { ms: MS.quick, key: 'menu' }
  );
}

/** Close the open menu, if there is one. The page takes the next tap at once. */
export function closeMenu() {
  if (!current) return;
  const { anchor, menu, stopListening } = current;
  current = null;
  stopListening();
  anchor.setAttribute('aria-expanded', 'false');
  if (menu.contains(menu.ownerDocument.activeElement)) anchor.focus({ preventScroll: true });
  // What is left is only a picture that fades.
  menu.removeAttribute('role');
  menu.inert = true;
  play(
    menu,
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'scale(0.97)' }
    ],
    { ms: MS.quick, key: 'menu' }
  ).then(() => menu.remove());
}
