// The bottom-right toast (#wodRollToast). Created on first use; the message is
// always rendered as text.
import { html } from 'lit-html';
import { hoistAboveModals } from '../modals/modal-base.js';
import { renderOwned } from '../render-owned.js';

let hideTimeout = null;

const toastTemplate = (message, isOk) => html`
      <div class="px-4 py-2.5 rounded-xl bg-zinc-950 dark:bg-zinc-900 border ${isOk ? 'border-zinc-800 dark:border-volt/40 text-white' : 'border-rose-500/40 text-rose-200'} shadow-xl flex items-center gap-2.5">
        <div class="w-2 h-2 rounded-full ${isOk ? 'bg-volt' : 'bg-rose-500'} shrink-0"></div>
        <p class="text-xs font-medium leading-relaxed">${message}</p>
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
      'fixed bottom-5 right-5 z-[70] transition-all duration-300 opacity-0 translate-y-3 pointer-events-none max-w-sm';
    document.body.appendChild(toastEl);
  }
  // Above any open <dialog> (top layer), or it would be painted underneath.
  hoistAboveModals(toastEl);
  renderOwned(toastTemplate(String(message), type === 'success'), toastEl);
  toastEl.classList.remove('opacity-0', 'translate-y-3', 'pointer-events-none');
  clearTimeout(hideTimeout);
  hideTimeout = setTimeout(() => {
    toastEl.classList.add('opacity-0', 'translate-y-3', 'pointer-events-none');
  }, 3200);
}
