// The file that lets links to wodroll.app open the iPhone app. Apple reads it from the site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the link file names the app and leaves the legal pages to the website', () => {
  const { applinks } = JSON.parse(read('../public/.well-known/apple-app-site-association'));
  assert.equal(applinks.details.length, 1);
  const [{ appIDs, components }] = applinks.details;
  assert.deepEqual(appIDs, ['84C6N7AS46.io.github.niosus.wodroll']);
  assert.deepEqual(components, [
    { '/': '/privacy*', exclude: true },
    { '/': '/terms*', exclude: true },
    { '/': '*' }
  ]);
});

test('the deploy keeps folders that start with a dot, and checks the file afterwards', () => {
  const workflow = read('../.github/workflows/deploy-pages.yml');
  const [, version] = workflow.match(/upload-pages-artifact@v(\d+)/);
  // From version 4 on it drops them unless told otherwise.
  assert.ok(Number(version) <= 3 || /include-hidden-files:\s*true/.test(workflow));
  assert.match(workflow, /https:\/\/wodroll\.app\/\.well-known\/apple-app-site-association/);
});
