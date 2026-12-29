# Native iOS redesign: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** WODROLL looks and behaves like a native iOS app on a phone and has a two-column layout on wide screens, without losing a feature.

**Architecture:** Shared pieces come first (colors, motion, rolling numbers, sliding segments, sheets). Then each area of the page is rebuilt on them: Setup, page frame, workout, timer. The `UI` facade, the generator, the timer engine and the links stay as they are. Setup is one element that moves between the left column and the phone's sheet, so every id exists once.

**Tech stack:** ES modules, lit-html, Tailwind 3 with CSS variables, Web Animations API, native `<dialog>`, `node:test` with happy-dom, Playwright, Biome. No new dependency.

**Spec:** [native iOS redesign](../specs/2026-12-28-native-ios-redesign-design.md). Look and motion values: [mockup](../specs/2026-12-28-native-ios-redesign-mockup/index.html). Read its CSS for values, don't copy its code.

## Global constraints

- Each task is one PR, based on the PR of the task before it. The first is based on `main`. Together they are one stack without merge commits, linked with `gh stack link`. The whole stack goes to `main` at once, as 5.0.0.
- Version: run `node .agents/skills/bump-version/scripts/bump_version.mjs major` in every PR. It is relative to `origin/main`, so the version stays 5.0.0.
- No AI attribution in commits or PRs. Commit by path. Never commit `.claude/` or `.superpowers/`.
- Before each PR: `npm test`, `npx biome ci .` and `npm run test:e2e` pass. Then run the dev server for the owner. Nothing is merged before the stack is complete.
- When a task changes the look, update the baselines in the same PR with `npm run test:e2e:update-screenshots` and look at each changed image.
- Wide starts at 1024px (`lg`). Setup column 340px. Workout at most 640px wide.
- 44px targets, 12px smallest text, 16px for anything needed mid-workout, 4.5:1 text contrast, text at 200%, full keyboard use, 320px width, landscape, safe areas.
- `--faint` is only for icons and lines. Text on glass is always `--ink`: `--sub` and `--tint` fail 4.5:1 there.
- Every drag has a button that does the same.
- Motion: 200ms for small changes, 300 to 400ms for things that travel, curve `cubic-bezier(.32,.72,0,1)`, content moves at most 8px. An animation never blocks the next tap.
- `UI` methods and `WodrollExtensions` hooks keep their names. Elements that keep their job keep their id.
- UI code follows `src/ui/README.md`: lit templates, state passed in, no `textContent` on nodes lit owns.
- When `main` moves, rebase the whole stack onto it.

## Review focus

Situations the spec implies that are easy to miss. Each has a test in the task named.

1. The timer is hidden with time left, a setting changes and the owner picks "Reset timer". Roll must not ask again, and the start button shows the full length. (Task 9)
2. A phone is turned, or a window resized across 1024px, while the Setup sheet is open or the timer runs. Setup moves, no dialog or scroll lock is left behind, and the clock keeps running. (Tasks 6 and 9)
3. Swap, change the intensity, undo. The old movement comes back with the reps of the new intensity, also in a "Death By" ladder. (Task 8)
4. A second option is tapped while the first swap is still moving, or Roll is tapped twice quickly. Both count and nothing stays half-faded. (Tasks 7 and 11)
5. The iPhone app still finds the places where it adds its Logbook and Log buttons. (Task 1, and it must keep passing in every later task)

## Files

| New file                         | Job                                                          |
| -------------------------------- | ------------------------------------------------------------ |
| `css/tokens.css`                 | Colors, radii, glass and motion values for light and dark    |
| `src/ui/motion.js`               | The one way to animate                                       |
| `src/ui/rolling-number.js`       | Numbers that roll                                            |
| `src/ui/segmented.js`            | Segmented control with a sliding, draggable thumb            |
| `src/ui/menu.js`                 | Menu that grows from its button                              |
| `src/ui/modals/sheet-drag.js`    | Drag a sheet down to close it                                |
| `src/ui/settings/setup-panel.js` | Setup, replacing `quick-bar.js` and `parameter-controls.js`  |
| `src/ui/shell/platform.js`       | Whether the page runs in the iPhone app                      |
| `src/ui/shell/page-frame.js`     | Where Setup sits, the Setup sheet, the bottom bar            |
| `src/ui/swap-history.js`         | Undo                                                         |
| `src/ui/timer/timer-start.js`    | The start buttons and the timer's opening and closing motion |
| `test/helpers/app-dom.js`        | `index.html` in happy-dom                                    |
| `e2e/layout.spec.js`             | Layout checks at phone, wide, 320px and landscape sizes      |

---

### Task 1: Branch, colors, font and motion

**Files:**

- Create: `css/tokens.css`, `src/ui/motion.js`, `src/ui/shell/platform.js`, `test/helpers/app-dom.js`
- Modify: `css/styles.css`, `tailwind.config.js`, `index.html` (head script, `theme-color`), `package.json`
- Test: `test/design-tokens.test.js`, `test/motion.test.js`, `test/ios-wrapper-contract.test.js`

**Interfaces:**

- Produces:
  - Tailwind colors from CSS variables: `page card fill seg sheet ink sub faint tint primary on-primary orange orange-bg green green-bg rose rose-bg off off-ink optional blue sep glass`. The variables have the same names, such as `--orange-bg`. Classes `.glass`, `.web-only`, `.app-only`, `.press`.
  - `EASE: string`, `MS = { quick: 200, move: 340, sheet: 400 }`, `reducedMotion(): boolean`
  - `play(el: Element, keyframes: Keyframe[], opts?: { ms?: number, key?: string }): Promise<void>`: replaces a running animation with the same `key` on `el`, starting where it is. Resolves when it ends or is replaced. Resolves at once with reduced motion, a hidden page or no `animate`.
  - `animateHeight(el: HTMLElement, change: () => void): Promise<void>`: runs `change`, then moves from the old height to the new one.
  - `flip(els: Element[], change: () => void): Promise<void>`: runs `change`, then slides `els` from where they were.
  - `isNativeApp(): boolean`
  - `loadIndexHtml(): Window` sets `globalThis.window` and `document` from `index.html`, without running scripts.

- [ ] **Step 1: Create the branch.** `git switch -c redesign-1-foundation claude/native-ios-redesign-53ae87`, which brings the design and this plan along.

- [ ] **Step 2: Write the failing tests**

