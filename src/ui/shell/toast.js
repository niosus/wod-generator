// The toast at the bottom of the screen (#wodRollToast). Created on first use; the message is
// always rendered as text. It has nothing to tap, so taps go to what is under it.
import { html } from 'lit-html';
import { hoistAboveModals } from '../modals/modal-base.js';
import { renderOwned } from '../render-owned.js';

let hideTimeout = null;

const toastTemplate = (message, isOk) => html`
      <div class="px-5 py-3 rounded-3xl shadow-xl ${
        isOk ? 'bg-primary text-on-primary dark:bg-fill dark:text-ink' : 'bg-rose-bg text-rose'
      }">
        <p class="text-sm font-semibold text-center">${message}</p>
      </div>
    `;

/**
 * Show `message` for 3.2 s.
 * @param {string} message
 * @param {'success' | 'error'} [type]
 */
export function showToast(message, type = 'success') {
  let toastEl = document.getElementById('wodRollToast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'wodRollToast';
    toastEl.className =
      'fixed left-1/2 -translate-x-1/2 w-max max-w-[min(24rem,calc(100%-2rem))] z-[70] transition duration-200 ease-[var(--ease)] opacity-0 translate-y-2 pointer-events-none';
    document.body.appendChild(toastEl);
  }
  // Above any open <dialog> (top layer), or it would be painted underneath.
  hoistAboveModals(toastEl);
  renderOwned(toastTemplate(String(message), type === 'success'), toastEl);
  void toastEl.offsetWidth; // drawn unseen first, so it fades in, also when new or moved
  toastEl.classList.remove('opacity-0', 'translate-y-2');
  clearTimeout(hideTimeout);
  hideTimeout = setTimeout(() => {
    toastEl.classList.add('opacity-0', 'translate-y-2');
  }, 3200);
}
