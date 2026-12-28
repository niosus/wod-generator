# Better-structured workouts: build plan

Work through the tasks in order and tick each step. Every task ends with passing tests.

**Goal:** Rolled workouts have sensible move order, gear, reps and fun names, while every
link shared before keeps its reps and name.

**Architecture:** The scoring of a set of moves, the new rep rules and the name picking
each get a small module of pure functions. `WorkoutGenerator` calls them. A workout made
with the new rep rules carries `repRules: 2`; without that field, today's code runs
unchanged. A named workout carries `nameId`. Links store both.

**Tech stack:** ES modules, lit-html, `node:test`, Playwright, Biome. No new dependencies.

**Spec:** [workout structure design](../specs/2026-12-27-workout-structure-design.md),
[workout names](../specs/2026-12-27-workout-names.md)

## Three pull requests

|                                  | Tasks | Version |
| -------------------------------- | ----- | ------- |
| A. Seconds per calorie           | 1     | patch   |
| B. Move choice, rep rules, links | 2-6   | minor   |
| C. Names                         | 7-9   | minor   |

They are stacked: each branch starts from the one before it, and they merge in order.

## One change to the approved design

Section 2 says EMOM calories keep today's reps, and section 4 shows that 15 calories take
58 seconds, so they leave no rest. About 13% of full-gym EMOMs have calories. This plan
sets them to **10** (8 at lower, 12 at higher intensity), about 40 seconds. Task 3 does it
and updates the design. The owner approved this.

## Global constraints

- Rules 1 is today's code. Its output must not change for any input.
- Benchmarks and workouts without `repRules` use rules 1.
- `test/fixtures/share-registry.json`, `legacy-catalog-links.json` and
  `v4.0.8-encodings.json` must not change.
- `generateWorkout()` stays pure: randomness only from `ctx.rng`, no globals, no writes.
- Scoring rules are preferences. Any pool with at least one move gives a workout.
- Classes: light = intensity <= 1.3 without `upper_push`/`upper_pull` in `muscleFocus`;
  hard = intensity >= 2.4; medium = the rest. A missing intensity counts as 1.8.
- Name numbers are append-only: never reorder, reuse or remove one. Names are at most 24
  characters, with no jokes about bodies, injuries or beginners.
- Before each pull request: `npm run lint`, `npm test`, `npm run build`,
  `npm run test:e2e`, then the `bump-version` skill.

## Review focus

Likely problems the design does not spell out. Each has a test in the task named.

1. A timer saved before the update is restored after it: same moves and same reps (Task 4).
2. Someone opens a new link and changes the intensity or swaps a move: they get what the
   sender would get (Task 4).
3. Only one to three moves are enabled, all for the same muscles: a workout still appears,
   quickly (Task 5).
4. A link carries a name number this version doesn't know, or is cut short: it opens with
   today's naming, never blank (Task 9).
5. A swap changes the name: the heading, the open timer and a new share link all show the
   new one (Tasks 8 and 9).

## Files

| File                                              | Job                                                   |
| ------------------------------------------------- | ----------------------------------------------------- |
| `src/generator/rep-rules.js` (new)                | Move classes and everything that only rules 2 does    |
| `src/generator/set-score.js` (new)                | The list of scoring rules, scoring, best order        |
| `src/generator/workout-names.js` (new)            | Which names fit, picking one, checking one still fits |
| `src/data/workout-names.js` (new)                 | Numbered names, and which moves each belongs to       |
| `src/generator/workout-generator.js`              | Calls the modules above                               |
| `src/sharing/workout-sharing.js`                  | Two new link flags, two new text-format keys          |
| `src/state/app-state.js`                          | Remembers the last 20 names                           |
| `src/ui/workout-card.js`, `src/ui/ui.js`          | New name after a swap                                 |
| `test/fixtures/make-structure-baseline.mjs` (new) | Records how v4.3.1 behaves                            |

---

# Pull request A

### Task 1: Seconds per calorie

**Files:** Modify `src/data/movements.js`. Create `test/erg-timing.test.js`.

Concept2 publishes watts = 2.80 / (seconds per metre)^3. The calorie formula, calories per
hour = watts x 3.4416 + 300, comes from other sites; Concept2's own calculator page only
confirms the 300. Bike metres count half, because its pace is per 1,000 m.

- [ ] **Step 1: Write the failing test**

