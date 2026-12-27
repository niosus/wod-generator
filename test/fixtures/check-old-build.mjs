// What does an OLD build do with links this build writes?
//
//   git archive <commit> src test | tar -x -C /tmp/old
//   node test/fixtures/check-old-build.mjs /tmp/old
//
// Writes version-3 ?wod= and ?cfg= links with the current build, then opens
// them through the old build's own URL loaders (loadWodFromUrl /
// loadConfigFromUrl, the functions the app calls on start-up) in a child
// process, and prints what it got. For contrast it also opens the same ?wod=
// payload relabelled as version 2, which is what this change would have
// produced without the version bump.
//
// It also rolls 300 workouts and counts how many open in the old build with the
// same movements and reps.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const self = fileURLToPath(import.meta.url);

if (process.argv[2] === '--open') {
  const [, , , root, json] = process.argv;
  const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
  await load('test/setup-globals.js');
  const { WorkoutSharing } = await load('src/core/index.js');
  const warnings = [];
  console.warn = (...a) => warnings.push(a.map(String).join(' ').slice(0, 80));
  const results = [];
  for (const { name, param, payload } of JSON.parse(json)) {
    warnings.length = 0;
    globalThis.window = {
      location: { search: `?${param}=${payload}`, hash: '', href: `https://x/?${param}=${payload}` }
    };
    let result;
    let reps;
    try {
      const r =
        param === 'wod'
          ? await WorkoutSharing.loadWodFromUrl()
          : WorkoutSharing.loadConfigFromUrl();
      if (param === 'wod' && r) reps = r.items.map((i) => `${i.movement.id} ${i.repsDisplay}`);
      result =
        r === null
          ? 'null (refused: app rolls a fresh workout / keeps local setup)'
          : param === 'wod'
            ? `opened: ${r.title} [${r.items.map((i) => i.movement.id).join(', ')}]`
            : `applied: ${r.excludedMovements.size} exclusions`;
    } catch (err) {
      result = `THREW ${err}`;
    }
    results.push({ name, result, warnings: [...warnings], ...(reps ? { reps } : {}) });
  }
  // Exit only once the pipe has taken it all.
  await new Promise((done) => process.stdout.write(JSON.stringify(results), done));
  process.exit(0);
}

const oldRoot = path.resolve(process.argv[2]);
const here = path.join(path.dirname(self), '../..');
await import(pathToFileURL(path.join(here, 'test/setup-globals.js')).href);
const { WorkoutSharing, AppState, MOVEMENTS_DB, generateWorkout, DEFAULT_EQUIPMENT_STATES } =
  await import(pathToFileURL(path.join(here, 'src/core/index.js')).href);

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const wod = {
  format: 'AMRAP',
  intensity: 'standard',
  durationCategory: 'medium',
  minutes: 20,
  rounds: 0,
  items: ['pushups', 'wall_walks', 'air_squats'].map((id) => ({
    movement: byId(id),
    customScheme: null,
    isOptionalGear: false
  }))
};
const v3 = await WorkoutSharing.encodeWod(wod);
const bytes = WorkoutSharing.fromBase64Url(v3);
bytes[0] = (bytes[0] & ~7) | 2;
const relabelled = WorkoutSharing.toBase64Url(bytes);

AppState.includeHardMovements = false;
AppState.initDefaultExclusions();
AppState.excludedMovements.add(MOVEMENTS_DB[MOVEMENTS_DB.length - 1].id);
const cfg = WorkoutSharing.encodeConfig(AppState);

const links = [
  { name: `v3 ?wod= (pushups, wall_walks, air_squats): ${v3}`, param: 'wod', payload: v3 },
  { name: `same bytes labelled v2: ${relabelled}`, param: 'wod', payload: relabelled },
  { name: `v3 ?cfg= (last movement excluded): ${cfg}`, param: 'cfg', payload: cfg }
];
const openInOldBuild = (list) =>
  JSON.parse(
    execFileSync(process.execPath, [self, '--open', oldRoot, JSON.stringify(list)], {
      encoding: 'utf8',
      maxBuffer: 1e8
    })
  );
console.log(JSON.stringify(openInOldBuild(links), null, 2));

const { mulberry32 } = await import(
  pathToFileURL(path.join(here, 'test/helpers/seeded-random.js'))
);
const rng = mulberry32(1);
const allGear = Object.fromEntries(
  Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [k, 'available'])
);
const rolls = [];
for (let i = 0; i < 300; i++) {
  const rolled = generateWorkout(
    {
      mode: 'algorithmic',
      duration: ['short', 'medium', 'long'][i % 3],
      equipmentStates: i % 2 ? allGear : DEFAULT_EQUIPMENT_STATES
    },
    { rng }
  );
  rolls.push({
    name: rolled.title,
    param: 'wod',
    payload: await WorkoutSharing.encodeWod(rolled),
    reps: rolled.items.map((it) => `${it.movement.id} ${it.repsDisplay}`)
  });
}
const opened = openInOldBuild(rolls.map(({ reps: _reps, ...link }) => link));
const wrong = rolls.filter((r, i) => JSON.stringify(r.reps) !== JSON.stringify(opened[i].reps));
console.log(`rolled workouts: ${rolls.length - wrong.length} of ${rolls.length} open the same`);
for (const w of wrong.slice(0, 5)) console.log('  differs:', w.name, w.payload);
const chars = rolls.reduce((n, r) => n + r.payload.length, 0) / rolls.length;
console.log(`average link: ${chars.toFixed(1)} characters`);
