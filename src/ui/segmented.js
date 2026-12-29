// Segmented control: equal columns and a thumb that slides to the chosen one.
// CSS places the thumb from --index and --count (css/styles.css), so nothing is
// measured until a finger or mouse drags it.
import { html, nothing } from 'lit-html';
import { ref } from 'lit-html/directives/ref.js';
import { styleMap } from 'lit-html/directives/style-map.js';

/** Sideways movement in px before a press becomes a drag. */
const DRAG_START = 6;

// Attributes lit has no binding for. `class` is part of the template.
const attributes = (attrs = {}) =>
  ref((el) => {
    for (const [name, value] of Object.entries(attrs)) {
      if (name !== 'class') el?.setAttribute(name, value);
    }
  });

// With large text CSS puts options with such words below each other (css/styles.css).
const hasLongWord = (options) => options.some(({ label }) => /\S{7}/.test(label));

/**
 * One choice out of a few. The buttons fire normal `click` events, also at the
 * end of a drag; the caller re-renders with the new `value`.
 * @param {object} props
 * @param {string} props.name value of the container's data-segmented
 * @param {string} props.label accessible name of the control
 * @param {string} props.value chosen option; no thumb when none matches
 * @param {{ value: string, label: string, fullLabel?: string, tone?: 'optional' | 'off',
 *   attrs?: Record<string, string> }[]} props.options `fullLabel` is read out
 *   instead of a short `label`; `tone` colors the chosen option
 * @param {'group' | 'radiogroup'} [props.role]
 * @param {boolean} [props.disabled]
 */
export function segmented({ name, label, value, options, role = 'group', disabled = false }) {
  const index = options.findIndex((o) => o.value === value);
  const radio = role === 'radiogroup';
  const checked = (o) => (o.value === value ? 'true' : 'false');
  return html`<div
    class="segmented"
    data-segmented=${name}
    data-tone=${options[index]?.tone ?? nothing}
    data-long=${hasLongWord(options) ? options.length : nothing}
    role=${role}
    aria-label=${label}
    style=${styleMap({ '--index': String(Math.max(index, 0)), '--count': String(options.length) })}
  >
    <span class="segmented-thumb" aria-hidden="true" ?hidden=${index < 0}></span>
    ${options.map(
      (o) => html`<button
        type="button"
        class="segmented-option touch-target ${o.attrs?.class ?? ''}"
        data-value=${o.value}
        data-tone=${o.tone ?? nothing}
        role=${radio ? 'radio' : nothing}
        aria-checked=${radio ? checked(o) : nothing}
        aria-pressed=${radio ? nothing : checked(o)}
        aria-label=${o.fullLabel ?? nothing}
        ?disabled=${disabled}
        ${attributes(o.attrs)}
      >${o.label}</button>`
    )}
  </div>`;
}

/** Whether the options are below each other. A drag is for the page then. */
const isStacked = (control) => {
  const [first, second] = control.querySelectorAll('button');
  return Boolean(second) && second.getBoundingClientRect().top > first.getBoundingClientRect().top;
};

const isChosen = (button) =>
  button.getAttribute('aria-pressed') === 'true' || button.getAttribute('aria-checked') === 'true';

// Where the finger is, in columns from the first option's center.
function positionAt(buttons, x) {
  const first = buttons[0].getBoundingClientRect();
  const columns = (x - first.left) / first.width - 0.5;
  return Math.min(Math.max(columns, 0), buttons.length - 1);
}

// --drag and the data- attributes set here are not lit's, so a re-render in the
// middle of a drag leaves them alone.
function showDrag(control, x) {
  const buttons = [...control.querySelectorAll('button')];
  const position = positionAt(buttons, x);
  const over = buttons[Math.round(position)];
  control.setAttribute('data-dragging', '');
  control.setAttribute('data-drag-tone', over.dataset.tone ?? '');
  control.style.setProperty('--drag', String(position));
  for (const button of buttons) button.toggleAttribute('data-over', button === over);
}

function clearDrag(control) {
  control.removeAttribute('data-dragging');
  control.removeAttribute('data-drag-tone');
  control.style.removeProperty('--drag');
  for (const button of control.querySelectorAll('[data-over]')) {
    button.removeAttribute('data-over');
  }
}

// After a drag the browser may send its own click, to the button the press
// began on or to whatever contains both ends. Drop that one pointer click
// (`detail` is 0 for keyboard and script clicks).
function dropNextPointerClick(doc) {
  const stop = () => {
    clearTimeout(timer);
    doc.removeEventListener('click', drop, true);
    doc.removeEventListener('pointerdown', stop, true);
  };
  const drop = (event) => {
    if (!event.detail) return;
    event.preventDefault();
    event.stopPropagation();
    stop();
  };
  const timer = setTimeout(stop, 300);
  doc.addEventListener('click', drop, true);
  doc.addEventListener('pointerdown', stop, true);
}

/**
 * Let every segmented control inside `root` be dragged. Call once per page.
 * A vertical swipe stays the page's: the browser cancels the pointer.
 * @param {HTMLElement} root
 */
export function bindSegmentedDrag(root) {
  const doc = root.ownerDocument;
  let endGesture = null;

  root.addEventListener('pointerdown', (down) => {
    // A second finger is not primary and leaves the first one's drag alone.
    if (!down.isPrimary || down.button !== 0) return;
    endGesture?.();
    const control = down.target.closest('[data-segmented]');
    if (!control || control.querySelector('button:disabled') || isStacked(control)) return;
    let dragging = false;

    const move = (event) => {
      if (event.pointerId !== down.pointerId) return;
      // The release went elsewhere (a context menu, another app).
      if (event.pointerType === 'mouse' && event.buttons === 0) {
        end();
        return;
      }
      if (!dragging) {
        const x = Math.abs(event.clientX - down.clientX);
        const y = Math.abs(event.clientY - down.clientY);
        if (x < DRAG_START || x <= y) return;
        dragging = true;
      }
      showDrag(control, event.clientX);
    };
    const up = (event) => {
      if (event.pointerId !== down.pointerId) return;
      if (dragging) {
        const buttons = [...control.querySelectorAll('button')];
        const target = buttons[Math.round(positionAt(buttons, event.clientX))];
        // Click before the drag is cleared, so the thumb slides from the finger
        // to the new choice and not by way of the old one.
        if (!isChosen(target)) target.click();
        dropNextPointerClick(doc);
      }
      end();
    };
    const cancel = (event) => {
      if (event.pointerId === down.pointerId) end();
    };
    const listeners = { pointermove: move, pointerup: up, pointercancel: cancel };
    const end = () => {
      for (const [type, listener] of Object.entries(listeners)) {
        doc.removeEventListener(type, listener);
      }
      clearDrag(control);
      endGesture = null;
    };
    for (const [type, listener] of Object.entries(listeners)) {
      doc.addEventListener(type, listener);
    }
    endGesture = end;
  });
}
