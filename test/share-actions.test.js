import './setup-globals.js';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SHARE_ACTIONS,
  SHARE_GROUPS,
  SHARE_CAPABILITY_KEYS,
  buildImageFilename,
  createShareContext,
  getAvailableShareGroups,
  getShareActionById,
  getShareCapabilities
} from '../src/sharing/share-actions.js';
import { WorkoutSharing } from '../src/sharing/workout-sharing.js';

const ids = (groups) => groups.flatMap((g) => g.actions.map((a) => a.id));

class FakeFile {
  constructor(parts, name, opts) {
    this.parts = parts;
    this.name = name;
    this.type = opts?.type;
  }
}
class FakeClipboardItem {
  constructor(items) {
    this.items = items;
  }
}

function fakeEnv({
  share = false,
  canShareFiles = false,
  clipboardWrite = false,
  download = true
} = {}) {
  const calls = { share: [], clipboardWrite: [] };
  const navigator = {};
  if (share) {
    navigator.share = async (data) => {
      calls.share.push(data);
    };
    navigator.canShare = () => canShareFiles;
  }
  if (clipboardWrite) {
    navigator.clipboard = {
      write: (items) => {
        calls.clipboardWrite.push(items);
        return Promise.resolve();
      }
    };
  }
  const env = { navigator, File: FakeFile };
  if (clipboardWrite) env.ClipboardItem = FakeClipboardItem;
  if (download) {
    env.document = {};
    env.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };
  }
  return { env, calls };
}

const wod = {
  title: 'Iron Lungs',
  badgeFormat: 'AMRAP',
  format: 'AMRAP',
  prescriptionHeader: '12 min AMRAP',
  stimulus: 'Burn',
  items: []
};
const fakeSharing = (overrides) => ({
  createShareUrl: async () => 'https://example.test/?wod=abc',
  renderWodCardBlob: async () => ({ blob: true }),
  buildWodText: (_w, url) => `text|${url}`,
  buildWodSummary: () => 'summary',
  ...overrides
});

// ---------------------------------------------------------------------------
// Registry integrity: makes it hard to add a broken share action later.
// ---------------------------------------------------------------------------
test('registry: ids unique, groups/capabilities valid, copy present', () => {
  const seen = new Set();
  const groupIds = new Set(SHARE_GROUPS.map((g) => g.id));
  for (const a of SHARE_ACTIONS) {
    assert.ok(!seen.has(a.id), `duplicate id ${a.id}`);
    seen.add(a.id);
    assert.ok(groupIds.has(a.group), `${a.id}: unknown group ${a.group}`);
    assert.ok(
      SHARE_CAPABILITY_KEYS.includes(a.requires),
      `${a.id}: unknown capability ${a.requires}`
    );
    assert.equal(typeof a.run, 'function', `${a.id}: run`);
    for (const k of ['label', 'description', 'icon', 'failureMessage']) {
      assert.ok(a[k] && typeof a[k] === 'string', `${a.id}: missing ${k}`);
    }
    assert.equal(getShareActionById(a.id), a);
  }
  assert.equal(getShareActionById('nope'), null);
  assert.deepEqual(Object.keys(getShareCapabilities({})).sort(), [...SHARE_CAPABILITY_KEYS].sort());
});

// ---------------------------------------------------------------------------
// Capabilities -> visible rows
// ---------------------------------------------------------------------------
test('capabilities: bare desktop browser offers copy/save/text only', () => {
  const { env } = fakeEnv({ clipboardWrite: true });
  assert.deepEqual(ids(getAvailableShareGroups(getShareCapabilities(env))), [
    'copy-link',
    'copy-image',
    'save-image',
    'copy-text'
  ]);
});

test('capabilities: mobile with native share + files adds both share rows', () => {
  const { env } = fakeEnv({ share: true, canShareFiles: true, clipboardWrite: true });
  assert.deepEqual(ids(getAvailableShareGroups(getShareCapabilities(env))), [
    'share-link',
    'copy-link',
    'share-image',
    'copy-image',
    'save-image',
    'copy-text'
  ]);
});