```js
const secPerCal = (secPerM) => 3600 / ((2.8 / secPerM ** 3) * 3.4416 + 300);
for (const [cal, meters, share] of [
  ['row_erg_cal', 'row_erg_meters', 1],
  ['ski_erg_cal', 'ski_erg_meters', 1],
  ['bike_erg_cal', 'bike_erg_meters', 2]
]) {
  test(`${cal} takes as long per calorie as ${meters} implies`, () => {
    assert.ok(Math.abs(byId(cal).repSec - secPerCal(byId(meters).repSec * share)) < 0.1);
  });
}
```

- [ ] **Step 2:** Run `node --test test/erg-timing.test.js`. Expected: 3 failures (2.5 against about 3.9, 3.9 and 4.2).
- [ ] **Step 3:** Set `repSec` to `3.9` for `row_erg_cal` and `ski_erg_cal`, `4.2` for
      `bike_erg_cal`. Running stays at 0.25 (4:10 per km): nothing we read measures running
      pace inside a workout.
- [ ] **Step 4:** Run `npm test`. Expected: PASS with no snapshot change, since no app code reads `repSec` yet.
- [ ] **Step 5:** Bump `patch` and commit, with the two design documents and this plan:
      `fix(data): realistic seconds per calorie on the ergs`.

---

# Pull request B

### Task 2: Record today's behaviour

**Files:** Create `test/fixtures/make-structure-baseline.mjs`,
`test/fixtures/structure-baseline.json`, `test/helpers/structure.js`,
`test/old-links.test.js`. Modify `test/share-registry.test.js`.

**Produces:**

- `test/helpers/structure.js`: `SETUPS` (`default`, `bodyweight`, `barbell`, `full`
  equipment states; `barbell` is bodyweight plus barbell, pull-up bar and rower),
  `rollMany(generateWorkout, setup, n, seed)` (algorithmic mode, short/medium/long in
  turn, `mulberry32`), `leadingNumber(item)` (first number in `repsDisplay`),
  `swapStats(WorkoutGenerator, wods)`.
- `structure-baseline.json`: `{ version, rolls: 9000, shares: { [setup]: { [id]: share } },
  bigSwapShare: { default, full }, oldLinks: [{ payload, high, moderate, swapped }] }`.
  The last three are each workout's `repsDisplay` list after that one edit.

- [ ] **Step 1:** Write the helper and the script. `swapStats` replaces the first move of
      each medium or long For Time workout (not couplets) with another of the same pattern and
      equipment, and returns the share where another row's reps moved by more than 25%.
      `oldLinks` covers every roll in `v4.0.8-encodings.json`, using that test's `setState`.
- [ ] **Step 2:** Run it on unchanged code and commit the JSON. Expected: `bigSwapShare`
      near 0.15 in both setups.
- [ ] **Step 3:** Write `test/old-links.test.js`: for each entry, decode the payload, make
      each edit, and assert the `repsDisplay` list equals the stored one.
- [ ] **Step 4:** The test "rolled workouts: byte-identical to v4.0.8..." rolls new
      workouts from a seed, so Task 5 would break it. Change its input to
      `await WorkoutSharing.decodeWod(roll.payload)` after `setState(roll)`. Keep every
      assertion. Checked on v4.3.1: 41 identical, 67 shorter, none longer.
- [ ] **Step 5:** Run `npm test`. Expected: PASS. Commit: `test: pin today's reps and move shares`.

### Task 3: Rep rules 2, not used yet

**Files:** Create `src/generator/rep-rules.js`, `test/rep-rules.test.js`. Modify
`src/generator/workout-generator.js` and the design (EMOM calories).

**Produces:**

