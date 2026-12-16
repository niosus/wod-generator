import fs from 'node:fs';
import assert from 'node:assert/strict';

const UPDATE_HINT = 'If the change is intended, run: npm run test:update-snapshots';

/**
 * Keyed JSON snapshot stored next to the tests.
 *
 *   const snap = jsonSnapshot(new URL('./__snapshots__/x.json', import.meta.url));
 *   test('case', () => snap.check('case', value));
 *   after(() => snap.finish());
 *
 * With UPDATE_SNAPSHOTS=1 (`npm run test:update-snapshots`) the file is
 * rewritten from the current output instead of compared. A missing file is
 * written on first run locally, but fails in CI so an uncommitted snapshot
 * can never pass silently.
 */
export function jsonSnapshot(fileUrl) {
  const update = process.env.UPDATE_SNAPSHOTS === '1';
  const exists = fs.existsSync(fileUrl);
  const stored = exists ? JSON.parse(fs.readFileSync(fileUrl, 'utf8')) : {};
  const writing = update || !exists;
  const collected = {};

  return {
    check(key, value) {
      // Round-trip through JSON so undefined/functions/Sets compare like the file.
      const normalized = JSON.parse(JSON.stringify(value ?? null));
      collected[key] = normalized;
      if (writing) return;
      assert.ok(Object.hasOwn(stored, key), `No snapshot stored for "${key}". ${UPDATE_HINT}`);
      assert.deepStrictEqual(normalized, stored[key], `Snapshot "${key}" changed. ${UPDATE_HINT}`);
    },
    finish() {
      if (writing) {
        if (!exists && process.env.CI) {
          assert.fail(
            `Snapshot file ${fileUrl.pathname} is missing in CI. Generate and commit it.`
          );
        }
        fs.writeFileSync(fileUrl, JSON.stringify(collected, null, 2) + '\n');
        return;
      }
      assert.deepStrictEqual(
        Object.keys(collected).sort(),
        Object.keys(stored).sort(),
        `Snapshot cases were added or removed. ${UPDATE_HINT}`
      );
    }
  };
}
