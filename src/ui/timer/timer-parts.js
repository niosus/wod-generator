// What a timer view shows for a snapshot of the timer, shared by the phone's bar, the wide
// card and the full screen.
import { shortTarget } from '../labels.js';

export function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

/** An EMOM or Tabata tells what to do now, and what is next. */
export const hasStations = ({ format }) => format === 'EMOM' || format === 'INTERVALS';

/** Which part the format needs now, besides the clock. */
export function partsOf(snap) {
  const { format, status } = snap;
  const isUnderWay = status === 'running' || status === 'paused';
  return {
    // Counting only starts with the clock, not while it says "Get ready".
    rounds: format === 'AMRAP' && (isUnderWay || status === 'finished'),
    finish: format === 'FOR_TIME' && isUnderWay,
    // Not beside a running clock, where a tap could miss the round or Finish.
    end: status !== 'running' && status !== 'countdown',
    now: hasStations(snap) && (isUnderWay || status === 'countdown')
  };
}

/** Where in the workout the wide card is, '' where its "Now" line says it already. */
export function placeOf(snap) {
  // "First: ..." of the countdown, the target of a ladder, and all movements every minute.
  const isRepeat =
    snap.phaseTone === 'countdown' || snap.ascendingTarget || snap.activeItemIndex === 'all';
  return isRepeat ? '' : snap.subPhaseLabel || '';
}

/** The current movement and the next one, '' where there is none. */
export function targetsOf(snap) {
  if (snap.activeItemIndex === 'all') return ['All movements every minute', ''];
  return [shortTarget(snap.liveTargetText), shortTarget(snap.nextTargetText)];
}

export const roundWord = (rounds) => (rounds === 1 ? 'round' : 'rounds');
