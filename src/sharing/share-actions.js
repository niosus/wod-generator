/**
 * Share actions registry.
 *
 * Single source of truth for every way a workout can leave the app. The Share
 * sheet in the UI is rendered entirely from `SHARE_ACTIONS`, so adding or
 * removing a way to share is one entry here and nothing else.
 *
 * Rules that keep this safe to extend:
 *  - An action is only shown when its `requires` capability is present
 *    (`getShareCapabilities`). There is no silent fallback to a different
 *    format: what the label says is what the user gets.
 *  - `run(ctx, env)` is called synchronously from a click handler. It must call
 *    any user-gesture-gated browser API (clipboard.write, navigator.share)
 *    BEFORE its first `await` of something not already resolved — Safari
 *    revokes the gesture otherwise. `ctx` pre-computes the slow inputs
 *    (URL, PNG, text) when the sheet opens so those awaits are already settled.
 *  - `run` resolves to `{ message, close? }` on success, `{ cancelled: true }`
 *    if the user dismissed a native sheet, and throws on real failure.
 *  - All browser globals come in through `env` (defaults to `globalThis`) so
 *    the whole module is unit-testable in Node.
 */
import { WorkoutSharing } from './workout-sharing.js';

export const SHARE_GROUPS = Object.freeze([
  Object.freeze({ id: 'link', label: 'Link' }),
  Object.freeze({ id: 'image', label: 'Image card' }),
  Object.freeze({ id: 'text', label: 'Text' })
]);

/** Keys `requires` may reference. Kept explicit so a typo is caught by the tests. */
export const SHARE_CAPABILITY_KEYS = Object.freeze([
  'always',
  'nativeShare',
  'nativeShareFiles',
  'copyImage',
  'download'
]);

export function getShareCapabilities(env = globalThis) {
  const nav = env.navigator || {};
  const nativeShare = typeof nav.share === 'function';

  let nativeShareFiles = false;
  if (nativeShare && typeof nav.canShare === 'function' && typeof env.File === 'function') {
    try {
      const probe = new env.File([''], 'wodroll.png', { type: 'image/png' });
      nativeShareFiles = !!nav.canShare({ files: [probe] });
    } catch {
      nativeShareFiles = false;
    }
  }

  const clip = nav.clipboard;
  const copyImage =
    typeof env.ClipboardItem === 'function' && !!clip && typeof clip.write === 'function';

  const download = !!env.document && !!env.URL && typeof env.URL.createObjectURL === 'function';

  return Object.freeze({ always: true, nativeShare, nativeShareFiles, copyImage, download });
}

