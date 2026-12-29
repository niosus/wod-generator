// The page URL's shared-config and shared-workout parts, and the "shared
// workout" notice banner (#sharedWodNotice).

import { titleCase } from '../labels.js';
import { flip } from '../motion.js';

/** Drop a `cfg` query parameter or `#cfg=` hash once the settings change. */
export function clearConfigUrl() {
  if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
    try {
      const url = new URL(window.location.href);
      let changed = false;
      if (url.searchParams.has('cfg')) {
        url.searchParams.delete('cfg');
        changed = true;
      }
      if (url.hash && url.hash.includes('cfg=')) {
        url.hash = '';
        changed = true;
      }
      if (changed) {
        window.history.replaceState(null, '', url.toString());
      }
    } catch {}
  }
}

/**
 * Show the banner for a workout opened from a link. The title is set as text.
 * @param {{ title: string }} wod
 */
export function showSharedNotice(wod) {
  const notice = document.getElementById('sharedWodNotice');
  const noticeTitle = document.getElementById('sharedWodTitleNotice');
  if (notice && noticeTitle) {
    noticeTitle.textContent = titleCase(wod.title);
    notice.classList.remove('hidden');
  }
}

/** Hide the banner. What is below it moves up. */
function hideSharedNotice() {
  const notice = document.getElementById('sharedWodNotice');
  if (!notice || notice.classList.contains('hidden')) return;
  const below = document.querySelectorAll('#wodCardContainer, #heroWodSection ~ *, #appFooter');
  flip([...below], () => notice.classList.add('hidden'));
}

/** Hide the banner and drop the shared workout from the URL. */
export function clearSharedUrl() {
  hideSharedNotice();
  if (window.history && window.history.replaceState) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('wod');
      url.searchParams.delete('share');
      if (
        url.hash.startsWith('#wod=') ||
        url.hash.startsWith('#share=') ||
        url.hash.startsWith('#z.') ||
        url.hash.startsWith('#u.') ||
        url.hash.startsWith('#w.')
      ) {
        url.hash = '';
      }
      window.history.replaceState(null, '', url.toString());
    } catch {}
  }
}

/** Wire the banner's dismiss button. */
export function bindSharedNotice() {
  const dismissNoticeBtn = document.getElementById('dismissSharedNoticeBtn');
  if (dismissNoticeBtn) {
    dismissNoticeBtn.addEventListener('click', hideSharedNotice);
  }
}
