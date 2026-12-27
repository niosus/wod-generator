// One-off generator for test/fixtures/structure-baseline.json: how v4.3.1, the
// last release before the second set of rep rules, picks moves and counts reps.
// Frozen: do NOT regenerate. test/old-links.test.js checks that links from
// before still show the same reps, also after an edit, and
// test/workout-structure.test.js compares how often each move comes up.
//
// It was run against an extracted copy of that release:
//   git archive 58a598d src test | tar -x -C /tmp/wodroll-4.3.1
//   node test/fixtures/make-structure-baseline.mjs /tmp/wodroll-4.3.1
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bigSwapShare, editsOfLink, moveShares, rollMany, setups } from '../helpers/structure.js';

const root = path.resolve(process.argv[2]);
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
await load('test/setup-globals.js');
const core = await load('src/core/index.js');

const ROLLS = 9000;
const shares = {};
for (const setup of Object.keys(setups(core))) {
  shares[setup] = moveShares(rollMany(core, setup, ROLLS, 11));
}
const bigSwaps = {};
for (const setup of ['default', 'full']) {
  bigSwaps[setup] = bigSwapShare(core, rollMany(core, setup, ROLLS, 12, { format: 'FOR_TIME' }));
}
const { rolls } = JSON.parse(
  fs.readFileSync(new URL('./v4.0.8-encodings.json', import.meta.url), 'utf8')
);
const oldLinks = [];
for (const roll of rolls) oldLinks.push(await editsOfLink(core, roll));

const line = (v) => JSON.stringify(v);
fs.writeFileSync(
  new URL('./structure-baseline.json', import.meta.url),
  `{"version": "4.3.1", "rolls": ${ROLLS},\n"bigSwapShare": ${line(bigSwaps)},\n"shares": {\n${Object.entries(
    shares
  )
    .map(([k, v]) => `"${k}": ${line(v)}`)
    .join(',\n')}\n},\n"oldLinks": [\n${oldLinks.map(line).join(',\n')}\n]}\n`
);