```js
// test/design-tokens.test.js: parse css/tokens.css, resolve :root and .dark
const PAIRS = [
  ['ink', 'page'],
  ['ink', 'seg'],
  ['sub', 'page'],
  ['sub', 'card'],
  ['sub', 'fill'],
  ['tint', 'page'],
  ['tint', 'card'],
  ['tint', 'fill'],
  ['on-primary', 'primary'],
  ['orange', 'orange-bg'],
  ['green', 'green-bg'],
  ['rose', 'rose-bg'],
  ['off-ink', 'off']
];
test('text colors reach 4.5:1 in both themes', () => {
  for (const theme of ['light', 'dark']) {
    for (const [text, bg] of PAIRS) {
      assert.ok(contrast(theme, text, bg) >= 4.5, `${theme} ${text} on ${bg}`);
    }
    // The workout behind glass can be anything from black to white.
    for (const behind of ['#000000', '#ffffff']) {
      assert.ok(contrastOnGlass(theme, 'ink', behind) >= 4.5, `${theme} glass over ${behind}`);
    }
  }
});

// test/motion.test.js: happy-dom, with a fake Element.prototype.animate that records calls
test('a new animation with the same key replaces the running one', async () => {
  const first = play(el, [{ opacity: 0 }, { opacity: 1 }], { key: 'fade' });
  play(el, [{ opacity: 1 }, { opacity: 0 }], { key: 'fade' });
  await first; // resolves, never hangs
  assert.equal(calls[0].cancelled, true);
  assert.equal(calls[1].cancelled, false);
});
test('with reduced motion the change happens at once', async () => {
  setReducedMotion(true);
  let changed = false;
  await animateHeight(el, () => {
    changed = true;
  });
  assert.equal(changed, true);
  assert.equal(calls.length, 0);
});

// test/ios-wrapper-contract.test.js: what wodroll-app's overlay looks for
test('the iPhone app finds the places for its buttons', () => {
  const { document } = loadIndexHtml();
  const nav = document.querySelector('#appHeader nav');
  assert.equal(document.getElementById('themeToggleBtn').parentElement.parentElement, nav);
  assert.ok(document.getElementById('shareWodBtn').parentElement);
  assert.ok(document.querySelector('#wodTimerCompactCard [data-timer-context-btn]'));
  assert.ok(document.getElementById('wodTimerDesktopCard'));
  assert.ok(document.querySelector('#timerFocusCard [data-timer-action="reset"]'));
});
```

- [ ] **Step 3: Run** `node --test test/design-tokens.test.js test/motion.test.js test/ios-wrapper-contract.test.js`. Expected: the first two FAIL on missing files. The contract test passes.

- [ ] **Step 4: Write `css/tokens.css`**, imported first in `styles.css`. Take the values from the last definition of each variable in the mockup, plus: `--sheet` `#f2f2f7` / `#141416`, `--optional` `#fdba74`, `--radius-card 24px`, `--radius-sheet 44px`, `--radius-dialog 32px`, `--ms-quick 200ms`, `--ms-move 340ms`, `--ms-sheet 400ms`. `.glass` is `blur(22px) saturate(180%)` over `--glass`, and solid `--card` inside `@supports not (backdrop-filter: blur(1px))` (also check the `-webkit-` form) and `@media (prefers-reduced-transparency: reduce)`.

- [ ] **Step 5: Implement `motion.js` and `platform.js`** as in Interfaces. The existing head script also adds the class `native-app` to `<html>`. `.native-app .web-only` and `html:not(.native-app) .app-only` are `display: none !important`. `.press:active` scales to `.975`.

- [ ] **Step 6: Switch the base.** Font stack `-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif`. Page `--page`, text `--ink`. `theme-color` `#f2f2f7` and `#000000`. Point the old `--bg-app`, `--bg-card`, `--border-subtle`, `--text-main` and `--text-muted` at the new variables so untouched screens fit in.

- [ ] **Step 7:** Leave `ci.yml` as it is. GitHub runs it for every PR of a stack that ends in `main`.

- [ ] **Step 8: Run** the three tests. Expected: PASS. Then the full checks, version, screenshots and commit: `feat(ui): design tokens, system font and motion helpers (v5.0.0)`.

---

### Task 2: Rolling numbers

**Files:**

- Create: `src/ui/rolling-number.js`
- Modify: `src/ui/workout-card.js` (`animateTextUpdate`, `PULSE_TARGETS`, `refreshAllRows`, reps badge), `css/styles.css` (delete `rep-pulse`)
- Test: `test/rolling-number.test.js`, `test/workout-card-swap.test.js`

**Interfaces:**

- Consumes: `play`, `MS` from Task 1
- Produces:
  - `digitCells(from: string, to: string): Cell[] | null`, where `Cell` is `{ text }` or `{ from, to, dir: 1 | -1 }`. Null when the words around the numbers differ.
  - `setRollingText(el: HTMLElement, text: string, opts?: { animate?: boolean }): void`
  - `rolling(text: string)`: lit element directive, used as `` html`<b ${rolling(reps)}></b>` ``. The first render is instant.

- [ ] **Step 1: Write the failing tests**

```js
test('only the digits that change move', () => {
  assert.deepEqual(digitCells('12 per side', '13 per side'), [
    { text: '1' },
    { from: '2', to: '3', dir: 1 },
    { text: ' per side' }
  ]);
  assert.deepEqual(digitCells('9', '10'), [
    { from: '', to: '1', dir: 1 },
    { from: '9', to: '0', dir: 1 }
  ]);
  assert.deepEqual(digitCells('10', '8'), [
    { from: '1', to: '', dir: -1 },
    { from: '0', to: '8', dir: -1 }
  ]);
  assert.deepEqual(digitCells('21-15-9', '15-12-9'), [
    { from: '2', to: '1', dir: -1 },
    { from: '1', to: '5', dir: -1 },
    { text: '-1' },
    { from: '5', to: '2', dir: -1 },
    { text: '-9' }
  ]);
  assert.equal(digitCells('10 cal', '10 m'), null);
});
test('the element says the new number at once and ends as plain text', async () => {
  setRollingText(el, '12 per side', { animate: false });
  setRollingText(el, '13 per side');
  assert.equal(el.textContent, '13 per side');
  await finishAnimations();
  assert.equal(el.childNodes.length, 1);
});
test('a change during a roll ends on the last value', async () => {
  setRollingText(el, '12', { animate: false });
  setRollingText(el, '13');
  setRollingText(el, '20');
  await finishAnimations();
  assert.equal(el.textContent, '20');
  assert.equal(el.childNodes.length, 1);
});
```

- [ ] **Step 2: Run** `node --test test/rolling-number.test.js`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement.** A number is `\d+(\.\d+)?`, its digits line up from the right, and `dir` comes from the whole number. Each moving cell clips a column with the new digit as real text and the old one as `::before { content: attr(data-from) / "" }`, so `textContent` is always the new value. Added and removed digits also animate the cell's width between 0 and one digit. 340ms. The element always has `font-variant-numeric: tabular-nums; font-kerning: none`.

- [ ] **Step 4: Use it** for `[data-wod-reps-badge]` and the reps-per-side text, which needs its own element with `data-wod-per-side`. Load and prescription text keep a plain change with a fade. Extend `workout-card-swap.test.js`: after `applyWodIntensity`, each badge's `textContent` equals `rowReps(item.repsDisplay)` straight away.

- [ ] **Step 5: Measure in the browser** at 375px. Change the intensity from 12 to 13 per side and read the left edge of "per side" on each frame. Expected: it moves 0px, and by one digit's width from 9 to 10.

- [ ] **Step 6: Run** `npm test`. Expected: PASS. Commit: `feat(ui): roll changed numbers`.

---

### Task 3: Sliding segmented control

**Files:**

- Create: `src/ui/segmented.js`
- Modify: `src/ui/settings/equipment-grid.js`, `src/ui/workout-card.js` and `index.html` (intensity), `src/ui/icon.js` if an icon is missing
- Test: `test/segmented.test.js`, `test/settings-dom.test.js`

**Interfaces:**

