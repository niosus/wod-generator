// Taps that were not meant for the button they land on, because it has just come under the
// finger: the second tap of a double tap (Pause where Start was, End where the clock was), and
// taps that count rounds and go on when the time is over.

const DOUBLE_TAP_MS = 400;
/** How far from the first tap the second one can be, in px. */
const REACH = 44;

let first = null;

/** Call it with the click that changes what is under the finger. */
export function ignoreSecondTap(e) {
  // `detail` is 0 for the keyboard.
  first = e.detail > 0 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
}

const isSecond = ({ detail, clientX, clientY, timeStamp }) =>
  first !== null &&
  detail > 0 &&
  timeStamp - first.at < DOUBLE_TAP_MS &&
  Math.hypot(clientX - first.x, clientY - first.y) < REACH;

/** The finger has stopped counting when it pauses this long. */
const COUNTING_MS = 1000;
let lastCount = Number.NEGATIVE_INFINITY;

/** Call it with a tap that counts a round. */
export function noteCountingTap({ detail, timeStamp }) {
  if (detail > 0) lastCount = timeStamp;
}

/** Whether this tap comes right after one that counted a round. */
export const isRightAfterCount = ({ detail, timeStamp }) =>
  detail > 0 && timeStamp - lastCount < COUNTING_MS;

/** Whether this tap is one more of those. The next one is then too, however long it goes on. */
export function isStillCounting(e) {
  if (!isRightAfterCount(e)) return false;
  lastCount = e.timeStamp;
  return true;
}

/** Call it once. */
export function bindSecondTap() {
  document.addEventListener(
    'click',
    (e) => {
      if (!isSecond(e)) return;
      e.stopPropagation();
      e.preventDefault();
    },
    { capture: true }
  );
}
