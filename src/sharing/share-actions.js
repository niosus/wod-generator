// Registry of every way a workout can be shared; the Share sheet is drawn from it.
// An action shows only when its `requires` capability is present (no silent
// fallback to another format). `run(ctx, env)` runs inside the click, so it must
// start clipboard / native-share calls before its first unsettled `await`
// (Safari drops the gesture otherwise). It resolves to `{ message, close? }` or
// `{ cancelled: true }`, and throws on failure. Browser globals come in via `env`.
import { WorkoutSharing } from './workout-sharing.js';

export const SHARE_GROUPS = Object.freeze([
  Object.freeze({ id: 'text', label: 'Description and link' }),
  Object.freeze({ id: 'image', label: 'Image' })
]);

/** Themes of the shared image, in the order they are offered. */
export const IMAGE_THEMES = Object.freeze(['dark', 'light']);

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
 * Per-open snapshot of what the actions need. Slow inputs (link, PNG, text) are
 * computed at most once, failures included, and `prepare()` starts them early.
 * `theme` is the image's; `setTheme` changes what the image actions send.
 */
export function createShareContext(wod, sharing = WorkoutSharing, theme = 'dark') {
  if (!wod) throw new Error('createShareContext requires a workout');

  const memo = (fn) => {
    let promise = null;
    return () => (promise ??= Promise.resolve().then(fn));
  };

  const getUrl = memo(() => sharing.createShareUrl(wod));
  // The image card embeds the link as a nicety; if encoding fails the card still renders.
  const getCardUrl = () => getUrl().catch(() => '');
  const blobs = Object.fromEntries(
    IMAGE_THEMES.map((name) => [
      name,
      memo(async () => sharing.renderWodCardBlob(wod, await getCardUrl(), name === 'light'))
    ])
  );
  const getBlob = () => blobs[theme]();
  // Fails without a link: the option promises one.
  const getText = memo(async () => sharing.buildWodText(wod, await getUrl()));

  return Object.freeze({
    get theme() {
      return theme;
    },
    setTheme(name) {
      if (!IMAGE_THEMES.includes(name)) throw new Error(`Unknown image theme "${name}"`);
      theme = name;
    },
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
    id: 'share-text',
    group: 'text',
    label: 'Share description and link…',
    description: 'Send through Messages, WhatsApp & more',
    icon: 'share-2',
    requires: 'nativeShare',
    failureMessage: 'Could not open the share sheet.',
    async run(ctx, env = globalThis) {
      // The link is part of the text: some apps drop the text when `url` is set too.
      return nativeShare(
        env,
        { title: ctx.shareTitle, text: await ctx.getText() },
        'Workout shared!'
      );
    }
  }),
  Object.freeze({
    id: 'copy-text',
    group: 'text',
    label: 'Copy description and link',
    description: 'The whole workout as text, with a link that opens it',
    icon: 'copy',
    requires: 'always',
    successLabel: 'Copied!',
    failureMessage: 'Could not copy the workout to the clipboard.',
    async run(ctx) {
      await WorkoutSharing.copyToClipboard(await ctx.getText());
      return { message: 'Workout and link copied to clipboard!' };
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
      await WorkoutSharing.downloadBlob(await ctx.getBlob(), ctx.filename, env);
      return { message: 'Workout image saved.' };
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
