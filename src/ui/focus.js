// Focus that is given by code, with the ring only for people who use the keyboard.
//
// The browser shows the ring on what code focuses when the element that had the focus showed
// it. In Safari a dialog always does, so after a tap the next button would have a ring.

/** Whether the last input came from the keyboard. Undefined, before any, lets the browser decide. */
let byKeyboard;

if (typeof window !== 'undefined') {
  const options = { capture: true, passive: true };
  window.addEventListener?.('pointerdown', () => (byKeyboard = false), options);
  window.addEventListener?.(
    'keydown',
    ({ altKey, ctrlKey, metaKey }) => {
      if (!altKey && !ctrlKey && !metaKey) byKeyboard = true; // else a shortcut
    },
    options
  );
}

/** Focus `el` where it is, without scrolling to it. */
export function giveFocus(el) {
  // On what has the focus already, as when a closing dialog gave it back, the ring would stay.
  if (byKeyboard === false) el.blur();
  el.focus({ preventScroll: true, focusVisible: byKeyboard });
}