- `REP_RULES = 2`, `moveClass(mov): 'light'|'medium'|'hard'`
- `repsV2(gen, mov, formatKey, context): number`, where `gen.repsV1` gives today's count
- `roundsForCap(gen, moves, context): number`
- `deathByStep(mov, tier): number|null` (null means use today's scheme)
- `WorkoutGenerator.repsV1(...)`: today's `calculateDynamicReps` body, moved unchanged
- `calculateDynamicReps(mov, formatKey, context)`: `repsV2` when `context.repRules === 2`,
  else `repsV1`
- `getAscendingEmomScheme(mov, tier, repRules)`, and
  `buildAlgorithmicWodMetadata({ ..., repRules })`
- `buildWodContext(wod)` copies `wod.repRules`; `rescaleWodIntensity` passes it on

- [ ] **Step 1: Write the failing tests.** Counts are lower / standard / higher intensity.

| Workout                                                          | Move            | Rules 1  | Rules 2  |
| ---------------------------------------------------------------- | --------------- | -------- | -------- |
| EMOM 16 min, 8 rounds, with push-ups                             | `high_knees`    | 30/40/50 | 46/56/60 |
| same                                                             | `pushups`       | 12/15/18 | 12/15/18 |
| EMOM 16 min, 8 rounds, with push-ups                             | `air_squats`    | 16/20/25 | 20/25/30 |
| EMOM 16 min, 8 rounds, with push-ups                             | `double_unders` | 35/45/60 | 45/55/60 |
| EMOM 16 min, 8 rounds, with push-ups                             | `single_unders` | 60/75/95 | 60/75/95 |
| EMOM 16 min, 8 rounds, with push-ups                             | `row_erg_cal`   | 12/15/18 | 8/10/12  |
| For Time 16 min, 3 rounds: `kb_swings`, `bb_thrusters`, `situps` | `kb_swings`     | 16/20/25 | 20/30/35 |
| same                                                             | `bb_thrusters`  | 10/12/15 | 13/15/19 |
| same                                                             | `situps`        | 18/22/30 | 25/30/45 |

```js
test('Death By steps', () => {
  const steps = (id) => TIERS.map((t) => deathByStep(byId(id), t));
  assert.deepEqual(steps('mountain_climbers'), [4, 5, 6]);
  assert.deepEqual(steps('air_squats'), [2, 3, 4]);
  assert.deepEqual(steps('kb_swings'), [2, 3, 4]);
  assert.deepEqual(steps('pushups'), [1, 2, 3]);
  assert.deepEqual(steps('burpees'), [1, 1, 2]);
  assert.deepEqual(steps('double_unders'), [null, null, null]);
  assert.deepEqual(steps('row_erg_cal'), [null, null, null]);
});
test('no repRules means rules 1', () => {
  /* every row above without repRules gives the Rules 1 column */
});
```

Also assert that short For Time, AMRAP, INTERVALS and 21-15-9 give the same under both rules.

- [ ] **Step 2:** Run `node --test test/rep-rules.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.**
  - Rotating EMOM, light, counted in reps, jump rope included: the larger of `repsV1` and
    30 s of work times 0.8 / 1 / 1.25, snapped with `snapToStandardReps(x, 'reps', 3, 60)`.
  - EMOM calories: 8 / 10 / 12.
  - Medium and long For Time: multiply `repsV1` by the factor below. Under 1.05, keep `repsV1`.
    Then round metres to 100, seconds to 5 (at most 90), reps of 20 or more to 5. Reps stop
    at 120 / 60 / 50 for light / medium / hard, or at `repsV1` if that is higher. Finish
    with `ensureEvenUnilateralValue`.

```js
// Seconds are repsV1 x repSec at standard intensity, so changing the intensity
// does not change the factor. Hard moves rise first, and at most a quarter.
const target = (context.totalMinutes * 60 * 0.4) / context.rounds;
const hardFactor = clamp(target / (hardSec + otherSec), 1, 1.25);
const otherFactor = Math.max(1, (target - hardSec * hardFactor) / otherSec);
// light moves and metres: at most 2; every other move: at most 1.4
```

- `roundsForCap`: `clamp(Math.round(capMinutes * 24 / secondsOfOneRound), 3, 8)`, from
  `repsV1` at standard intensity.
- `deathByStep`: light = first of 2, 3, 4, 5, 10 where `step * 12 * repSec >= 40`, else 10.
  Medium 2, `kb_swings` and `wall_balls` 3, hard 1. Then -1 / 0 / +1 by intensity, at least 1.
- Rotating EMOM advice under rules 2: "Light moves take 30-40 seconds. Hard ones finish
  sooner, so use the rest of the minute to breathe."
- [ ] **Step 4:** Run `npm test`. Expected: PASS, snapshots unchanged, `old-links.test.js` still green.
- [ ] **Step 5:** Commit: `feat(generator): second set of rep rules`.

### Task 4: Links remember the rules

**Files:** Modify `src/sharing/workout-sharing.js`. Create `test/rep-rules-links.test.js`.

**Consumes:** `REP_RULES`, `calculateDynamicReps` with `context.repRules`.

**Produces:** override flag `4` = rules 2 in the binary format; key `rr: 2` in the text
format. Decoded workouts have `repRules: 2` or no such field.

- [ ] **Step 1: Write the failing tests**, on hand-built rules 2 workouts for each format,
      21-15-9 and Death By:
  - decode(encode(wod)) has `repRules: 2` and the same `repsDisplay` list, and encoding it
    again gives the same payload
  - after `rescaleWodIntensity` to each tier, and after the same swap, sender and receiver
    have the same `repsDisplay` lists
  - a count the user pinned survives, also when it equals the rules 1 count
  - with `encodeWodBinary` returning null, the text format gives the same results
  - text data with `rr: 'x'` or `rr: 3` opens as rules 1
  - benchmarks encode to the same bytes as before
  - a timer snapshot holding a v4.0.8 payload restores with that fixture's reps
- [ ] **Step 2:** Run `node --test test/rep-rules-links.test.js`. Expected: FAIL, `repRules` undefined.
- [ ] **Step 3: Implement.**
  - Encoding rules 2: always write the override byte with flag 4. An item's real count is
    `customScheme ?? rules 2 count`. Write it when it differs from the rules 1 count.
    INTERVALS items are never written. Couplets keep today's comparison.
  - Decoding rules 2: an item's real count is the written one, or the rules 1 count. If it
    equals the rules 2 count, set `customScheme: null`; otherwise keep it.
  - Pass `repRules` to every context and to `buildAlgorithmicWodMetadata`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(share): links keep the rep rules they were made with`.

### Task 5: Choose better sets of moves

**Files:** Create `src/generator/set-score.js`, `test/set-score.test.js`. Modify
`src/generator/workout-generator.js`, `test/__snapshots__/generator.json`,
`e2e/app.spec.js`.

**Produces:**

- `SET_RULES: { id, weight, count(moves, opts) }[]`, with
  `opts = { repeats, chipper, limitGear }`
- `scoreSet(moves, opts): number`, `bestOrder(moves, opts): { moves, score }`
- `selectBalancedMovements(pool, count, { repeats = true, chipper = false } = {})`

- [ ] **Step 1: Write the failing tests**

```js
const s = (ids, opts) => scoreSet(ids.map(byId), { repeats: true, limitGear: true, ...opts });
assert.equal(s(['air_squats', 'pushups', 'situps']), 0);
assert.equal(s(['air_squats', 'wall_sit', 'pushups']), 3);
assert.equal(s(['pushups', 'air_squats', 'db_push_press']), 4); // 3 + a third of 3
assert.equal(s(['pushups', 'air_squats', 'db_push_press'], { repeats: false }), 3);
assert.equal(s(['kb_swings', 'pushups', 'row_erg_cal', 'box_jumps']), 2); // three kinds of gear
assert.equal(s(['kb_swings', 'pushups', 'row_erg_cal', 'box_jumps'], { limitGear: false }), 0);
const best = bestOrder(['situps', 'plank', 'air_squats'].map(byId), { repeats: true });
assert.deepEqual(
  best.moves.map((m) => m.id),
  ['situps', 'air_squats', 'plank']
);
```

Also one case each for: two bar weights 3, two dumbbell weights 1, two holds 2, a barbell
lift late in a chipper 0.3. And for pools of 1, 2 and 3 moves that all use quads: every
format and length gives a workout, and 200 rolls finish within a second.

- [ ] **Step 2:** Run `node --test test/set-score.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the penalty table from section 1 of the design, one rule per
      row. `repeats` is true for AMRAP, EMOM and round workouts; it is false for chippers,
      Tabata and 21-15-9. The last-first rule needs three or more moves.
      `selectBalancedMovements`: today's body becomes `rollMoves(pool, count, lead = null)`,
      which places the lead first and skips its pattern. Roll once and pick a random move from
      it as the lead. Turn the gear rule off when `rng() < 0.15`. Then roll up to 12 sets,
      order each, stop below 1, else keep the lowest. With `count` 1, return the first roll.
- [ ] **Step 4:** Run `npm run test:update-snapshots`, read through the diff, then
      `npm test`. Expected: PASS, and only `generator.json` changed.
- [ ] **Step 5:** The first seeded workout changes, so update the title expected in
      `e2e/app.spec.js`. Commit: `feat(generator): keep the best of several sets of moves`.

### Task 6: Use rules 2 for new workouts, and release

**Files:** Modify `src/generator/workout-generator.js`, `test/__snapshots__/generator.json`,
`e2e/app.spec.js`, `e2e/__screenshots__/`. Create `test/workout-structure.test.js`.

**Consumes:** everything from Tasks 2-5.

- [ ] **Step 1: Write the failing acceptance test:** 3,000 seeded rolls for each of the
      four setups, under 20 seconds in all with the extra rolls below. Per setup:
  - every workout has `repRules: 2`
  - neighbours clash (score 2 or more for a neighbouring pair) in under 2% of workouts, and
    bar weights differ in under 3%
  - no light EMOM move counted in reps is under 25 s of work
  - no couplet has a hold when the pool has two other moves
  - chippers have 5 moves when medium and 6 when long, or the whole pool if it is smaller
  - medium and long rounds: median work is 38-43% of the cap, and under 5% exceed 46%. Use
    1,500 extra For Time rolls per length: the mixed rolls give too few to measure 5%
  - every move that appears in the baseline appears, at 0.33 to 2.5 times its share there
  - no count is above both its class limit and its rules 1 count
  - `swapStats` is at most the baseline plus 0.015, which allows for sampling
  - the workout counter equals the number of distinct move sets in 20,000 rolls of a
    six-move pool, for medium and long For Time
- [ ] **Step 2:** Run `node --test test/workout-structure.test.js`. Expected: FAIL on `repRules`.
- [ ] **Step 3: Implement.** In `generateAlgorithmicWod`, add `repRules: REP_RULES` to every
      context and returned workout. Chippers take `Math.min(pool.length, long ? 6 : 5)` moves.
      Round workouts use `roundsForCap`. A 21-15-9 uses the pool without holds if that leaves
      two. `_getAlgorithmicStationCounts` and `getSelectionWorkoutStats` follow both.
- [ ] **Step 4:** Update the snapshots as in Task 5 and run `npm test`. Expected: PASS.
- [ ] **Step 5:** Open new links in the released version: unpack `v4.3.1` with
      `git archive 58a598d src test`, extend `test/fixtures/check-old-build.mjs` to compare
      300 new links, and run it. Expected: same moves and reps in all 300.
- [ ] **Step 6:** Run the full set of checks and re-render the screenshots with
      `npm run test:e2e:update-screenshots`. Start the dev server and roll each format and
      length. Ask the owner to try it on a phone: a roll should feel instant (under 100 ms).
- [ ] **Step 7:** Bump `minor` and commit:
      `feat(generator): better structured workouts and rep counts`.

---

# Pull request C

### Task 7: The names and how one is picked

**Files:** Create `src/data/workout-names.js`, `src/generator/workout-names.js`,
`test/workout-names.test.js`. Modify `.agents/skills/add-movement/SKILL.md`.

**Produces:**

- `WORKOUT_NAMES: string[]` (the index is the name number), `RETIRED_NAMES: Set<number>`,
  `NAME_RULES: { kind: 'move'|'pair'|'gear', moves: string[], with?: string[], names: string[] }[]`
- `nameText(nameId): string|null`
- `nameFits(nameId, moves): boolean`
- `pickName(moves, { rng, recentNames = [] }): number|null`

- [ ] **Step 1: Write the failing tests:** 413 unique names, all at most 24 characters and
      none equal to a benchmark title. Every rule uses known move ids and names. Every move
      has at least five names from `move` and `gear` rules. A saved copy of the list
      (`test/fixtures/workout-names.json`) must be the exact start of `WORKOUT_NAMES`. Then:

```js
test('the hardest move decides', () => {
  /* 500 picks for air_squats + bb_thrusters all fit bb_thrusters */
});
test('pair names are twice as likely, gear names a third as likely', () => {
  /* 20,000 picks, within 15% */
});
test('recent names are skipped, then another move decides', () => {
  const id = pickName(moves, { rng, recentNames: allNamesFor('bb_thrusters', moves) });
  assert.ok(nameFits(id, [byId('air_squats')]));
});
test('when every name is recent, one is still picked', () => {
  /* not null */
});
test('retired names are never picked but still have text', () => {
  /* via an injected set */
});
```

- [ ] **Step 2:** Run `node --test test/workout-names.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Turn `docs/specs/2026-12-27-workout-names.json` (names in
      number order, rules with explicit move ids) into the data module, leaving out any the
      owner struck from the table, then delete the JSON. Weights: pair 6, move 3, gear 1; a name in
      several rules takes the highest. Main move: highest intensity, random among ties. If all
      its names are recent, repeat with the remaining moves; if none is left, ignore the
      recent list. `nameFits` is true when any move, or both moves of a pair, are in the workout.
- [ ] **Step 4:** Run the tests. Expected: PASS. Add to the add-movement checklist: "Give a
      new move at least five names; add new names at the end of the list."
- [ ] **Step 5:** Commit: `feat(names): list of workout names tied to moves`.

### Task 8: Name each roll, and rename after a swap

**Files:** Modify `src/generator/workout-generator.js`, `src/state/app-state.js`,
`src/ui/workout-card.js`, `src/ui/ui.js`, `test/app-state-validation.test.js`,
`test/workout-card-dom.test.js`, `test/generator-pure.test.js`.

**Consumes:** Task 7. **Produces:**

- `wod.nameId?: number`, with `wod.title === nameText(wod.nameId)`
- `generateWorkout(settings, { ..., recentNames = [] })`
- `WorkoutGenerator.nameWorkout(wod)` and `WorkoutGenerator.renameAfterSwap(wod)`
- `AppState.recentNames: number[]` (saved with the preferences, at most 20) and
  `AppState.addRecentWorkout(sig, nameId)`

- [ ] **Step 1: Write the failing tests:**
  - 2,000 rolls that feed back `recentNames`: each name fits, and none repeats within 20
  - benchmarks and Death By have no `nameId` and today's titles
  - 1,000 swaps: a name that still fits stays, otherwise the new one fits. A swapped Death
    By gets the new move's title. Benchmarks and workouts opened without a `nameId` keep theirs
  - `sanitizePrefs` keeps only whole numbers that exist, the last 20, without duplicates;
    bad data leaves the other preferences alone
  - after a swap on the card, `#wodTitle` shows the new name
- [ ] **Step 2:** Run the four test files. Expected: FAIL on `nameId`.
- [ ] **Step 3: Implement.** Name only the workout that `generateFromContext` returns, not
      each candidate. `swapRowMovement` and `applyLadderMovementToWod` call `renameAfterSwap`.
      `updateWodRow` in `ui.js` updates the heading and passes `nameId` to `addRecentWorkout`, so a
      roll still saves the preferences once. The timer's title comes from `wod.title`; refresh it
      if the timer is open.
- [ ] **Step 4:** Update the snapshots (only titles and `nameId` may change) and run
      `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(names): every rolled workout gets a fitting name`.

### Task 9: Links carry the name, and release

**Files:** Modify `src/sharing/workout-sharing.js`, `test/rep-rules-links.test.js`,
`test/fixtures/check-old-build.mjs`, `e2e/app.spec.js`, `e2e/__screenshots__/`.

**Produces:** override flag `8` = two bytes at the very end, high byte first, holding the
name number. Text format key `nn`.

- [ ] **Step 1: Write the failing tests:**
  - 300 rolled workouts give the receiver the same title, `nameId`, moves and reps
  - after a swap, a new link carries the new name
  - an unknown number, or a link cut before its last byte, opens with today's naming and no `nameId`
  - with `nameId`, no title text is written; a workout without one encodes as before
  - text data with `nn: -1`, `nn: 'x'` or an unknown number keeps its `t` title
  - the average link is at most 18 characters
- [ ] **Step 2:** Run `node --test test/rep-rules-links.test.js`. Expected: FAIL on the title.
- [ ] **Step 3:** Implement flag 8 and `nn`.
- [ ] **Step 4:** Repeat the v4.3.1 check from Task 6. Expected: same moves and reps in all
      300; that version shows its own names.
- [ ] **Step 5:** In `e2e/app.spec.js`, extend the copy-link test: swap a move, copy the
      link, open it in a new page, and expect the same title and reps.
- [ ] **Step 6:** Run the full set of checks, re-render the screenshots, and start the dev
      server for the owner.
- [ ] **Step 7:** Bump `minor` and commit: `feat(share): links carry the workout name`.