- Produces:
  - `segmented({ name, label, value, options, role?: 'group' | 'radiogroup', disabled?: boolean }): TemplateResult`, with `options: { value, label, fullLabel?, tone?: 'optional' | 'off', attrs?: Record<string, string> }[]`. The container has `data-segmented=${name}` and the buttons `data-value`.
  - `bindSegmentedDrag(root: HTMLElement): void`: once per page, on `document.body`.
  - The buttons fire normal `click` events, also at the end of a drag. Nobody listens for drags.

- [ ] **Step 1: Write the failing tests**

```js
test('the thumb sits under the chosen option, and is hidden when none is', () => {
  draw({ value: 'b' }); // options a, b, c
  assert.equal(root.style.getPropertyValue('--index'), '1');
  assert.equal(thumb().hidden, false);
  draw({ value: 'custom' });
  assert.equal(thumb().hidden, true);
  assert.equal(root.querySelectorAll('[aria-pressed="true"]').length, 0);
});
test('Opt is read out as Optional', () => {
  assert.equal(button('optional').textContent.trim(), 'Opt');
  assert.equal(button('optional').getAttribute('aria-label'), 'Optional');
});
test('dragging from one option to another clicks the last one once', () => {
  pointer('down', button('a'));
  pointer('move', button('b'));
  pointer('move', button('c'));
  pointer('up', button('c'));
  assert.deepEqual(clicks, ['c']);
});
test('a cancelled drag, such as a page scroll, clicks nothing', () => {
  pointer('down', button('a'));
  pointer('move', button('b'));
  pointer('cancel', button('b'));
  assert.deepEqual(clicks, []);
});
```

- [ ] **Step 2: Run** `node --test test/segmented.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** Equal columns. The thumb is placed with `--index` and `--count` only, so a resize needs no measuring. It moves with a CSS transition of `--ms-move`. During a drag it follows the finger, and the control has `touch-action: pan-y`. A drag starts after 6px sideways. Suppress the browser's own click after one.

- [ ] **Step 4: Use it for equipment and intensity.** Equipment labels: `Have`, `Opt` (`fullLabel: 'Optional'`, `tone: 'optional'`), `Off` (`tone: 'off'`). Off shows the `--off` thumb and the name in `--sub`. Keep `data-eq-id`, `data-eq-state` and `eq-state-btn` as `attrs`. Intensity keeps `role="radiogroup"`, `data-wod-intensity` and `wod-intensity-choice-btn`.

- [ ] **Step 5: Run** `npm test`. Expected: PASS. Try mouse, touch emulation and keyboard. Commit: `feat(ui): segmented controls slide and can be dragged`.

---

### Task 4: Sheets and dialogs

**Files:**

- Create: `src/ui/modals/sheet-drag.js`
- Modify: `src/ui/modals/modal-base.js`, the six files in `src/ui/modals/`, `src/ui/shell/toast.js`, `index.html` (dialogs), `css/styles.css`
- Test: `test/sheet-drag.test.js`, `test/modals-dom.test.js`, `test/shell-dom.test.js`, `e2e/app.spec.js`, `e2e/a11y.spec.js`

**Interfaces:**

- Consumes: `play`, `reducedMotion`, tokens
- Produces:
  - `<dialog class="app-modal" data-surface="sheet | full | dialog">`. Below 1024px `sheet` slides up from the bottom, 8px from the edges, and `full` fills the screen. From 1024px both are centered dialogs.
  - `openModalEl(modal, card)` and `closeModalEl(modal, card, onAfterClose)` keep their signatures. Elements without `data-surface`, such as the iPhone app's own modals, behave as today.
  - `shouldDismiss({ dy: number, height: number, velocity: number }): boolean`
  - `bindSheetDrag({ modal, card, handle, close }): void`

- [ ] **Step 1: Write the failing tests**

```js
test('a long or a fast drag down closes, a short slow one does not', () => {
  assert.equal(shouldDismiss({ dy: 200, height: 600, velocity: 0 }), true);
  assert.equal(shouldDismiss({ dy: 60, height: 600, velocity: 0.8 }), true);
  assert.equal(shouldDismiss({ dy: 60, height: 600, velocity: 0.1 }), false);
  assert.equal(shouldDismiss({ dy: -40, height: 600, velocity: -2 }), false);
});
test('a cancelled drag puts the sheet back and keeps it open', () => {
  drag(handle, { from: 0, to: 300, end: 'pointercancel' });
  assert.equal(closed, 0);
  assert.equal(card.style.transform, '');
});
```

```js
// e2e/app.spec.js, at 390x844
test('a sheet closes by dragging, tapping outside, its button and Escape', async ({ page }) => {
  for (const close of [dragDown, tapOutside, tapClose, pressEscape]) {
    await MODALS.benchmarks.open(page);
    await expect(page.locator('#benchmarksModal')).toBeVisible();
    await close(page);
    await expect(page.locator('#benchmarksModal')).toBeHidden();
    await expect(page.locator('#openBenchmarksModalBtn')).toBeFocused();
  }
});
```

- [ ] **Step 2: Run** both. Expected: FAIL.

- [ ] **Step 3: Implement.** Dismiss at a third of the height, or above 0.5px per ms with more than 24px travelled. The handle is the grabber and the header, not the scrolling content. Buttons in the header keep working. Closing after a drag continues from where the finger let go. Sheets take 400ms, dialogs 300ms. Escape order and focus return don't change.

- [ ] **Step 4: Restyle the contents** with the Task 1 colors, content unchanged: Benchmarks, movement details, share, Tune (`#advancedModal`) as `sheet`; Progressions as `full` on a phone and today's large dialog on a wide screen; timer reset question as a small centered alert. Movement details keep the figure, Form, Scaling, Harder, Similar and Easier with "Use", and the button to the graph. Replace every `zinc-*` class in these files.

- [ ] **Step 5: Toast.** Centered at the bottom, above `--bottom-inset` plus 12px. The variable is `0px` until Task 6 sets it. Messages stay plain text.

- [ ] **Step 6: Run** the full checks. Expected: PASS, with axe clean for each modal in both themes. Commit: `feat(ui): bottom sheets on phones, dialogs on wide screens`.

---

### Task 5: Setup panel

**Files:**

- Create: `src/ui/settings/setup-panel.js`, `src/ui/menu.js`
- Delete: `src/ui/settings/quick-bar.js`, `src/ui/settings/parameter-controls.js`
- Modify: `src/ui/ui.js`, `src/ui/settings/equipment-grid.js`, `src/ui/settings/pool-summary.js`, `src/ui/settings/movement-matrix.js`, `src/ui/modals/advanced-modal.js`, `src/ui/actions/workout-actions.js`, `src/state/app-state.js`, `index.html`
- Test: `test/setup-panel.test.js`, `test/menu.test.js`, `test/settings-dom.test.js`, `e2e/timer-guard.spec.js`, `e2e/settings-validation.spec.js`

**Interfaces:**

