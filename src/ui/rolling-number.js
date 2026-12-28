// Numbers that roll to their new value: up when it rises, down when it falls, the
// old digit fading out as the new one fades in. Only the digits that change move,
// so the words around them stay put. The new text is in the element at once: a
// moving digit is real text, and the old one is drawn by CSS from `data-from`
// (css/styles.css, `.rolling-number`). A change during a roll takes the digits
// on screen from where they are.
import { noChange } from 'lit-html';
import { Directive, directive } from 'lit-html/directive.js';
import { MS, play, reducedMotion } from './motion.js';

/** @typedef {{ text: string } | { from: string, to: string, dir: 1 | -1 }} Cell */

const NUMBER = /(\d+(?:\.\d+)?)/;

/**
 * How `from` turns into `to`, digit by digit, each number lined up from the right.
 * @param {string} from
 * @param {string} to
 * @returns {Cell[] | null} null when the words around the numbers differ
 */
export const digitCells = (from, to) =>
  cellsOf(from, to)?.map(({ place, ...cell }) => cell) ?? null;

/**
 * `digitCells`, with the place of each moving cell: which number, and which digit
 * from its right. The places in `rolling` move also when their digit stays.
 * @param {Map<string, number>} [rolling] the direction of each of those places
 */
function cellsOf(from, to, rolling = new Map()) {
  // Words are at the even places, numbers at the odd ones.
  const a = from.split(NUMBER);
  const b = to.split(NUMBER);
  if (a.length !== b.length || a.some((part, i) => i % 2 === 0 && part !== b[i])) return null;

  const cells = [];
  const keep = (text) => {
    const last = cells.at(-1);
    if (last && 'text' in last) last.text += text;
    else if (text) cells.push({ text });
  };
  b.forEach((part, i) => {
    if (i % 2 === 0) {
      keep(part);
      return;
    }
    const held = [...rolling.keys()].map((place) => place.split(':').map(Number));
    const length = Math.max(
      a[i].length,
      part.length,
      ...held.filter(([number]) => number === i).map(([, fromRight]) => fromRight + 1)
    );
    const before = a[i].padStart(length);
    const after = part.padStart(length);
    const dir = Number(part) > Number(a[i]) ? 1 : -1;
    for (let at = 0; at < length; at++) {
      const place = `${i}:${length - 1 - at}`;
      const same = before[at] === after[at];
      if (same && !rolling.has(place)) keep(after[at].trim());
      else {
        cells.push({
          from: before[at].trim(),
          to: after[at].trim(),
          dir: same ? rolling.get(place) : dir,
          place
        });
      }
    }
  });
  return cells;
}

const span = (doc, className, ...children) => {
  const el = doc.createElement('span');
  el.className = className;
  el.append(...children);
  return el;
};

/** A clipped cell: the new digit, and the old one drawn over it. */
function movingCell(doc, { from, to, dir, place }) {
  const old = span(doc, 'roll-old');
  old.dataset.from = from;
  old.setAttribute('aria-hidden', 'true');
  const cell = span(doc, 'roll-cell', span(doc, 'roll-new', to), old);
  cell.dataset.place = place;
  cell.dataset.dir = dir;
  return cell;
}

/**
 * The nodes for `cells`, and the moving cells among them. A word with a moving
 * digit is wrapped so a line cannot break inside it.
 */
function build(doc, cells) {
  const nodes = [];
  const moving = [];
  let word = [];
  let moves = false;
  const endWord = () => {
    if (moves) nodes.push(span(doc, 'roll-word', ...word));
    else nodes.push(...word);
    word = [];
    moves = false;
  };
  for (const cell of cells) {
    if ('text' in cell) {
      cell.text.split(/( +)/).forEach((piece, i) => {
        if (i % 2) {
          endWord();
          nodes.push(piece);
        } else if (piece) word.push(piece);
      });
    } else {
      const el = movingCell(doc, cell);
      word.push(el);
      moving.push({ el, ...cell });
      moves = true;
    }
  }
  endWord();
  return { nodes, moving };
}

const widthOf = (el) =>
  Number.parseFloat(el.ownerDocument.defaultView.getComputedStyle(el).width) || 0;

