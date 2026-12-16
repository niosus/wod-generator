import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { WorkoutSharing, WorkoutGenerator, MOVEMENTS_DB } = await import('../src/core/index.js');
const { UI } = await import('../src/ui/ui.js');
const { escapeHtml } = await import('../src/ui/html.js');

const XSS = '<img src=x onerror=alert(1)>';
const legacyLink = (data) =>
  'u.' + WorkoutSharing.toBase64Url(new TextEncoder().encode(JSON.stringify(data)));
const knownId = MOVEMENTS_DB[3].id;
const otherId = MOVEMENTS_DB[5].id;

test('escapeHtml escapes markup and attribute quotes', () => {
  assert.equal(escapeHtml(XSS), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapeHtml(`"a' & \`b\``), '&quot;a&#39; &amp; &#96;b&#96;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(12), '12');
});

test('legacy u. link with HTML in pt/rd decodes, but rendered row has no <img', async () => {
  const wod = await WorkoutSharing.decodeWod(
    legacyLink({
      v: 1,
      t: XSS,
      f: 'AMRAP',
      m: 12,
      it: [
        {
          id: knownId,
          fk: 'AMRAP',
          rd: XSS,
          pt: XSS,
          lb: XSS,
          emb: XSS,
          alt: { id: otherId, txt: `"><img src=x onerror=alert(2)>` },
          sc: { id: otherId, txt: XSS, nt: XSS }
        }
      ]
    })
  );
  assert.ok(wod, 'payload should decode');
  assert.equal(wod.items[0].prescriptionText, XSS);
  const item = { ...wod.items[0], isOptionalGear: true };
  const html = UI.renderWodItemHtml(item, 0) + UI._renderWodAltChipsHtml(item, 0);
  assert.ok(!html.includes('<img'), 'no raw <img> tag in rendered HTML');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'text is shown escaped');
  assert.ok(
    html.includes('title="Swap to &quot;&gt;&lt;img src=x onerror=alert(2)&gt;"'),
    'attribute value cannot be closed'
  );
});

test('legacy link with an unknown main movement ID is rejected', async () => {
  const wod = await WorkoutSharing.decodeWod(
    legacyLink({
      v: 1,
      f: 'AMRAP',
      m: 12,
      it: [
        { id: knownId, rd: '10' },
        { id: 'not-a-real-movement', rd: '10' }
      ]
    })
  );
  assert.equal(wod, null);
});

test('legacy link drops unknown alt/scale movement IDs instead of using MOVEMENTS_DB[0]', async () => {
  const wod = await WorkoutSharing.decodeWod(
    legacyLink({
      v: 1,
      f: 'AMRAP',
      m: 12,
      it: [{ id: knownId, rd: '10', alt: { id: 'nope', txt: 'x' }, sc: { id: 'nope', txt: 'y' } }]
    })
  );
  assert.ok(wod);
  const item = wod.items[0];
  assert.notEqual(item.alternative?.text, 'x');
  assert.notEqual(item.scaleDown?.text, 'y');
  if (item.alternative) assert.notEqual(item.alternative.movement.id, 'nope');
  if (item.scaleDown) assert.notEqual(item.scaleDown.movement.id, 'nope');
});

test('legacy link validation: types, lengths and enums', async () => {
  assert.equal(
    await WorkoutSharing.decodeWod(legacyLink({ v: 1, f: 'HACK', it: [{ id: knownId }] })),
    null
  );
  assert.equal(await WorkoutSharing.decodeWod(legacyLink({ v: 1, f: 'AMRAP', it: [] })), null);
  const wod = await WorkoutSharing.decodeWod(
    legacyLink({
      v: 1,
      f: 'EMOM',
      m: 10,
      t: 'x'.repeat(5000),
      in: 'evil',
      dc: { a: 1 },
      st: ['a'],
      it: [{ id: knownId, fk: 'BAD', rd: { toString: 1 }, pt: 42 }]
    })
  );
  assert.ok(wod);
  assert.equal(wod.title.length, 200);
  assert.equal(wod.intensity, 'standard');
  assert.equal(wod.durationCategory, undefined);
  assert.equal(wod.stimulus, undefined);
  assert.equal(wod.items[0].formatKey, 'EMOM');
  assert.equal(typeof wod.items[0].repsDisplay, 'string');
  assert.equal(wod.items[0].prescriptionText, '');
});

test('current binary v2 link round-trips a generated workout', async () => {
  for (let i = 0; i < 25; i++) {
    const wod = WorkoutGenerator.generate();
    const url = await WorkoutSharing.createShareUrl(wod, 'https://niosus.github.io/wod-generator/');
    const payload = new URL(url).searchParams.get('wod');
    assert.ok(
      payload && !payload.startsWith('u.') && !payload.startsWith('z.'),
      'uses binary format'
    );
    const decoded = await WorkoutSharing.decodeWod(payload);
    assert.ok(decoded, `decodes: ${payload}`);
    assert.equal(decoded.format, wod.format);
    assert.deepEqual(
      decoded.items.map((it) => it.movement.id),
      wod.items.map((it) => it.movement.id)
    );
    assert.equal(await WorkoutSharing.encodeWod(decoded), payload, 're-encodes to the same link');
  }
});

test('legacy links produced by the app itself still decode after validation', async () => {
  const origBinary = WorkoutSharing.encodeWodBinary;
  WorkoutSharing.encodeWodBinary = () => null; // force the old JSON (z./u.) encoder
  try {
    for (let i = 0; i < 25; i++) {
      const wod = WorkoutGenerator.generate();
      const payload = await WorkoutSharing.encodeWod(wod);
      assert.ok(payload.startsWith('z.') || payload.startsWith('u.'));
      const decoded = await WorkoutSharing.decodeWod(payload);
      assert.ok(decoded, `legacy payload decodes (${wod.title})`);
      assert.equal(decoded.title, wod.title);
      assert.equal(decoded.format, wod.format);
      assert.deepEqual(
        decoded.items.map((it) => it.movement.id),
        wod.items.map((it) => it.movement.id)
      );
      assert.deepEqual(
        decoded.items.map((it) => it.prescriptionText),
        wod.items.map((it) => it.prescriptionText)
      );
    }
  } finally {
    WorkoutSharing.encodeWodBinary = origBinary;
  }
});