- Consumes: `segmented`, `play`, `hoistAboveModals`
- Produces:
  - `renderSetupPanel(state, { outdated: boolean }): void` draws into `#setupPanel`. The pool text goes in `#setupPoolText`.
  - `bindSetupPanel({ ui, getState }): void`
  - `showSetupPage(page: 'root' | 'equipment'): void`
  - `equipmentSummary(states: Record<string, string>): string`
  - `toggleHardMovements(state)`, `isWodOutdated()` and `markWodOutdated(isOutdated, hooks)` move here unchanged. The last one now relabels every `[data-roll-label]` to `Update` or `Roll`.
  - `AppState.getChangedMovementsCount(): number`: movements whose on/off state differs from the default for the current Hard movements setting.
  - `openMenu(anchor: HTMLElement, { label, value, options: { value, label }[], onPick: (value) => void }): void` and `closeMenu(): void`
  - `UI.openSetup(page?)` and `UI.closeSetup()`. Until Task 6 they only call `showSetupPage` and scroll to the panel. `UI.openAdvancedModal('equipment' | 'rules')` calls `openSetup`; `'movements'` opens the Movements dialog.

- [ ] **Step 1: Write the failing tests**

```js
test('the panel shows every setting', () => {
  renderSetupPanel(state, { outdated: false });
  assert.deepEqual(labels('gear'), ['Bodyweight', 'Minimal', 'Full gym']);
  assert.deepEqual(labels('duration'), ['10 min', '15 min', '25+ min']);
  assert.equal(rowValue('format'), 'Any');
  assert.equal(rowValue('mode'), 'Mixed');
  assert.equal(hardSwitch().getAttribute('aria-checked'), 'false');
});
test('equipment summary', () => {
  assert.equal(equipmentSummary({ a: 'optional', b: 'optional', c: 'off' }), '2 optional');
  assert.equal(equipmentSummary({ a: 'available', b: 'optional' }), '1 on, 1 optional');
  assert.equal(equipmentSummary({ a: 'off' }), 'None');
});
test('gear that matches no preset selects no segment', () => {
  state.getActiveEquipmentPreset = () => 'custom';
  renderSetupPanel(state, { outdated: false });
  assert.equal(panel.querySelectorAll('[data-segmented="gear"] [aria-pressed="true"]').length, 0);
});
test('changed movements are counted, hard ones follow their switch', () => {
  state.includeHardMovements = false;
  state.initDefaultExclusions();
  assert.equal(state.getChangedMovementsCount(), 0);
  state.excludedMovements.add('burpees');
  assert.equal(state.getChangedMovementsCount(), 1);
});
// test/menu.test.js
test('menu: arrows move, Enter picks, Escape closes only the menu', () => {
  openMenu(anchor, menuOptions);
  assert.equal(document.activeElement.dataset.value, 'ANY'); // the current value
  key('ArrowDown');
  key('Enter');
  assert.deepEqual(picked, ['AMRAP']);
  assert.equal(document.activeElement, anchor);
  openMenu(anchor, menuOptions);
  key('Escape');
  assert.equal(document.querySelector('[role="menu"]'), null);
  assert.equal(escapeReachedWindow, false);
});
```

- [ ] **Step 2: Run** `node --test test/setup-panel.test.js test/menu.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement the panel.** Two pages in one viewport. Root, in three groups: Gear and Length segments; Format, Workouts and Hard movements; Equipment with its summary and Movements with the changed count (such as "3 changed", nothing at 0), then the pool text; then Appearance (`.app-only`: Automatic, Light, Dark, through `AppState.theme`), Copy setup link (`#copyConfigModalBtn`) and Reset settings (`#resetPrefsBtn`). Equipment: a back button "Setup" and the grid. The pages slide 100% and -30% over 340ms, the hidden one is `inert`, and focus moves to the back button and returns to the Equipment row. Every setter keeps today's order: change state, `saveToStorage()`, redraw, `UI.markWodOutdated(true)`.

- [ ] **Step 4: Implement the menu.** `role="menu"` with `menuitemradio` items, glass, `position: fixed`, placed from the anchor's rect. It is appended to the closest `dialog`, or `body`. It opens upwards when there is no room below, and closes on an outside tap, scroll or resize.

- [ ] **Step 5: Turn Tune into Movements.** `#advancedModal` keeps only today's Movements tab, titled "Movements", with filters, reps by hand and the intensity chart. The panel replaces the "Quick setup" section in `index.html`. `UI.syncQuickBar`, `UI.renderParameterControls` and `UI.renderEquipmentGrid` keep their names and redraw the panel. `#generateWodBtn` moves to the panel's footer.

- [ ] **Step 6: Update the tests that used Tune.** `openIntensityChart` in `e2e/fixtures/test.js` opens Movements. `timer-guard.spec.js`: "Keep" puts the old value back in the panel and leaves the panel open.

- [ ] **Step 7: Run** the full checks. Expected: PASS. Commit: `feat(ui): one Setup panel with menus and an equipment page`.

---

### Task 6: Page frame

**Files:**

- Create: `src/ui/shell/page-frame.js`, `e2e/layout.spec.js`
- Modify: `index.html` (header, main grid, placeholder, floating re-roll bar), `css/styles.css`, `src/ui/shell/header.js`, `src/ui/shell/loading-placeholder.js`, `src/ui/shell/footer-about.js`, `src/ui/ui.js`, `e2e/fixtures/test.js` and the e2e specs
- Test: `test/shell-dom.test.js`, `e2e/layout.spec.js`

**Interfaces:**

- Consumes: `openModalEl`, `closeModalEl`, `bindSheetDrag`, `showSetupPage`, `isNativeApp`
- Produces:
  - `bindPageFrame({ ui }): void`, `placeSetupPanel(isWide: boolean): void`, `isWide(): boolean`
  - Elements: `#setupColumn`, `#setupSheet` (dialog) with `#setupSheetCard`, `#bottomBar` with `#openSetupBtn`, `#rerollWodBtn` and `#wodTimeCapBadge`; `#wodStartBtn` beside the title on wide screens
  - CSS variable `--bottom-inset`: height of the bottom bar plus safe area on a phone, `0px` on wide
  - `nextTheme(theme: 'system' | 'light' | 'dark'): 'system' | 'light' | 'dark'`
  - e2e helpers `rollBtn(page)`, `startBtn(page)`, `openSetup(page)`, `PHONE = { width: 390, height: 844 }`, `WIDE = { width: 1280, height: 800 }`

- [ ] **Step 1: Write the failing tests**

```js
// test/shell-dom.test.js: replaces the test about the Auto button
test('the theme button follows the device again when the result is the same', () => {
  setDevice('light');
  assert.equal(nextTheme('system'), 'dark');
  assert.equal(nextTheme('dark'), 'system');
  setDevice('dark');
  assert.equal(nextTheme('system'), 'light');
  assert.equal(nextTheme('light'), 'system');
});
```

