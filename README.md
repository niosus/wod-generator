<p align="center">
  <a href="https://niosus.github.io/wod-generator/">
    <img src="./docs/banner.gif" alt="WODROLL — HIIT & Functional Fitness WOD Generator: animated stick figures doing a kettlebell swing, pull-up and squat" width="100%" />
  </a>
</p>

# WODROLL

<img src="./public/favicon.svg" align="right" width="72" height="72" hspace="16" alt="WODROLL Logo" />

**Biomechanical HIIT & Functional Fitness WOD Generator**

Generate competition-grade HIIT and Functional Fitness workouts tailored to your gear, skill level, and timeframe — powered by real-time multi-view stick-figure animations, collision-free scaling ladders, integrated workout timer, and compact URL &amp; PNG card sharing.

<br clear="both" />

[![Live App](https://img.shields.io/badge/LAUNCH_APP-Live_on_GitHub_Pages-38bdf8?style=for-the-badge&logo=vercel&logoColor=09090b&labelColor=09090b)](https://niosus.github.io/wod-generator/) [![Vite](https://img.shields.io/badge/Bundled_with-Vite_%2B_Tailwind-27272a?style=for-the-badge&labelColor=09090b)](./vite.config.js) [![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge&labelColor=09090b)](./LICENSE)

[![Kinematics Audit](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fniosus%2Fwod-generator%2Fbadges%2Fkinematics.json&style=for-the-badge&labelColor=09090b)](https://github.com/niosus/wod-generator/actions/workflows/ci.yml) [![Movements](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fniosus%2Fwod-generator%2Fbadges%2Fmovements.json&style=for-the-badge&labelColor=09090b)](./src/data/movements.js) [![Benchmarks](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fniosus%2Fwod-generator%2Fbadges%2Fbenchmarks.json&style=for-the-badge&labelColor=09090b)](./src/data/benchmarks.js)

[**Open Live App in Browser**](https://niosus.github.io/wod-generator/) · [**Development**](#development) · [**Architecture**](#architecture)

---

## ✨ What WODROLL Does

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ Smart HIIT Solver &amp; Live Scaling</h3>
      <ul>
        <li><b>3 Programming Modes:</b> <i>Mixed</i> (35% eligible benchmarks + generated), <i>Generated</i> (pure rules), and <i>Benchmarks</i>.</li>
        <li><b>5 Formats:</b> <code>ANY</code>, <code>AMRAP</code>, <code>EMOM</code>, <code>FOR TIME</code> (including <code>21-15-9</code> &amp; <code>15-12-9</code> descending couplets), and <code>TABATA</code> intervals.</li>
        <li><b>3 Time Domains:</b> Sprint/Short (<code>8–12m</code>), Classic Metcon (<code>14–20m</code>), and Engine/Hybrid (<code>24–40m</code>).</li>
        <li><b>Post-Roll Intensity Toggle:</b> Switch between <b>Moderate</b>, <b>Standard</b>, and <b>High</b> directly on the WOD card to rescale reps, distances, calories, and Tabata splits in place.</li>
        <li><b>LRU Deduplication:</b> Remembers recent workouts in <code>localStorage</code> so consecutive rolls stay fresh.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🦴 2D Skeletal Kinematics Engine</h3>
      <ul>
        <li><b>Animated Movements:</b> Multi-view (side &amp; front) 2D Canvas stick athlete animations driven by 2-bone analytical IK/FK solvers, splines, and smoothstep keyframes.</li>
        <li><b>Audited Invariants:</b> Tested for zero bone stretching, zero floor/box penetration, knee non-hyperextension, and <code>C⁰</code> continuity.</li>
        <li><b>Interactive Demo Modal:</b> Click any movement to inspect a larger live animation, biomechanical coaching cues, and scaling options.</li>
        <li><b>Movement Library:</b> Searchable browser for all movements filtered by pattern, difficulty, or gear.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📦 14-Item Gear Matrix &amp; Ladders</h3>
      <ul>
        <li><b>3-State Equipment Control:</b> Toggle <b>HAVE</b>, <b>OPT</b>, or <b>OFF</b> across multiple items (Bodyweight/Floor, Running Area, Pull-Up Bar, Gymnastic Rings, Parallel/Dip Bars, Kettlebell, Dumbbells, Barbell &amp; Plates, BikeErg, RowErg, SkiErg, Jump Rope, Plyo Box, Wall Ball) plus <i>Bodyweight</i>, <i>Minimal</i>, and <i>Full Gym</i> presets.</li>
        <li><b>Collision-Free Substitutions:</b> <i>Optional</i> gear generates pattern-preserving alternatives with an inline <b>Swap</b> button.</li>
        <li><b>Scaling Ladders:</b> <code>ProgressionEngine</code> surfaces <b>Step X/Y</b> badges, one-click <b>Scale</b> buttons, and interactive progression switching without movement collisions.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🔗 Sharing, PNG Cards &amp; Classics</h3>
      <ul>
        <li><b>Benchmark WODs:</b> Girls Benchmarks, Hero Benchmarks, <i>Death By</i> EMOM challenges, and Hybrid/signature workouts with live search and <i>Ready With My Gear</i> filtering.</li>
        <li><b>Compact Binary URL Sharing:</b> Share exact workouts (<code>?wod=...</code>) or your full gear/filter setup (<code>?cfg=...</code>) with binary v2 encoding, <code>deflate-raw</code> fallback, and mobile Web Share API support.</li>
        <li><b>1080×1080 PNG Card Export:</b> Click <b>Copy</b> to render a crisp workout card image with 2D stick-figure thumbnails to your clipboard (with plain-text fallback).</li>
        <li><b>Adaptive Theme:</b> Light, Dark, and System <b>Auto</b> mode with zero-FOUC startup.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🎛️ Page Workflow at a Glance

1. **Lead With the Workout:** Opening the app immediately generates a tailored WOD card with live 2D thumbnails, reps and loads, collapsible **Coach's notes**, and inline **Scale** / **Swap** actions; tap a movement for its form demo and progressions.
2. **Set It Up and Roll Again:** Use **Setup** below the card to pick the gear (`Bodyweight` / `Minimal` / `Full gym`), the length (`10 min` / `15 min` / `25+ min`), the format, the kind of workout and hard movements, or open **Equipment** and **Movements** to choose from all 15 gear items and every movement.
3. **Export Anywhere:** Tap **Share** to copy a compact `?wod=...` link, copy/save/share a **1080×1080 PNG card** or copy the workout as text, or bookmark/share your equipment setup with `?cfg=...`.

---

## Architecture

WODROLL is a static, client-only app: **Vite + Tailwind CSS**, vanilla ES modules, no framework and no backend. Fonts and icons are bundled locally. The modules are plain ESM (`"type": "module"`) so the unit tests can import them straight from Node; `src/core/index.js` is a barrel that re-exports all of them.

```text
wod-generator/
├── index.html                # Single-page UI shell, Setup panel and modals
├── css/styles.css            # Tailwind layers, light/dark theme variables, animations
├── public/                   # Static assets: favicon, manifest, icons, robots/sitemap
├── docs/                     # README banner (banner.gif, built by scripts/og-image/)
├── validate_kinematics.js    # Kinematics audit (run by `npm test`)
├── test/                     # node:test unit + snapshot tests (test/__snapshots__/)
├── e2e/                      # Playwright browser + screenshot tests (see e2e/README.md)
└── src/
    ├── main.js               # Entry point: bundled fonts, CSS, UI.init()
    ├── core/                 # Barrel export of the modules below
    ├── data/                 # Static domain data
    ├── generator/            # Workout generation
    ├── sharing/              # Share links and PNG cards
    ├── state/                # App state and persistence
    ├── timer/                # Workout timer
    ├── animator/             # Stick-figure kinematics and canvas rendering
    └── ui/                   # DOM rendering and event handling
```

| Directory                        | What lives there                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`src/data`](src/data)           | Plain data and tiny helpers: the 15-item equipment catalog and presets (`equipment.js`, `presets.js`), movement patterns (`patterns.js`), the movement database with equipment, difficulty, scale-downs, fallbacks and cues (`movements.js`), scaling ladders and `ProgressionEngine` (`progressions.js`), and the classic benchmark WODs (`benchmarks.js`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| [`src/generator`](src/generator) | `WorkoutGenerator` (`workout-generator.js`): the solver that turns the current settings (mode, format, duration, gear, intensity) into a workout. It handles rep/intensity scaling, naming, and avoids repeating recent workouts via a least-recently-used history.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| [`src/sharing`](src/sharing)     | `WorkoutSharing` (`workout-sharing.js`): encodes and decodes workout and settings links, and renders the 1080×1080 PNG workout card. `share-actions.js` is the registry behind the Share sheet: each way to send a workout (link, image, text) is one capability-gated entry. See [Share links](#share-links).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [`src/state`](src/state)         | `AppState` (`app-state.js`): the single state container (equipment, filters, theme, recent workouts), persisted to `localStorage`, plus the resolvers that keep substitutions collision-free.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| [`src/timer`](src/timer)         | `WorkoutTimer` (`workout-timer.js`): a workout-aware timer engine with Web Audio cues and Screen Wake Lock.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [`src/animator`](src/animator)   | The 2D skeletal engine: rigid segment constants, 2-bone IK/FK solvers and splines (`math.js`), pure per-movement pose handlers (`poses.js` dispatches into the `poses/` registry, one module per movement pattern), the slower lowering of strength movements (`tempo.js`), the invariant audit used by `validate_kinematics.js` (`validator.js`), the multi-view canvas renderer (`renderer.js`) and the canvas registry / animation loop (`animator.js`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [`src/ui`](src/ui)               | The `UI` facade (`ui.js`: init, wiring and delegating methods), the lit-html workout card (`workout-card.js`), the modals (`modals/`: shared lifecycle, scroll lock and Escape order in `modal-base.js`, one module per modal), the settings panel (`settings/`: Setup panel, equipment list, movement matrix, pool summary), the app shell (`shell/`: loading placeholder, header and theme, URL notices, toast, timer-reset guard), the timer dock (`timer/`), setup-link/roll/reset actions (`actions/`), canvas hover (`canvas-hover.js`), the `WodrollExtensions` registry (`extensions.js`) and its inline icon helper (`icon.js`), the progression graph (`progression-graph/`: tree data, lit templates and the pan/zoom view, with keyboard-operable movement nodes), the tree-shaken Lucide icon registry (`lucide-icons.js`) and the HTML-escaping helper (`html.js`). [`src/ui/README.md`](src/ui/README.md) describes the pattern for new UI modules. |

### Share links

Links are built and parsed in [`src/sharing/workout-sharing.js`](src/sharing/workout-sharing.js):

- **Workouts** go in `?wod=<payload>`. The current format is a compact **binary v2** record (version in the low 3 bits of the first byte), base64url-encoded. Each movement and benchmark is referenced by ID.
- **Frozen ID registry.** The canonical movement and benchmark IDs live in two frozen arrays (`V2_CANONICAL_MOVEMENT_IDS`, `V2_CANONICAL_BENCHMARK_IDS`); a canonical ID is stored as its array index. These arrays must never be reordered or have entries removed, because links that are already shared depend on those positions. An ID outside the registry is encoded as a 16-bit hash or, failing that, as a literal string, so it still round-trips.
- **Settings** (gear, mode, format, duration, theme, selected movements) go in `?cfg=<payload>`, a separate small binary format. The decoder accepts format versions 1 and 2.
- **Legacy workout links** are still decoded: `z.<payload>` (deflate-raw-compressed JSON) and `u.<payload>` (plain JSON), also accepted as a bare `#z.…` / `#u.…` hash. The older `?share=` parameter and `#wod=…` / `#cfg=…` hash forms are read too. Decoded data is validated before it is used and all rendered text is HTML-escaped. The encoder falls back to the `z.` / `u.` JSON format only when a workout cannot be written as binary v2.
- The e2e suite keeps a fixture with one link per historic format (`e2e/fixtures/share-links.json`); see [`e2e/README.md`](e2e/README.md).

### Native wrapper

The repo contains no Capacitor project or dependency (no `ios/` folder, nothing in `package.json`). It only holds the web-side hooks for running inside a Capacitor shell, which is a separate wrapper around the built `dist/` site. When `window.Capacitor` reports a native platform, the code (a) falls back to the public Pages URL as the base for share links (`workout-sharing.js`), (b) syncs the system bar style with the theme (`ui.js`), and (c) uses a native `TimerAudio` plugin for timer cues when one is registered (`workout-timer.js`). In a normal browser these code paths are inert.

---

## Development

Requires Node.js 24 (what CI uses) and npm.

```bash
npm ci            # install exact dependencies from package-lock.json
npm run dev       # Vite dev server with hot reload
npm run build     # production bundle into dist/
npm run preview   # serve the built bundle locally
```

### Adjust reps

A movement counted in reps gets its reps in a round from its intensity: 26 at intensity 1, and fewer
the harder it is. That is the blue line in the chart. When a number feels wrong in training, set it by
hand:

1. Start the dev server with `npm run dev`.
2. Open <http://localhost:5173/tools/reps.html>. If Vite prints another port, use that one.
3. Click a dot in the chart, or find the movement in the list.
4. Type its reps, a whole number from 1 to 100, and press Enter. The page saves right away and the dot
   moves off the line.
5. Reload the app to roll workouts with the new number.
6. Commit `src/data/rep-adjustments.js` and open a pull request. Until that is merged, only you see the
   change.

To undo one, press **Reset** or type the number in the "Line" column. Tick **Off the line** to list only
the movements set by hand.

Good to know:

- The number counts in every format. A workout still changes it for its length, its difficulty and
  shared muscles, and an EMOM set takes at most about 35 seconds. So 10 on this page can be 8 or 12 on
  a card.
- Don't change a movement's `intensity` for this. The generator also uses it to choose and combine
  movements, and some old shared links count with it.
- Movements counted in seconds, metres or calories aren't on the page.
- Shared links keep the reps they were made with, and classic benchmarks keep theirs.
- The tests ignore the adjustments, so new numbers need no new snapshots or screenshots.
- The page only works on the dev server and isn't part of the published app.

### Lint

[Biome](https://biomejs.dev) lints JS and CSS (`biome.jsonc`; the config comments say why each rule is off). `npm run format` rewrites files with Biome's formatter and safe fixes; CI runs `biome ci .`, which fails on any lint or formatting difference.

The one-time reformat commit is listed in `.git-blame-ignore-revs`. GitHub's blame view uses it automatically; locally run `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

### Tests

| Command                   | What it runs                                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                | The fast suite (about a second): the [kinematics audit](#kinematics-audit) plus the `node:test` unit and snapshot tests in `test/`.                        |
| `npm run test:e2e`        | Playwright (Chromium) against the built site. Needs the browser once: `npx playwright install chromium`. Screenshot comparisons are skipped outside Linux. |
| `npm run test:e2e:docker` | The same, inside the pinned Playwright Linux image (needs Docker), including the screenshot comparisons. This matches CI.                                  |

When a change is _meant_ to alter generator output or poses, regenerate the unit snapshots and review the diff before committing:

```bash
npm run test:update-snapshots
git diff test/__snapshots__
```

Screenshot baselines are updated with `npm run test:e2e:update-screenshots` (Docker). A refactor that should change nothing must pass without updating any snapshot. Details, including updating baselines through CI, are in [`e2e/README.md`](e2e/README.md).

### Kinematics audit

`node validate_kinematics.js` (also the first step of `npm test`) checks every pose type, on both sides, over its real loop length. It asserts rigid bone lengths, floor and plyo-box non-penetration and knee non-hyperextension on 120 frames, and follows every body part and held weight through the loop to make sure nothing jumps (more than 3px within 1ms) or leaves the canvas. It prints the current movement, pose and frame counts.

---

## 🌐 Live Application

Experience WODROLL live in your browser:
👉 **[https://niosus.github.io/wod-generator/](https://niosus.github.io/wod-generator/)**

---

<div align="center">
  <sub>Built for athletes, coaches, and functional fitness enthusiasts. Released under the <a href="./LICENSE">MIT License</a>.</sub>
</div>