test('capabilities: share without file support hides only "Share image"', () => {
  const { env } = fakeEnv({ share: true, canShareFiles: false });
  const available = ids(getAvailableShareGroups(getShareCapabilities(env)));
  assert.ok(available.includes('share-link'));
  assert.ok(!available.includes('share-image'));
  assert.ok(!available.includes('copy-image'));
});

test('capabilities: nothing available still leaves copy link + text', () => {
  const available = ids(getAvailableShareGroups(getShareCapabilities({})));
  assert.deepEqual(available, ['copy-link', 'copy-text']);
});

test('capabilities: throwing canShare never breaks detection', () => {
  const env = {
    navigator: {
      share() {},
      canShare() {
        throw new Error('boom');
      }
    },
    File: FakeFile
  };
  assert.equal(getShareCapabilities(env).nativeShareFiles, false);
});

// ---------------------------------------------------------------------------
// Filenames
// ---------------------------------------------------------------------------
test('buildImageFilename is always a safe non-empty name', () => {
  assert.equal(buildImageFilename('Metcon: Fran!'), 'wodroll-metcon-fran.png');
  assert.equal(buildImageFilename('Crème Brûlée'), 'wodroll-creme-brulee.png');
  assert.equal(buildImageFilename('../../etc/passwd'), 'wodroll-etc-passwd.png');
  for (const bad of ['', '   ', '🔥🔥', null, undefined, 42]) {
    assert.match(buildImageFilename(bad), /^wodroll-[a-z0-9-]+\.png$/);
  }
  assert.ok(buildImageFilename('x'.repeat(200)).length <= 'wodroll-.png'.length + 40);
});

// ---------------------------------------------------------------------------
// Context: memoisation + failure isolation
// ---------------------------------------------------------------------------
test('context: slow inputs computed once, shared across actions', async () => {
  let urls = 0,
    blobs = 0;
  const ctx = createShareContext(
    wod,
    fakeSharing({
      createShareUrl: async () => {
        urls++;
        return 'https://u';
      },
      renderWodCardBlob: async () => {
        blobs++;
        return {};
      }
    })
  );
  ctx.prepare();
  await Promise.all([ctx.getUrl(), ctx.getBlob(), ctx.getText(), ctx.getBlob(), ctx.getUrl()]);
  assert.equal(urls, 1);
  assert.equal(blobs, 1);
  assert.equal(await ctx.getText(), 'text|https://u');
});

test('context: link failure still renders card and text, but getUrl rejects', async () => {
  const ctx = createShareContext(
    wod,
    fakeSharing({
      createShareUrl: async () => {
        throw new Error('encode failed');
      }
    })
  );
  ctx.prepare(); // must not cause an unhandled rejection
  await assert.rejects(ctx.getUrl(), /encode failed/);
  assert.deepEqual(await ctx.getBlob(), { blob: true });
  assert.equal(await ctx.getText(), 'text|');
});

test('context: requires a workout', () => {
  assert.throws(() => createShareContext(null, fakeSharing()));
});

// ---------------------------------------------------------------------------
// Action behaviour
// ---------------------------------------------------------------------------
test('copy-image starts the clipboard write synchronously (Safari user-gesture rule)', async () => {
  const { env, calls } = fakeEnv({ clipboardWrite: true });
  const ctx = createShareContext(wod, fakeSharing());
  const pending = getShareActionById('copy-image').run(ctx, env);
  assert.equal(
    calls.clipboardWrite.length,
    1,
    'clipboard.write must be called before the first await'
  );
  const item = calls.clipboardWrite[0][0];
  assert.ok(item instanceof FakeClipboardItem);
  assert.ok('image/png' in item.items);
  assert.match((await pending).message, /image copied/i);
});

test('copy-image rejects (no silent text fallback) when image clipboard is missing', async () => {
  const { env } = fakeEnv({ clipboardWrite: false });
  const ctx = createShareContext(wod, fakeSharing());
  await assert.rejects(getShareActionById('copy-image').run(ctx, env), /unavailable/i);
});