```js
// e2e/layout.spec.js
test('phone: Setup, Roll and start are at the bottom and cover no text at the end', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  for (const id of ['#openSetupBtn', '#rerollWodBtn', '#wodTimeCapBadge']) {
    const box = await page.locator(id).boundingBox();
    expect(box.y).toBeGreaterThan(PHONE.height - 110);
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const footer = await page.locator('#appFooter').boundingBox();
  const bar = await page.locator('#bottomBar').boundingBox();
  expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y);
});
test('wide: setup stays in place, Roll is in view and nothing overlaps', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await gotoApp(page);
  const roll = page.locator('#generateWodBtn');
  const before = await roll.boundingBox();
  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await roll.boundingBox()).toEqual(before);
  expect(before.y + before.height).toBeLessThanOrEqual(600);
  expect((await page.locator('#setupColumn').boundingBox()).width).toBe(340);
});
test('turning the phone with Setup open leaves nothing behind', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await openSetup(page);
  await page.setViewportSize(WIDE);
  await expect(page.locator('#setupSheet')).toBeHidden();
  await expect(page.locator('#setupColumn #setupPanel')).toBeVisible();
  await expect(page.locator('#setupPanel')).toHaveCount(1);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});
test('no sideways scrolling at 320px, also with text at 200%', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await gotoApp(page);
  for (const size of ['100%', '200%']) {
    await page.evaluate((s) => {
      document.documentElement.style.fontSize = s;
    }, size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});
test('the iPhone app shows Appearance instead of the theme button and Sponsor', async ({
  page
}) => {
  await page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true };
  });
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await expect(page.locator('#themeToggleBtn')).toBeHidden();
  await expect(page.locator('a[href*="sponsors"]:visible')).toHaveCount(0);
  await openSetup(page);
  await expect(page.getByRole('button', { name: /Appearance/ })).toBeVisible();
});
```

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Build the layout.** Wide: `grid-template-columns: 340px minmax(0, 1fr)`, the column sticky at `top: 0; height: 100dvh` with the wordmark, the panel as the only scroller, and Roll (`#generateWodBtn`). Phone: `#appHeader` is fixed and has no background; wordmark, one glass capsule with the two icons, theme button. A `--page` gradient behind it keeps the status bar readable. Wide header: "Benchmarks" and "Progressions" with text, then Sponsor and theme as icons. Remove `#floatingRerollBar`, `#themeAutoResetBtn` and `#themeToggleLabel` with their code. `UI.updateFloatingRerollVisibility` stays as an empty method.

- [ ] **Step 4: Place Setup.** `matchMedia('(min-width: 1024px)')` calls `placeSetupPanel`. Going wide closes the sheet without animation and releases the scroll lock first. On a phone, opening Movements closes the sheet; closing Movements opens it again at the same scroll position.

- [ ] **Step 5: Finish the frame.** Safe-area insets on header, bottom bar, column and sheet. Loading placeholder with the same shapes as the new layout at both sizes. Phone Sponsor row below the coach's notes (`.web-only`). The footer keeps version, About and GitHub. `#rerollWodBtn` and `#generateWodBtn` both close Setup and roll.

- [ ] **Step 6: Move the e2e specs** to `rollBtn`, `startBtn` and `openSetup`. In the test "opening and closing a movement leaves the scrolled page where it was", keep the assertions.

- [ ] **Step 7: Run** the full checks. Expected: PASS. Commit: `feat(ui): phone bars and two columns on wide screens`.

- [ ] **Step 8: Early iPhone check.** Run `npm run dev -- --host` and give the owner the address for Safari on the same Wi-Fi. They check blur, safe areas, the address bar with the bottom bar, dragging a sheet, dragging a segment. Fix what they find before Task 7.

---

### Task 6b: Movements beside Setup, sheets over sheets

Added after the owner tried Task 6 and approved a prototype of this.

**Files:**

- Modify: `src/ui/modals/modal-base.js`, `sheet-drag.js`, `advanced-modal.js`; `src/ui/shell/page-frame.js`; `src/ui/ui.js`; `src/ui/settings/setup-panel.js`; `index.html`; `css/tokens.css`; `css/styles.css`; `src/ui/README.md`; `DESIGN.md`
- Test: `e2e/layout.spec.js`, `e2e/a11y.spec.js`, `e2e/screenshots.spec.js`, `test/page-frame.test.js`, `test/sheet-drag.test.js`, `test/design-tokens.test.js`

**Values from the approved prototype:**

- Panel (wide): attribute `data-wide="panel"` on `#advancedModal`. It lies right of the 340px column, below the column and above the page and the top buttons, at full height, `min(47rem, 100% - 72px)` wide, with only its right corners round (`--radius-dialog`) and a soft shadow. It moves `translateX(-104%)` to `none` in `--ms-sheet`; the shade fades with it. The movement cards fill the width in columns of at least 9.5rem.
- Stacked sheet (phone): its top is 10px lower than a single sheet's. The lower one gets 16px narrower on each side by scaling from its top center, moves so that its top is 10px above the upper one's, and gets a black layer of 14% (light) or 45% (dark). Its grab handle fades out. All in `--ms-sheet` with the usual curve.
- The upper sheet has no shade of its own. Its strip at the top of the screen has the color of the lower one's strip, so Safari's status bar doesn't change.
- Dark, upper sheet: sheet `#1c1c1e`, cards `#2c2c2e`, fill `#3a3a3c`, as tokens. Every text color on them keeps 4.5:1.

**Rules:**

- The panel is opened with `show()`, not `showModal()`. While it is open, the page and the top buttons are `inert` and don't scroll; `#setupColumn` works as always. `#openAdvancedModalBtn` has `aria-expanded` on a wide screen, and focus goes to the panel when it opens and back to the row when the user closes it.
- Escape closes one thing at a time: an open menu in Setup, then movement details, then the panel.
- A setting changed in Setup shows at once in the open panel (cards, filters, count), which keeps its scroll position. A toast stays visible over it. The timer-reset question works over it.
- `UI.displayWod` closes the panel, as it closes the Setup sheet.
- Every sheet over a sheet stacks, not only Movements: also movement details over Movements, Benchmarks or Setup. `full` over a sheet covers it as before, without moving it.
- Stepping back must not fight with a drag, which sets the card's `transform`: use `translate` and `scale`.
- Across 1024px, both ways, Movements stays open and changes its shape at once, with its scroll position and focus, and what is open above it stays above it. Going wide, the Setup sheet closes into its column. Going narrow, Movements is a single sheet, and closing it leads to the page. Nothing stays inert, locked, scaled or dimmed.
- Turning a phone with two sheets open, or Safari's toolbar changing its size, keeps the lower one in the right place.
- With reduced motion everything happens at once.
- `leaveForMovements` and `returnFromMovements` go: the sheet no longer closes.

- [ ] **Step 1: Write the failing tests** in `e2e/layout.spec.js`, replacing "Movements takes the place of the Setup sheet" and "turning with Movements open from Setup": the rules above, each with its own test. Compare boxes for the peek (10px), the narrower lower sheet and the drag (half way down, the lower one is between its two places). Tab from Setup into the panel and back; the page behind can't get the focus.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** the panel and the stacking in `modal-base.js`. If that file gets hard to follow, move stacking to `src/ui/modals/sheet-stack.js`.
- [ ] **Step 4: Documents.** README (sheets, page frame), DESIGN.md (surfaces table, and the known gap about details on top of Setup, which is now how it should be).
- [ ] **Step 5: Accessibility and screenshots.** Axe with the panel open and with two sheets open, light and dark. Screenshots of both, light and dark.
- [ ] **Step 6: Run** the full checks. Expected: PASS. Commit: `feat(ui): Movements opens beside Setup, sheets stack on phones`.

### Task 7: Workout and movement rows

**Files:**

- Modify: `src/ui/workout-card.js`, `src/ui/labels.js`, `src/ui/ui.js`, `index.html` (card markup), `css/styles.css`
- Delete: `test/workout-card-options.test.js`, after moving its last two tests to `workout-card-dom.test.js`
- Test: `test/workout-card-rows.test.js`, `test/workout-card-dom.test.js`, `test/workout-card-swap.test.js`, `e2e/app.spec.js`

