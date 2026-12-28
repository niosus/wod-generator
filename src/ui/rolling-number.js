// Numbers that roll to their new value: up when it rises, down when it falls.
// Only the digits that change move, so the words around them stay put. The new
// text is in the element at once: a moving digit is real text, and the old one is
// drawn by CSS from `data-from` (css/styles.css, `.rolling-number`).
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
export function digitCells(from, to) {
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
    const length = Math.max(a[i].length, part.length);
    const before = a[i].padStart(length);
    const after = part.padStart(length);
    const dir = Number(part) > Number(a[i]) ? 1 : -1;
    for (let at = 0; at < length; at++) {
      if (before[at] === after[at]) keep(after[at]);
      else cells.push({ from: before[at].trim(), to: after[at].trim(), dir });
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

/** A clipped column: the new digit, and the old one above or below it. */
function movingCell(doc, { from, to, dir }) {
  const column = span(doc, 'roll-column', to);
  column.dataset.from = from;
  column.dataset.dir = dir > 0 ? 'up' : 'down';
  return span(doc, 'roll-cell', column);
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

/** Animate one cell; an added or removed digit also opens or closes it. */
function rollCell({ el, from, to, dir }) {
  const column = el.firstChild;
  const running = [
    play(column, [{ transform: `translateY(${dir * 100}%)` }, { transform: 'none' }])
  ];
  if (!from) {
    running.push(play(el, [{ width: '0px' }, { width: `${widthOf(el)}px` }]));
  } else if (!to) {
    // An empty cell has no width of its own, so measure it with the old digit in.
    column.textContent = from;
    const width = widthOf(el);
    column.textContent = '';
    running.push(play(el, [{ width: `${width}px` }, { width: '0px' }]));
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
  const cells = moves ? digitCells(previous, next) : null;
  if (!cells) {
    el.textContent = next;
    if (moves) play(el, [{ opacity: 0 }, { opacity: 1 }], { ms: MS.quick, key: 'fade' });
    return;
  }

  const { nodes, moving } = build(el.ownerDocument, cells);
  el.replaceChildren(...nodes);
  Promise.all(moving.flatMap(rollCell)).then(() => {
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
