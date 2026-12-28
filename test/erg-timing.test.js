// An erg calorie takes as long as the metres the app expects in the same time.
// Concept2 publishes watts = 2.80 / (seconds per metre)^3. Its monitors show
// calories per hour = watts x 3.4416 + 300. Bike metres count half: its pace is
// per 1,000 m where the rower's and ski erg's is per 500 m.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVEMENTS_DB } from '../src/data/index.js';

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const secPerCal = (secPerMetre) => 3600 / ((2.8 / secPerMetre ** 3) * 3.4416 + 300);

for (const [cal, metres, paceFactor] of [
  ['row_erg_cal', 'row_erg_meters', 1],
  ['ski_erg_cal', 'ski_erg_meters', 1],
  ['bike_erg_cal', 'bike_erg_meters', 2]
]) {
  test(`${cal} takes as long per calorie as ${metres} implies`, () => {
    const expected = secPerCal(byId(metres).repSec * paceFactor);
    const actual = byId(cal).repSec;
    assert.ok(Math.abs(actual - expected) < 0.1, `${actual} s, expected ${expected.toFixed(2)} s`);
  });
}