/** The cells still rolling in `el`, by place, as they are on screen. */
function onScreen(el) {
  const view = el.ownerDocument.defaultView;
  const layer = (digit, node) => {
    const { transform, opacity } = view.getComputedStyle(node);
    return { digit, transform, opacity };
  };
  return new Map(
    [...el.querySelectorAll('.roll-cell')].map((cell) => {
      const [next, old] = cell.children;
      const layers = [layer(old.dataset.from, old), layer(next.textContent, next)];
      const dir = Number(cell.dataset.dir);
      return [cell.dataset.place, { layers, dir, width: widthOf(cell) }];
    })
  );
}

const offset = (dir) => ({ transform: `translateY(${dir * 90}%)`, opacity: '0' });
const resting = { transform: 'none', opacity: '1' };
const frame = ({ transform, opacity }) => ({ transform, opacity });

/**
 * Animate one cell; an added or removed digit also opens or closes it. `was` is
 * the same place in the roll this one takes over from: its digits carry on.
 */
function rollCell({ el, from, to, dir }, was) {
  const [next, old] = el.children;
  const layers = was?.layers ?? [{ digit: from, ...resting }];
  const back = to && layers.find((layer) => layer.digit === to);
  // The digit that leaves is the one that shows the most.
  const [out] = layers
    .filter((layer) => layer.digit && layer.digit !== to)
    .sort((x, y) => Number(y.opacity) - Number(x.opacity));

  const running = [];
  old.dataset.from = out?.digit ?? '';
  if (out) running.push(play(old, [frame(out), offset(-dir)]));
  if (to) running.push(play(next, [back ? frame(back) : offset(dir), resting]));

  // An empty cell has no width of its own, so it is measured with a digit in.
  const end = to ? widthOf(el) : 0;
  let start = was?.width;
  if (start === undefined) {
    if (!from) start = 0;
    else if (to) start = end;
    else {
      next.textContent = from;
      start = widthOf(el);
      next.textContent = '';
    }
  }
  if (!from || !to || start !== end) {
    running.push(play(el, [{ width: `${start}px` }, { width: `${end}px` }]));
  }
  return running;
}

// What each element says, and the roll it is in.
const states = new WeakMap();

/**
 * Show `text` in `el`, rolling the digits that changed. The same text again does
 * nothing; a new one during a roll takes over from it.
 * @param {HTMLElement} el an element whose content nothing else renders
 * @param {string} text
 * @param {{ animate?: boolean }} [opts]
 */
export function setRollingText(el, text, { animate = true } = {}) {
  const next = String(text);
  el.classList.add('rolling-number');
  if (states.get(el)?.text === next) return;
  const previous = states.get(el)?.text ?? el.textContent;
  const state = { text: next };
  states.set(el, state);

  const moves =
    animate &&
    previous &&
    previous !== next &&
    !reducedMotion() &&
    !el.ownerDocument.hidden &&
    el.isConnected &&
    Boolean(el.animate);
  const was = moves ? onScreen(el) : new Map();
  const rolling = new Map([...was].map(([place, { dir }]) => [place, dir]));
  const cells = moves ? cellsOf(previous, next, rolling) : null;
  if (!cells) {
    el.textContent = next;
    if (moves) play(el, [{ opacity: 0 }, { opacity: 1 }], { ms: MS.quick, key: 'fade' });
    return;
  }

  const { nodes, moving } = build(el.ownerDocument, cells);
  el.replaceChildren(...nodes);
  // WebKit sets several text nodes side by side up to a pixel off from one.
  el.normalize();
  Promise.all(moving.flatMap((cell) => rollCell(cell, was.get(cell.place)))).then(() => {
    // A later change owns the element now.
    if (states.get(el) === state) el.textContent = next;
  });
}

class Rolling extends Directive {
  shown = false;

  update({ element }, [text]) {
    setRollingText(element, text, { animate: this.shown });
    this.shown = true;
    return noChange;
  }

  render() {
    return noChange;
  }
}

/**
 * Element directive: html`<b ${rolling(reps)}></b>`. The element must be empty.
 * The first render is instant.
 */
export const rolling = directive(Rolling);
