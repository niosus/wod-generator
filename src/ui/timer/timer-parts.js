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
  const { format, status, rounds, roundTarget } = snap;
  const isCounted = format === 'AMRAP' || Boolean(roundTarget);
  // All rounds of a For Time workout are the finish, and its time says that.
  const isDone = Boolean(roundTarget) && rounds >= roundTarget;
  const isUnderWay = status === 'running' || status === 'paused';
  return {
    // Counting only starts with the clock, not while it says "Get ready".
    rounds: isCounted && (isUnderWay || (status === 'finished' && !isDone)),
    // With rounds, the last one has it. Paused, Stop, Restart and Resume have its place.
    finish: format === 'FOR_TIME' && !roundTarget && status === 'running',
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

/** "2 of 3 rounds", "1 of 3 sets" */
export const roundsOfTarget = ({ rounds, roundTarget, roundWord: word }) =>
  `${rounds} of ${roundTarget} ${word}s`;

/** Below the count: "rounds", or the set to do now. */
export function roundCaption({ rounds, roundTarget, roundWord: word, setNow }) {
  if (!roundTarget) return roundWord(rounds);
  return setNow ? `Now ${setNow}` : `${word}s`;
}

/** What one more round does. */
export const roundAction = ({ isLastRound, roundWord: word }) =>
  isLastRound ? 'Finish' : `Add a ${word ?? 'round'}`;
