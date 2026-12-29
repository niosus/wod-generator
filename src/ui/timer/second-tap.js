// The second tap of a double tap, where the first one has just put another button under the
// finger: Pause where Start was, End where the clock was. It was not meant for that button.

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