**Interfaces:**

- Consumes: `rolling`, `animateHeight`, `flip`, `play`
- Produces:
  - Questions: `<button data-ask="scale | gear" data-ask-index="0" aria-expanded aria-controls>`. Options keep `data-scale-item-index`, `data-swap-item-index` and `data-swap-mov-id`.
  - `openRowQuestion(wod, idx: number | null, question?: 'scale' | 'gear'): void`: one row at a time, `null` closes it.
  - `prescriptionLine(wod): string` in `labels.js`: `plainPrescription`, with "Work" and "Rest" in lower case, then `workoutKindLabel`, joined with a comma.
  - `updateWodRow(wod, idx, { onUpdated })` keeps its signature and can be called again while a row is moving.
  - Removed: `toggleWodAltBar`, `toggleWodScaleBar`, `toggleWodOptions`, `#wodOptionsBar` and their `UI` methods. The iPhone app doesn't call them. The fields `scaleDismissed` and `altDismissed` stay in the data but are no longer read.

- [ ] **Step 1: Write the failing tests** (Cindy setup as in `workout-card-options.test.js`)

```js
test('rows start closed, and one row is open at a time', () => {
  assert.equal(openOptions().length, 0);
  ask(0, 'scale').click();
  assert.deepEqual(expanded(), ['0:scale']);
  ask(0, 'gear').click();
  assert.deepEqual(expanded(), ['0:gear']);
  ask(1, 'scale').click();
  assert.deepEqual(expanded(), ['1:scale']);
  ask(1, 'scale').click();
  assert.deepEqual(expanded(), []);
});
test('a movement can be scaled down until nothing easier is left', () => {
  const seen = [wod.items[0].movement.id];
  while (ask(0, 'scale')) {
    ask(0, 'scale').click();
    listEl.querySelector('[data-scale-item-index="0"]').click();
    seen.push(wod.items[0].movement.id);
    assert.deepEqual(expanded(), []); // the swap closes the row
    assert.ok(seen.length < 10);
  }
  assert.ok(seen.length >= 3, seen.join(' > '));
  assert.equal(wod.items[0].scaleDown, null);
});
test('missing gear says so, optional gear only asks', () => {
  wod.items[0].isMissingGear = true;
  wod.items[0].isOptionalGear = false;
  show();
  assert.match(row(0).textContent, /Not in your gear/);
  assert.equal(ask(0, 'gear').dataset.tone, 'rose');
  wod.items[0].isMissingGear = false;
  wod.items[0].isOptionalGear = true;
  show();
  assert.doesNotMatch(row(0).textContent, /Not in your gear/);
  assert.equal(ask(0, 'gear').dataset.tone, 'orange');
});
test('a second swap during the first one counts', () => {
  swap(0);
  swap(1); // no waiting in between
  assert.equal(shownName(0), wod.items[0].movement.name);
  assert.equal(shownName(1), wod.items[1].movement.name);
});
test('the line under the title says format, rules and kind', () => {
  assert.equal(prescriptionLine(tabata), 'Tabata, 20s work / 10s rest, Generated workout');
  assert.equal(prescriptionLine(cindy()), 'AMRAP, Max Rounds & Reps, Girls benchmark');
});
```

- [ ] **Step 2: Run** `node --test test/workout-card-rows.test.js`. Expected: FAIL.

- [ ] **Step 3: Rebuild the card.** Order: shared notice, title with round Share button (`#shareWodBtn`) and `#wodStartBtn` (wide), prescription line, one card with rows, Intensity, coach's notes. Rows as in the mockup's `.mv`: 56px figure, reps in `--tint`, name at 17px, load, per side, chevron, a 1px `--sep` line inset by 14px. EMOM minute, Rx+ and gear wrap to their own line. The whole top of the row is the button that opens the details. Title in title case as the generator writes it. `syncTimerRowHighlights` still adds the "Now" and "Next" tags to `[data-wod-row-meta]` and dims the other rows.

- [ ] **Step 4: Questions and options.** The buttons are 44px high with a 32px pill inside. The gear question names the gear, such as "No kettlebell?". An option shows figure, reps, name, and its gear or "No gear". Opening scrolls the row into view above the bottom bar if needed. Closing with Escape returns focus to the question; after a swap, focus goes to the row's top button.

- [ ] **Step 5: Make `updateWodRow` redraw at once** and animate afterwards: `animateHeight` on the row, 8px and fade for the new figure and name, a 9% `--blue` tint that fades over 700ms, `flip` for the rows below. Remove `_isRowTransitioning`, the 140ms wait and `pointerEvents = 'none'`. `onUpdated` runs before the animation.

- [ ] **Step 6: Coach's notes** become a button with `aria-expanded` and an animated fold. Delete the three "Hide options" e2e tests and add one that opens a question with the keyboard, picks an option and finds focus on that row.

- [ ] **Step 7: Run** the full checks. Expected: PASS. Commit: `feat(ui): movement rows that open for easier versions and gear swaps`.

---

### Task 8: Undo

**Files:**

- Create: `src/ui/swap-history.js`
- Modify: `src/ui/workout-card.js`, `src/ui/ui.js`, `src/ui/icon.js` (`undo-2`)
- Test: `test/swap-history.test.js`, `test/workout-card-rows.test.js`

**Interfaces:**

- Produces:
  - `createSwapHistory(): { push(wod, idx: number): void, undo(wod): number | null, lastRow(): number | null, clear(): void }`
  - `undo` changes `wod` in place, so the card, the timer and sharing keep the same object. It returns the row that changed.
  - Row button `data-undo-swap`

- [ ] **Step 1: Write the failing tests**

```js
test('undo puts back the movement, the other rows and the name', () => {
  const before = structure(wod); // ids, reps, title, nameId, prescriptionHeader
  history.push(wod, 0);
  swapTo(wod, 0, 'bar_inverted_rows'); // Cindy's pull-ups
  assert.notDeepEqual(structure(wod), before);
  assert.equal(history.undo(wod), 0);
  assert.deepEqual(structure(wod), before);
  assert.equal(history.lastRow(), null);
});
test('undo again takes back the swap before it', () => {
  swapWithHistory(wod, 0);
  swapWithHistory(wod, 1);
  assert.equal(history.lastRow(), 1);
  assert.equal(history.undo(wod), 1);
  assert.equal(history.lastRow(), 0);
  assert.equal(history.undo(wod), 0);
  assert.equal(history.undo(wod), null);
});
for (const make of [amrap, deathBy, descendingCouplet]) {
  test(`${make.name}: an intensity picked after the swap stays`, () => {
    const wod = make('standard');
    const expected = make('standard');
    WorkoutGenerator.rescaleWodIntensity(expected, 'high');
    swapWithHistory(wod, 0);
    WorkoutGenerator.rescaleWodIntensity(wod, 'high');
    history.undo(wod);
    assert.deepEqual(structure(wod), structure(expected));
  });
}
```