test('copy-image propagates a render failure', async () => {
  const { env } = fakeEnv({ clipboardWrite: true });
  env.navigator.clipboard.write = ([item]) =>
    Promise.all(Object.values(item.items)).then(() => undefined);
  const ctx = createShareContext(
    wod,
    fakeSharing({
      renderWodCardBlob: async () => {
        throw new Error('canvas failed');
      }
    })
  );
  await assert.rejects(getShareActionById('copy-image').run(ctx, env), /canvas failed/);
});

test('share-link passes title/text/url and asks the sheet to close', async () => {
  const { env, calls } = fakeEnv({ share: true });
  const ctx = createShareContext(wod, fakeSharing());
  const result = await getShareActionById('share-link').run(ctx, env);
  assert.deepEqual(calls.share, [
    { title: 'WODROLL: Iron Lungs', text: 'summary', url: 'https://example.test/?wod=abc' }
  ]);
  assert.equal(result.close, true);
});

test('native share: dismissing the sheet is a cancel, any other error is a failure', async () => {
  const ctx = createShareContext(wod, fakeSharing());
  const abort = fakeEnv({ share: true });
  abort.env.navigator.share = async () => {
    throw Object.assign(new Error('x'), { name: 'AbortError' });
  };
  assert.deepEqual(await getShareActionById('share-link').run(ctx, abort.env), { cancelled: true });

  const denied = fakeEnv({ share: true });
  denied.env.navigator.share = async () => {
    throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
  };
  await assert.rejects(getShareActionById('share-link').run(ctx, denied.env), /x/);
});

test('share-image shares a PNG file and refuses when canShare says no', async () => {
  const ok = fakeEnv({ share: true, canShareFiles: true });
  const ctx = createShareContext(wod, fakeSharing());
  await getShareActionById('share-image').run(ctx, ok.env);
  const [{ files }] = ok.calls.share;
  assert.equal(files.length, 1);
  assert.equal(files[0].type, 'image/png');
  assert.equal(files[0].name, 'wodroll-iron-lungs.png');

  const no = fakeEnv({ share: true, canShareFiles: false });
  await assert.rejects(getShareActionById('share-image').run(ctx, no.env), /cannot share/i);
  assert.equal(no.calls.share.length, 0);
});

test('save-image downloads with the safe filename and revokes the object URL', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const clicked = [];
  const revoked = [];
  const anchor = {
    style: {},
    click() {
      clicked.push(this.download);
    },
    remove() {}
  };
  const env = {
    document: { createElement: () => anchor, body: { appendChild() {} } },
    URL: { createObjectURL: () => 'blob:abc', revokeObjectURL: (u) => revoked.push(u) }
  };
  const ctx = createShareContext(wod, fakeSharing());
  await getShareActionById('save-image').run(ctx, env);
  assert.deepEqual(clicked, ['wodroll-iron-lungs.png']);
  assert.equal(anchor.href, 'blob:abc');
  assert.deepEqual(revoked, []);
  t.mock.timers.tick(10000);
  assert.deepEqual(revoked, ['blob:abc']);
});

// ---------------------------------------------------------------------------
// Text builder (moved out of ui.js)
// ---------------------------------------------------------------------------
test('buildWodText includes link only when present', () => {
  const full = {
    ...wod,
    items: [
      { copyText: '10 Air Squats' },
      { prescriptionText: '5 Pull-ups', isMissingGear: true, alternative: { text: 'Ring Rows' } }
    ]
  };
  const withUrl = WorkoutSharing.buildWodText(full, 'https://u');
  assert.match(withUrl, /^Iron Lungs \(AMRAP/);
  assert.match(withUrl, /- 10 Air Squats/);
  assert.match(withUrl, /- 5 Pull-ups \[Or Sub: Ring Rows\]/);
  assert.match(withUrl, /Workout Link: https:\/\/u$/);
  assert.ok(!WorkoutSharing.buildWodText(full).includes('Workout Link'));
});