/** "Metcon: Fran!" -> "wodroll-metcon-fran.png". Always a safe, non-empty file name. */
export function buildImageFilename(title) {
  const slug = String(title ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return `wodroll-${slug || 'workout'}.png`;
}

/**
 * Per-open snapshot of everything the actions need. Captures `wod` once so a
 * re-roll or state change can never make an action share a different workout
 * than the one the sheet was opened for. Each slow input is computed at most
 * once and memoised (including failures, so a broken encode is not retried
 * on every tap).
 */
export function createShareContext(wod, sharing = WorkoutSharing) {
  if (!wod) throw new Error('createShareContext requires a workout');

  const memo = (fn) => {
    let promise = null;
    return () => (promise ??= Promise.resolve().then(fn));
  };

  const getUrl = memo(() => sharing.createShareUrl(wod));
  // The image card embeds the link as a nicety; if encoding fails the card still renders.
  const getCardUrl = () => getUrl().catch(() => '');
  const getBlob = memo(async () => sharing.renderWodCardBlob(wod, await getCardUrl()));
  const getText = memo(async () => sharing.buildWodText(wod, await getCardUrl()));

  return Object.freeze({
    wod,
    title: wod.title,
    shareTitle: `WODROLL: ${wod.title}`,
    summary: sharing.buildWodSummary(wod),
    filename: buildImageFilename(wod.title),
    getUrl,
    getBlob,
    getText,
    /** Start the slow work now so taps are instant. Errors surface on use, not here. */
    prepare() {
      for (const fn of [getUrl, getBlob, getText]) fn().catch(() => {});
    }
  });
}

async function nativeShare(env, data, successMessage) {
  try {
    await env.navigator.share(data);
    return { message: successMessage, close: true };
  } catch (err) {
    if (err && err.name === 'AbortError') return { cancelled: true };
    throw err;
  }
}

export const SHARE_ACTIONS = Object.freeze([
  Object.freeze({
    id: 'share-link',
    group: 'link',
    label: 'Share link…',
    description: 'Send through Messages, WhatsApp, AirDrop & more',
    icon: 'share-2',
    requires: 'nativeShare',
    failureMessage: 'Could not open the share sheet.',
    async run(ctx, env = globalThis) {
      const url = await ctx.getUrl();
      return nativeShare(env, { title: ctx.shareTitle, text: ctx.summary, url }, 'Workout shared!');
    }
  }),
  Object.freeze({
    id: 'copy-link',
    group: 'link',
    label: 'Copy link',
    description: 'Opens this exact workout for anyone',
    icon: 'link',
    requires: 'always',
    successLabel: 'Copied!',
    failureMessage: 'Could not copy the link to the clipboard.',
    async run(ctx) {
      await WorkoutSharing.copyToClipboard(await ctx.getUrl());
      return { message: 'Workout link copied to clipboard!' };
    }
  }),
  Object.freeze({
    id: 'share-image',
    group: 'image',
    label: 'Share image…',
    description: 'Send the card as a picture',
    icon: 'image',
    requires: 'nativeShareFiles',
    failureMessage: 'Could not share the workout image.',
    async run(ctx, env = globalThis) {
      const blob = await ctx.getBlob();
      const file = new env.File([blob], ctx.filename, { type: 'image/png' });
      if (!env.navigator.canShare({ files: [file] })) {
        throw new Error('This browser cannot share the workout image');
      }
      return nativeShare(
        env,
        { files: [file], title: ctx.shareTitle, text: ctx.summary },
        'Workout image shared!'
      );
    }
  }),
  Object.freeze({
    id: 'copy-image',
    group: 'image',
    label: 'Copy image',
    description: 'Paste the card into a chat or document',
    icon: 'copy',
    requires: 'copyImage',
    successLabel: 'Copied!',
    failureMessage: 'Could not copy the image. Try Save image instead.',
    // Deliberately NOT async: the clipboard write must start inside the click gesture.
    run(ctx, env = globalThis) {
      return WorkoutSharing.copyBlobToClipboard(ctx.getBlob(), env).then(() => ({
        message: 'Workout card image copied to clipboard!'
      }));
    }
  }),
  Object.freeze({
    id: 'save-image',
    group: 'image',
    label: 'Save image',
    description: 'Download the card as a PNG',
    icon: 'download',
    requires: 'download',
    successLabel: 'Saved!',
    failureMessage: 'Could not save the image.',
    async run(ctx, env = globalThis) {
      WorkoutSharing.downloadBlob(await ctx.getBlob(), ctx.filename, env);
      return { message: 'Workout image saved.' };
    }
  }),
  Object.freeze({
    id: 'copy-text',
    group: 'text',
    label: 'Copy as text',
    description: 'Plain-text workout with link, for notes or chat',
    icon: 'file-text',
    requires: 'always',
    successLabel: 'Copied!',
    failureMessage: 'Could not copy the text to the clipboard.',
    async run(ctx) {
      await WorkoutSharing.copyToClipboard(await ctx.getText());
      return { message: 'Workout text copied to clipboard!' };
    }
  })
]);

/** Actions to render, grouped, in registry order, filtered by capability. Empty groups are dropped. */
export function getAvailableShareGroups(caps = getShareCapabilities()) {
  return SHARE_GROUPS.map((group) => ({
    ...group,
    actions: SHARE_ACTIONS.filter((a) => a.group === group.id && caps[a.requires] === true)
  })).filter((group) => group.actions.length > 0);
}

export function getShareActionById(id) {
  return SHARE_ACTIONS.find((a) => a.id === id) || null;
}