- [ ] **Step 2: Run** `node --test test/swap-history.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** `push` stores a shallow copy of `wod` with a copy of each item, before the swap. `undo` removes keys the copy doesn't have, assigns the rest, and calls `rescaleWodIntensity` when the intensity differs.

- [ ] **Step 4: Wire it.** `push` before both `swapRowMovement` and `applyLadderMovementToWod`. `clear` in `UI.displayWod`. "Undo" shows last in the row `lastRow()` names, with the label "Undo swap". A tap calls `undo`, then `UI.updateWodRow(idx)`, so the title, the timer and the recent list follow. Add to `workout-card-rows.test.js`: after a swap in row 0 only row 0 has the button, and after `displayWod` no row has it.

- [ ] **Step 5: Run** `npm test`. Expected: PASS. Commit: `feat(ui): undo swaps`.

---

### Task 9: Timer bar and card

**Files:**

- Create: `src/ui/timer/timer-start.js`
- Modify: `src/ui/timer/timer-dock.js`, `src/ui/shell/timer-reset-guard.js`, `src/ui/ui.js`, `index.html` (both timer cards), `css/styles.css`
- Test: `test/timer-start.test.js`, `test/timer-dock-dom.test.js`, `test/shell-dom.test.js`, `e2e/timer-guard.spec.js`, `e2e/timer-restore.spec.js`, `e2e/app.spec.js`

**Interfaces:**

- Consumes: `play`, `flip`, `isWide`, `loadIndexHtml`, `WorkoutTimer` (unchanged)
- Produces:
  - `startButtonText(wod, plan, snap): { text: string, label: string }`
  - `UI.startWorkoutTimer(): void`: opens the timer and starts or continues it. Does nothing while the workout is outdated or empty.
  - `UI.openWorkoutTimer()` only opens it, for a restored timer. `UI.closeWorkoutTimer()` pauses and hides, and resets a finished timer.
  - `hasTimerInProgress(timer): boolean`, without the "is open" argument
  - `animateTimerOpen(isWide: boolean): Promise<void>` and `animateTimerClose(isWide: boolean): Promise<void>`

- [ ] **Step 1: Write the failing tests**

```js
test('the start button shows the length, then the time left', () => {
  const plan = { totalSeconds: 960 };
  assert.deepEqual(startButtonText(wod16, plan, { status: 'idle' }), {
    text: '16:00',
    label: 'Start timer, 16:00'
  });
  assert.deepEqual(startButtonText(wod16, plan, { status: 'paused', elapsedSec: 60 }), {
    text: '15:00',
    label: 'Continue timer, 15:00 left'
  });
});
test('a hidden timer with time left counts as in progress', () => {
  for (const s of ['countdown', 'running', 'paused']) {
    assert.equal(hasTimerInProgress({ getStatus: () => s }), true);
  }
  for (const s of ['idle', 'finished']) {
    assert.equal(hasTimerInProgress({ getStatus: () => s }), false);
  }
});
// test/timer-dock-dom.test.js: loadIndexHtml(), then renderTimerSnapshot with a snapshot per format
test('each format shows its own control', () => {
  render('AMRAP', 'running');
  assert.deepEqual(visible(), ['rounds']);
  render('AMRAP', 'countdown');
  assert.deepEqual(visible(), []);
  render('FOR_TIME', 'running');
  assert.deepEqual(visible(), ['finish']);
  render('EMOM', 'running');
  assert.deepEqual(visible(), ['now']);
  render('INTERVALS', 'running');
  assert.deepEqual(visible(), ['now']);
});
```

```js
// e2e/timer-guard.spec.js
test('a hidden timer asks once: Reset clears it for good', async ({ page }) => {
  await gotoApp(page);
  await startBtn(page).click();
  await expect(phase(page)).not.toHaveText(/get ready/i, { timeout: 10_000 });
  await page.locator('[data-timer-action="close"]:visible').click();
  await expect(startBtn(page)).toHaveAccessibleName(/Continue timer/);
  await changeDuration(page, 'long');
  await page.locator('#timerResetConfirmBtn').click();
  await rollBtn(page).click();
  await expect(page.locator('#timerResetDialog')).toBeHidden();
  await expect(startBtn(page)).toHaveAccessibleName(/^Start timer/);
});
test('turning the phone keeps the clock running', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await startBtn(page).click();
  await page.setViewportSize(WIDE);
  await expect(page.locator('#wodTimerDesktopCard')).toBeVisible();
  await expect(page.locator('#wodTimerCompactCard')).toBeHidden();
  await expect(page.locator('[data-timer-action="toggle"]:visible')).toHaveAccessibleName('Pause');
});
```

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Rebuild the cards.** `#wodTimerCompactCard` moves next to `#bottomBar`, fixed, 72px high, glass. It holds the clock (`data-timer-action="focus"`), rounds with +, and pause. EMOM and Tabata put "Now" on a line under the clock and grow in height. `#wodTimerDesktopCard` stays in `#wodTimerSection`, which moves between the prescription line and the movements and is sticky below the header. While the phone bar shows, `--bottom-inset` is its height, so messages and the end of the page stay clear of it. It holds a 64px clock, −, +, pause, full screen, close and the progress line. Keep every `data-timer-*` attribute that keeps its job, and `renderTimerSnapshot`'s cached keys. Remove the old grid classes and `animateWorkspaceFlip`.

- [ ] **Step 4: Start, end, continue.** Both start buttons call `UI.startWorkoutTimer()`. While the workout is outdated they are disabled. `markWodOutdated`'s `onOutdated` also calls `WorkoutTimer.reset()`, because a hidden timer would otherwise ask again on Roll. `displayWod` closes the timer. Phase colors keep today's meaning: tint for work, orange for rest and countdown, rose for the last seconds, green for finished, each with its word. A restored timer still opens paused with its message.

- [ ] **Step 5: Motion.** Phone: the bar appears with `clip-path: inset()` from the start pill's rect to its full size while Setup and Roll fade. Wide: the card fades in from 8px above and `flip` moves the movements down. Close plays both backwards. The state changes first and the motion follows, so a tap on End during Start works.

- [ ] **Step 6: Update** `e2e/app.spec.js` "timer starts, advances, pauses and resumes": one tap starts it. `timer-restore.spec.js` keeps its assertions.

- [ ] **Step 7: Run** the full checks. Expected: PASS, including `ios-wrapper-contract`. Commit: `feat(timer): one-tap start, timer bar and card`.

---

### Task 10: Full-screen timer and round feedback

**Files:**

- Modify: `src/ui/modals/timer-focus-modal.js`, `src/ui/modals/sheet-drag.js`, `src/ui/round-feedback.js`, `src/ui/timer/timer-dock.js`, `index.html` (`#timerFocusModal`), `css/styles.css`
- Test: `test/round-feedback.test.js`, `test/timer-dock-dom.test.js`, `e2e/app.spec.js`, `e2e/layout.spec.js`

**Interfaces:**

- Consumes: `setRollingText`, `play`, `bindSheetDrag`
- Produces:
  - `RoundFeedback.sync(value: number)`, as today
  - `RoundFeedback.bump(delta: number, value: number, origin?: { x: number, y: number } | null)`
  - `tapOrigin(event: MouseEvent): { x, y } | null`: null for keyboard clicks, then the wave starts at the number
  - `bindSheetPull({ handle, open }): void`: drag up from the timer bar

- [ ] **Step 1: Write the failing tests**

