# Tests

Two layers guard the app against regressions. Neither changes app behaviour.

| Command                   | What it runs                                                                     | Speed     |
| ------------------------- | -------------------------------------------------------------------------------- | --------- |
| `npm test`                | Kinematics audit + all `node:test` unit and snapshot tests in `test/`            | ~30 s     |
| `npm run test:e2e`        | Playwright (Chromium) against the **built** site (`vite build` + `vite preview`) | ~4 min    |
| `npm run test:e2e:docker` | Same, inside the pinned Playwright Linux image, including screenshot comparisons | 10–20 min |

## Unit snapshots (`test/`)

- `test/generator-snapshot.test.js` – with `Math.random` seeded, ~50 workouts across
  modes, formats, durations and gear presets are compared to
  `test/__snapshots__/generator.json`.
- `test/animator-snapshot.test.js` – for every `poseType`, 120 frames of joint
  coordinates and props from `computePose` (both sides) are hashed and compared to
  `test/__snapshots__/animator-frames.json`.

When a change is **meant** to alter generator output or poses:

```bash
npm run test:update-snapshots
git diff test/__snapshots__   # review, then commit
```

A refactor that should change nothing must pass **without** updating snapshots.

## End-to-end (`e2e/`)

- `e2e/app.spec.js` – page load without console errors, rolling, the movement
  rows with their questions, swaps and undo, every modal (button and Escape),
  share round trip, saved share links, timer start/pause/resume, theme
  persistence, demo canvas drawing, and the whole way with the keyboard alone.
- `e2e/a11y.spec.js` – axe-core (`@axe-core/playwright`) on the page, Setup, a
  menu, an open row, the timer and every modal, on a phone and wide, light and
  dark, failing on serious and critical violations (color contrast included).
  In the same states every control must have a hit area of 44×44px. Plus the
  `<dialog>` behaviour: names, focus in and back, Escape order, toasts and
  non-dialog overlays above an open dialog, the footer About control.
- `e2e/layout.spec.js` – the bars, Setup, sheets and the panel from
  320px to 1440px: large text, safe areas, dragging, turning the phone, the
  loading placeholder.
- `e2e/sidebar.spec.js` – Setup as a sidebar on a wide screen: what it pushes aside,
  what closes it and what is remembered. The logo and the floating Roll there.
- `e2e/setup.spec.js` – menus, the setup link, when the workout is out of date,
  the warning when nothing matches, Appearance in the iPhone app.
- `e2e/settings-validation.spec.js` – broken saved settings and links, and good
  ones from version 4.
- `e2e/timer-bar.spec.js`, `e2e/timer-full.spec.js` – the timer's bar on a
  phone, its card on a wide screen and the full screen: what they cover, what
  each format shows, counting rounds, and that they fit from 320px and with
  large text.
- `e2e/timer-guard.spec.js`, `e2e/timer-restore.spec.js` – the question before a
  running timer is reset, and the timer after a reload.
- `e2e/screenshots.spec.js` – page, workout card, an open row, Setup and its
  equipment list, the intensity chart, the running timer and each modal, light
  and dark, 390×844 and 1280×800.
- `e2e/fixtures/share-links.json` – share links in every historic format
  (binary v2, `u.`, `z.`, `?cfg=`). These stand for links already shared in the
  wild: **never regenerate them**; only add new entries.

Every page gets a seeded `Math.random` (see `e2e/fixtures/test.js`), so the
first roll is always the same, and every test fails on a console error.

### Screenshot baselines

Baselines live in `e2e/__screenshots__/` and are rendered on Linux only, inside
`mcr.microsoft.com/playwright:v1.66.0-noble`. On macOS/Windows the screenshot
spec is skipped (font rasterisation differs), so `npm run test:e2e` stays green
locally. They are stored as plain git files, not Git LFS (see
`.gitattributes`), so CI checkouts get real images and PRs show image diffs.

To update after an intended visual change, either:

- **Docker (local):** start Docker, then `npm run test:e2e:update-screenshots`
  and commit the changed PNGs, or
- **CI:** run the _Kinematics Audit & Badges_ workflow manually on your branch
  with `update_screenshots` ticked, download the `screenshot-baselines`
  artifact into `e2e/__screenshots__/` and commit.

When a CI run fails, the `playwright-report` artifact holds the HTML report with
expected/actual/diff images.

The image tag must match `@playwright/test` in `package.json` (pinned exactly),
`e2e/docker.sh` and `.github/workflows/ci.yml`.

## Not covered

- The native iOS Capacitor shell (status bar, native share sheet).
- Real audio cues and screen wake lock (the timer runs, but sound and wake lock
  are not asserted).
- Browsers other than Chromium.
