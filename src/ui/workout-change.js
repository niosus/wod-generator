// How a new workout takes the place of the old one. It is in the page from the first moment
// on. Over it, only to be seen, the old title and rows fade out, and then the new ones come in,
// one shortly after another.
import { animateHeights, canMove, play, stop } from './motion.js';

const OUT_MS = 120;
/** The new title waits this long, and each row a little longer than the one before it. */
const TITLE_DELAY_MS = 40;
const NEXT_MS = 30;
const TURN_MS = 400;

const COME_IN = [
  { opacity: 0, transform: 'translateY(8px)' },
  { opacity: 1, transform: 'none' }
];

/** Take away what other code finds elements by. `data-tone` is for the looks. */
function anonymize(root) {
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const { name } of [...el.attributes]) {
      if (name === 'id' || (name.startsWith('data-') && name !== 'data-tone'))
        el.removeAttribute(name);
    }
  }
}

/** Show `els`, which are not in use any more, in `parent` until they have faded out. */
function fadeOut(parent, els, opacities) {
  const old = document.createElement('div');
  old.className = 'wod-old';
  old.inert = true;
  old.setAttribute('aria-hidden', 'true');
  els.forEach(anonymize);
  old.append(...els);
  parent.append(old);

  // Roll scrolls to the top next. The old workout stays where it was on the screen.
  const { scrollY } = window;
  queueMicrotask(() => {
    old.style.translate = `0 ${window.scrollY - scrollY}px`;
  });
  const fades = els.map((el, i) =>
    play(el, [{ opacity: opacities[i] }, { opacity: 0 }], { ms: OUT_MS })
  );
  Promise.all(fades).then(() => old.remove());
}

function comeIn(el, delay) {
  stop(el, 'enter'); // begins anew, also in the middle of another roll
  play(el, COME_IN, { delay, key: 'enter' });
}

/** A half turn. The icon looks the same after it, so a second one goes on from where it is. */
function turnRollIcons() {
  for (const el of document.querySelectorAll('[data-roll-icon]')) {
    const at = (Number.parseFloat(window.getComputedStyle(el).rotate) || 0) % 180;
    stop(el, 'turn');
    play(el, [{ rotate: `${at}deg` }, { rotate: at ? '360deg' : '180deg' }], {
      ms: TURN_MS,
      key: 'turn'
    });
  }
}

/**
 * Run `draw`, which shows another workout, and move from the old one to the new one.
 * @param {{ title: HTMLElement, list: HTMLElement }} parts `draw` keeps the children of
 *   `title` and replaces those of `list`
 * @param {() => void} draw
 */
export function changeWorkout({ title, list }, draw) {
  if (!canMove(list)) {
    draw();
    return;
  }
  const titleParts = [...title.children].filter((el) => !el.matches('.wod-old'));
  const oldTitle = titleParts.map((el) => el.cloneNode(true));
  const oldRows = [...list.children].filter((el) => !el.matches('.wod-old'));
  // Not 1 in the middle of another roll, or while a timer dims the row.
  const opacityOf = (el) => window.getComputedStyle(el).opacity;
  const titleOpacities = titleParts.map(opacityOf);
  const rowOpacities = oldRows.map(opacityOf);

  animateHeights([title, list], draw);

  const newRows = [...list.children];
  fadeOut(title, oldTitle, titleOpacities);
  fadeOut(list, oldRows, rowOpacities);
  for (const el of titleParts) comeIn(el, TITLE_DELAY_MS);
  for (const [i, el] of newRows.entries()) comeIn(el, TITLE_DELAY_MS + NEXT_MS * (i + 1));
  turnRollIcons();
}