```js
test('twenty fast taps: right number, one wave per timer view', async () => {
  for (let n = 1; n <= 20; n += 1) RoundFeedback.bump(1, n, { x: 10, y: 10 });
  assert.equal(counter().textContent, '20');
  assert.equal(document.querySelectorAll('.round-wave').length, scenes().length);
  await finishAnimations();
  assert.equal(counter().childNodes.length, 1);
});
test('removing a round has no wave', () => {
  RoundFeedback.sync(3);
  RoundFeedback.bump(-1, 2, { x: 10, y: 10 });
  assert.equal(waveAnimations(), 0);
  assert.equal(tint(), 'down');
});
test('with reduced motion only the color changes', () => {
  setReducedMotion(true);
  RoundFeedback.bump(1, 1, null);
  assert.equal(waveAnimations(), 0);
  assert.equal(rollAnimations(), 0);
  assert.equal(tint(), 'up');
});
```

```js
// e2e/layout.spec.js
for (const size of [PHONE, { width: 844, height: 390 }, { width: 320, height: 568 }, WIDE]) {
  test(`full-screen timer fits at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await gotoApp(page);
    await startBtn(page).click();
    await page.locator('[data-timer-action="focus"]:visible').first().click();
    for (const action of ['toggle', 'reset', 'mute', 'end']) {
      await expect(page.locator(`#timerFocusCard [data-timer-action="${action}"]`)).toBeInViewport({
        ratio: 1
      });
    }
  });
}
```

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Rebuild the sheet.** `data-surface="full"`: clock 112px on a phone and 210px on a wide screen, progress, movements, the tap area for rounds (`data-timer-context-btn`) with − in its corner, then pause, reset, sound and End (`data-timer-action="end"`, same as `close`). For time shows Finish in place of the tap area. EMOM and Tabata show the current movement with its figure, and "Next". Wide uses two columns. In landscape below 540px high, clock and tap area sit side by side. The way back is the arrow button (`#closeTimerFocusBtn`), dragging down, or Escape.

- [ ] **Step 4: Rework `round-feedback.js`.** `setRollingText` replaces its own rolling code. Blue going up, amber going down, fading over about a second. One `.round-wave` element per timer view, restarted on each tap, clipped to the view, growing from `origin` at 18% `--blue`. `navigator.vibrate?.(15)`. Remove the glow and the pop.

- [ ] **Step 5: Pull up.** Dragging the phone bar up more than 40px opens the sheet, following the finger. A tap on the clock does the same.

- [ ] **Step 6: Run** the full checks. Expected: PASS. Commit: `feat(timer): full-screen timer as a sheet, wave when a round counts`.

---

### Task 11: Remaining motion

**Files:**

- Modify: `src/ui/workout-card.js`, `src/ui/ui.js`, `src/ui/timer/timer-dock.js`, `css/styles.css`, `index.html`
- Test: `test/workout-card-rows.test.js`, `e2e/a11y.spec.js`, `e2e/app.spec.js`

**Interfaces:**

- Consumes: everything above
- Produces: `renderWorkoutCard(wod, { animate, playPreview })` keeps its signature

- [ ] **Step 1: Write the failing tests**

```js
// e2e/app.spec.js
test('rolling twice quickly shows the second workout, fully visible', async ({ page }) => {
  await gotoApp(page);
  await pickWorkouts(page, 'Generated'); // a benchmark's signature has no movements
  await rollBtn(page).dblclick();
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll('#wodTitle, [data-wod-row-index]')].every(
          (el) => getComputedStyle(el).opacity === '1'
        )
      )
    )
    .toBe(true);
  const { movementIds } = await readWorkout(page);
  const latest = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)).recentWorkoutSignatures,
    PREFS_KEY
  );
  // The last one belongs to the second roll: "AMRAP:burpees-pullups".
  expect(latest.at(-1).split(':')[1]).toBe([...movementIds].sort().join('-'));
});
// e2e/a11y.spec.js, reduced motion
test('nothing travels with reduced motion', async ({ page }) => {
  await gotoApp(page);
  await rollBtn(page).click();
  await startBtn(page).click();
  expect(
    await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.effect.getKeyframes().some((k) => k.transform && k.transform !== 'none'))
          .length
    )
  ).toBe(0);
});
```

`pickWorkouts` is a new helper in `e2e/fixtures/test.js`: open Setup if needed, use the Workouts menu.

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Implement.** Roll and loading a benchmark: the Roll icon turns 180° in 400ms, the old workout fades out in 120ms, the new title and rows fade in from 8px, 30ms apart. The new workout is in the page before the fade starts. Pause, play and sound icons change with a scale from `.9`. `.press` goes on every control that lacks it.

- [ ] **Step 4: Clean up.** Delete unused CSS: `text-pulse`, `btn-bump`, `timer-dock-*`, `intensity-panel-*`, `wod-card-refresh`, `round-glow`. Run `grep -rn "zinc-\|slate-" src/ui index.html`. Expected: matches only inside the progression graph, whose inside doesn't change.

- [ ] **Step 5: Run** the full checks. Expected: PASS. Show the owner on the dev server and ask about the strength of the motion. Commit: `feat(ui): motion for rolling, icons and presses`.

---

### Task 12: Checks, documents and release

**Files:**

- Modify: `DESIGN.md`, `src/ui/README.md`, `README.md` (screenshots, if it has any), `e2e/a11y.spec.js`, `e2e/screenshots.spec.js`
- Delete: `docs/specs/2026-12-28-native-ios-redesign-mockup/`
- Test: `e2e/a11y.spec.js`, `e2e/layout.spec.js`, `e2e/screenshots.spec.js`

- [ ] **Step 1: Extend the accessibility checks.** Axe for the main page, Setup sheet, Equipment page, an open row, a menu, timer bar, timer card and full-screen timer, in light and dark. Add a test that every visible `button, a, [role="switch"], summary` is at least 44x44 with its `.touch-target` area, at 390px and 1280px.

- [ ] **Step 2: Keyboard.** One e2e test at `WIDE` that only uses keys: change the length, open the Format menu and pick EMOM, turn Equipment to Off, roll, open a question, swap, undo, start, count or finish, end.

- [ ] **Step 3: Screenshots.** Add to `screenshots.spec.js`: whole page, Setup, an open row and the timer, for phone and wide, light and dark. Render them with `npm run test:e2e:update-screenshots`, then look at each one against the mockup.

- [ ] **Step 4: Old links and settings.** Run `node --test test/old-links.test.js test/app-state-validation.test.js` and the share round-trip e2e test. Expected: PASS without a change to those tests.

- [ ] **Step 5: Go through the spec's "Every feature of today's app is still there"** against `main`: open both versions side by side and tick off each control in `main`'s `index.html`. Write any difference into the PR text.

- [ ] **Step 6: Documents.** Rewrite `DESIGN.md` for the new design, with the names from `css/tokens.css`. Update `src/ui/README.md`: motion, segments, sheets, Setup placement, Undo, and what the iPhone app relies on. Delete the mockup folder and fix the link to it in the spec.

- [ ] **Step 7: iPhone.** The owner goes through this in Safari: roll, setup, equipment, swap chain and undo, start, count rounds quickly, full screen up and down, lock and unlock the phone, light and dark, landscape. Fix what they find.

- [ ] **Step 8: Release.** Rebase the stack onto `origin/main` if it moved and run all checks. After the owner's yes, merge the whole stack as 5.0.0, which deploys it.
