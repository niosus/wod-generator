// Where a workout's texts may break into lines. A short phrase or a word such as "Step-Forward"
// goes to the next line as a whole; it breaks only when it is wider than the line. CSS makes
// the lines equally long (`text-wrap`).
import { html, nothing } from 'lit-html';
import { rolling } from './rolling-number.js';

/** @typedef {{ text: string, keep: boolean }} Part `keep`: in one piece */

/** Longer ones would leave most of the line before them empty. */
const MAX_KEPT = 26;
const HYPHENATED = /[^\s-]-[^\s-]/;

/**
 * The words of `text` in groups: what is in brackets is one, however long.
 * @param {string} text
 * @param {(word: string) => boolean} endsAfter whether a word outside brackets ends its group
 * @returns {string[]}
 */
function groupsOf(text, endsAfter) {
  const groups = [];
  let depth = 0;
  let isOpen = false;
  for (const word of text.split(' ')) {
    if (!isOpen || (depth === 0 && word.startsWith('('))) groups.push(word);
    else groups[groups.length - 1] += ` ${word}`;
    depth += word.split('(').length - word.split(')').length;
    isOpen = depth > 0 || !endsAfter(word);
  }
  return groups;
}

/**
 * The parts of a movement's name. With a space between them they are `text` again.
 * @param {string} text
 * @returns {Part[]}
 */
export function partsOfName(text) {
  const parts = [];
  const add = (group) => {
    const isBracket = group.startsWith('(') && group.includes(' ');
    if (isBracket && group.length > MAX_KEPT) return group.split(' ').forEach(add);
    const keep = isBracket || HYPHENATED.test(group);
    if (!keep && parts.at(-1)?.keep === false) parts.at(-1).text += ` ${group}`;
    else parts.push({ text: group, keep });
  };
  groupsOf(String(text), () => true).forEach(add);
  return parts;
}

/**
 * The parts of the line under the title: "EMOM," "Rotate 1 Movement/Min" "(6 Rounds)".
 * @param {string} line
 * @returns {Part[]}
 */
export const partsOfLine = (line) =>
  groupsOf(line, (word) => /[,:]$/.test(word)).flatMap((text) =>
    text.length <= MAX_KEPT ? { text, keep: true } : partsOfName(text)
  );

const partClass = ({ keep }) => (keep ? 'kept' : nothing);

/** A name that breaks between its parts. */
export const nameTemplate = (text) =>
  partsOfName(text).map(
    (part, i) => html`${i ? ' ' : ''}<span class=${partClass(part)}>${part.text}</span>`
  );

/** The line under the title. Its numbers roll. */
export const lineTemplate = (line) =>
  partsOfLine(line).map(
    (part, i) => html`${i ? ' ' : ''}<span class=${partClass(part)} ${rolling(part.text)}></span>`
  );
