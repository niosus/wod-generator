// Rep schemes that change from set to set: "Death By" ladders ("5, 6, 7, ...") and
// descending sets ("21 - 15 - 9"). When a move is swapped for one that is measured
// differently, each step becomes about as many seconds of work.

const UNIT_SUFFIX = { m: 'm', sec: 's' };
const isEachSide = (mov) => mov.unilateral === 'split' || mov.unilateral === 'alternating';
const roundTo = (n, step) => Math.max(step, Math.round(n / step) * step);

/** The smallest sensible step of a count. */
function grain(mov, climbs) {
  if (mov.unit === 'sec') return 5;
  if (mov.unit === 'm') return climbs ? 20 : 50;
  return (mov.unit ?? 'reps') === 'reps' && isEachSide(mov) ? 2 : 1;
}

/** `{ start, step }` of a "5, 6, 7, ..." ladder, or null for anything else. */
export function parseClimb(scheme) {
  const match = /^\s*(\d+)\s*,\s*(\d+)\b.*\.\.\.\s*$/.exec(String(scheme ?? ''));
  if (!match) return null;
  const start = Number(match[1]);
  return { start, step: Math.max(1, Number(match[2]) - start) };
}

const formatClimb = (start, step) => `${start}, ${start + step}, ${start + 2 * step}, ...`;

/** Multiplies every step of a ladder or descending scheme, or null if it is neither. */
export function scaleLadder(scheme, mov, factor) {
  const climb = parseClimb(scheme);
  if (climb) {
    const g = grain(mov, true);
    return formatClimb(roundTo(climb.start * factor, g), roundTo(climb.step * factor, g));
  }
  const text = String(scheme ?? '').trim();
  if (!/^\d+\s*[a-z]*(\s*-\s*\d+\s*[a-z]*)+$/i.test(text)) return null;
  const separator = /\s-\s/.test(text) ? ' - ' : '-';
  const suffix = UNIT_SUFFIX[mov.unit] ?? '';
  return text
    .match(/\d+/g)
    .map((n) => `${roundTo(Number(n) * factor, grain(mov, false))}${suffix}`)
    .join(separator);
}

/** The same ladder or descending scheme for another move, by seconds of work. */
export function convertLadder(scheme, from, to) {
  return scaleLadder(scheme, to, from.repSec / to.repSec);
}
