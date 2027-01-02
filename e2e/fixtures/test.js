// Shared Playwright fixtures:
//  - Math.random is replaced by a seeded generator before any app code runs,
//    so every page load rolls the same workout.
//  - Every test fails on console errors or uncaught page errors.
import { CLASSICAL_BENCHMARKS } from '../../src/data/benchmarks.js';
import { test as base, expect } from '@playwright/test';

export const DEFAULT_SEED = 20261216;

// How many Math.random() calls libraries make while their modules load, before
// any app code runs. lit-html makes one, for its template marker. These calls get
// their own stream, so the app's rolls (and the screenshot baselines) don't shift
// when a library is added. The "same seed" test pins the first workout and fails
// if this count is wrong.
const LIBRARY_LOAD_RANDOM_CALLS = 1;

// Same algorithm as test/helpers/seeded-random.js (mulberry32), inlined because
// init scripts run inside the page.
function installSeededRandom({ seed, libraryCalls }) {
  const mulberry32 = (s) => {
    let a = s >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const appRandom = mulberry32(seed);
  const libraryRandom = mulberry32(seed ^ 0x5bd1e995);
  let libraryCallsLeft = libraryCalls;
  Math.random = function random() {
    if (libraryCallsLeft > 0) {
      libraryCallsLeft -= 1;
      return libraryRandom();
    }
    return appRandom();
  };
}

// Font requests can be blocked or 404 in some sandboxed environments; that is
// not an app bug, so those messages are ignored.
const IGNORED_ERRORS = [
  /\.(woff2?|ttf|otf)\b.*\b(40[34])\b/i,
  /Failed to load resource.*\b(403|404)\b.*font/i
];

function instrumentPage(page, seed, errors) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const where = msg.location()?.url || '';
    if (IGNORED_ERRORS.some((re) => re.test(`${where} ${text}`))) return;
    errors.push(`console.error: ${text}${where ? ` (${where})` : ''}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return page.addInitScript(installSeededRandom, {
    seed,
    libraryCalls: LIBRARY_LOAD_RANDOM_CALLS
  });
}

export const test = base.extend({
  seed: [DEFAULT_SEED, { option: true }],

  _errors: async ({}, use, testInfo) => {
    const errors = [];
    await use(errors);
    if (!testInfo.annotations.some((a) => a.type === 'allow-console-errors')) {
      expect(errors, 'no console errors or uncaught exceptions').toEqual([]);
    }
  },

  page: async ({ page, seed, _errors }, use) => {
    await instrumentPage(page, seed, _errors);
    await use(page);
  },

  // Opens a page in a brand-new browser context (empty localStorage), seeded
  // and error-checked like `page`. The app saves its preferences and recent
  // workout history on its own schedule, so clearing storage and reloading is
  // not a reliable "first visit".
  freshPage: async ({ browser, seed, _errors, contextOptions, viewport }, use) => {
    const contexts = [];
    await use(async () => {
      const context = await browser.newContext({ ...contextOptions, viewport });
      contexts.push(context);
      const page = await context.newPage();
      await instrumentPage(page, seed, _errors);
      return page;
    });
    await Promise.all(contexts.map((c) => c.close()));
  }
});

export { expect };

// --- helpers ---------------------------------------------------------------

export const PHONE = { width: 390, height: 844 };
export const WIDE = { width: 1280, height: 800 };

/** Roll, at the bottom of the page. The phone's Setup sheet has another one. */
export const rollBtn = (page) => page.locator('#rerollWodBtn');

/** The start button: in the phone's bottom bar, and beside the title on a wide screen. */
export const startBtn = (page) => page.locator('#wodTimeCapBadge:visible, #wodStartBtn:visible');

/** One tap starts the timer. */
export async function startTimer(page) {
  await startBtn(page).click();
  await expect(page.locator('[data-timer-action="toggle"]:visible')).toHaveAccessibleName('Pause');
  await page.waitForTimeout(400); // until then the phone's bar takes a tap for a double tap
}

/**
 * Show a generated workout of `format`, with three movements or more, or the benchmark of that
 * id. One that is for time has no rounds to count: take a benchmark for that.
 */
export async function showWorkout(page, format) {
  await page.evaluate(
    async ([kind, benchmark]) => {
      const { AppState, UI, WorkoutGenerator, WorkoutTimer } = await new Promise((onInit) => {
        globalThis.WodrollExtensions.register({ id: 'workout-test', onInit });
      });
      if (benchmark) {
        UI.displayWod(WorkoutGenerator.formatBenchmarkWod(benchmark), { animate: false });
        return;
      }
      AppState.format = kind;
      let wod;
      do wod = WorkoutGenerator.generate();
      while (
        wod.isBenchmark ||
        wod.format !== kind ||
        wod.items.length < 3 ||
        WorkoutTimer.buildPlan(wod).target
      );
      UI.displayWod(wod, { animate: false });
    },
    [format, CLASSICAL_BENCHMARKS.find((b) => b.id === format)]
  );
}

/**
 * Show a workout of `format` with its timer open and drawn as running, but standing still.
 * @param {{ elapsed?: number, rounds?: number, status?: string }} [at]
 */
export async function runningTimer(
  page,
  format,
  { elapsed = 75, rounds = 3, status, isLive = false } = {}
) {
  await showWorkout(page, format);
  await page.evaluate(
    async ([elapsedSec, count, shown, runs]) => {
      const { UI, WorkoutTimer } = await new Promise((onInit) => {
        globalThis.WodrollExtensions.register({ id: 'timer-test', onInit });
      });
      WorkoutTimer.restoreState({ elapsedMs: elapsedSec * 1000, countdownMs: 0, rounds: count });
      UI.openWorkoutTimer();
      if (runs) WorkoutTimer.startOrPause();
      else UI.renderTimerSnapshot({ ...WorkoutTimer.getSnapshot(), status: shown });
    },
    [elapsed, rounds, status ?? 'running', isLive]
  );
  await page.waitForTimeout(600); // it moves into place
}

/** Draw the timer as if it were `status`, until something draws it again. */
export function drawTimerAs(page, status) {
  return page.evaluate(async (shown) => {
    const { UI, WorkoutTimer } = await new Promise((onInit) => {
      globalThis.WodrollExtensions.register({ id: 'draw-test', onInit });
    });
    UI.renderTimerSnapshot({ ...WorkoutTimer.getSnapshot(), status: shown });
  }, status);
}

/** Stop clears the timer, and asks first when something was done. */
export async function endTimer(page) {
  await page.locator('[data-timer-action="stop"]:visible').click();
  await answerStop(page);
  await expect(startBtn(page)).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

/** Open the question that Stop asks. */
export async function askStop(page) {
  await runningTimer(page, 'AMRAP', { status: 'paused' });
  await page.locator('[data-timer-action="stop"]:visible').click();
}

/** Confirm Stop, if it asks. */
export async function answerStop(page) {
  const dialog = page.locator('#timerResetDialog');
  await expect(
    page.locator('html:not(.timer-open), #timerResetDialog[open]').first()
  ).toBeAttached();
  if (await dialog.isVisible()) await dialog.locator('#timerResetConfirmBtn').click();
}

/** Bring Setup into view: the phone's sheet, or the sidebar of a wide screen. */
export async function openSetup(page) {
  const toggle = page.locator('#showSetupBtn');
  if (await toggle.isVisible()) {
    await toggle.click();
    await atRest(page.locator('#setupColumn'));
    await atRest(page.locator('#wodPrimaryColumn')); // it has made room
  }
  if (!(await page.locator('#openSetupBtn').isVisible())) return;
  await page.locator('#openSetupBtn').click();
  await atRest(page.locator('#setupSheetCard'));
}

/** Wait until `card` and what is in it have stopped moving. */
export async function atRest(card) {
  await expect(card).toBeVisible();
  await card.evaluate((el) => {
    const ending = el
      .getAnimations({ subtree: true })
      .filter((animation) => animation.effect.getComputedTiming().endTime !== Infinity);
    return Promise.allSettled(ending.map((animation) => animation.finished));
  });
}

export async function gotoApp(page, path = '') {
  await page.goto(path);
  await expect(page.locator('#wodTitle')).not.toBeEmpty();
  await expect(page.locator('#wodCardBody [data-wod-prescription-text]').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

export async function readWorkout(page) {
  return page.evaluate(() => ({
    title: document.getElementById('wodTitle').textContent.trim(),
    movementIds: [
      ...document.querySelectorAll('#wodCardBody button[data-demo-mov][data-wod-row]')
    ].map((b) => b.dataset.demoMov),
    prescriptions: [...document.querySelectorAll('#wodCardBody [data-wod-prescription-text]')].map(
      (e) => e.textContent.trim()
    ),
    reps: [...document.querySelectorAll('#wodCardBody [data-wod-row-index]')].map(
      (row) => row.querySelector('[data-wod-reps-badge]')?.textContent.trim() ?? ''
    )
  }));
}

/** Show a message the way the iPhone app does. */
export function showToast(page, message) {
  return page.evaluate(async (text) => {
    const { UI } = await new Promise((onInit) => {
      globalThis.WodrollExtensions.register({ id: 'toast-test', onInit });
    });
    UI.showToast(text);
  }, message);
}

/** A choice of one of Setup's segmented controls, also of the equipment beside it. */
export const setupChoice = (page, name, value) =>
  page.locator(
    `:is(#setupPanel, #equipmentModal) [data-segmented="${name}"] [data-value="${value}"]`
  );

/** Pick from the menu of one of Setup's rows. */
export async function pickFromMenu(page, row, value) {
  await page.locator(`[data-setup-row="${row}"]`).click();
  await page.locator(`[role="menu"] [data-value="${value}"]`).click();
}

/** Setup > Workouts, and close Setup again. */
export async function pickWorkouts(page, label) {
  await openSetup(page);
  await page.locator('[data-setup-row="mode"]').click();
  await page.locator('[role="menu"]').getByText(label, { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

/** Setup > Movements. */
async function openMovements(page) {
  await openSetup(page);
  await page.locator('#openAdvancedModalBtn').click();
}

/** Setup > Movements > Intensity. */
export async function openIntensityChart(page) {
  await openMovements(page);
  await page.locator('[data-segmented="movement-view"] [data-value="intensity"]').click();
  await expect(page.locator('[data-intensity-chart]')).toBeVisible();
}

/** Open the first question of the workout's rows. */
export async function openQuestion(page) {
  await page.locator('[data-ask]').first().click();
  await expect(page.locator('.wod-options:not([hidden]) .wod-option').first()).toBeVisible();
  await page.waitForTimeout(600); // it has unfolded and scrolled into view
}

/** Setup > Equipment: a page of the phone's sheet, or a panel beside Setup. */
export const equipmentView = (page) =>
  page.locator('[data-setup-page="equipment"]:not([inert]), #equipmentModal:not(.hidden)');

export const MODALS = {
  advanced: {
    modal: '#advancedModal',
    open: openMovements,
    close: '#closeAdvancedModalBtn'
  },
  demo: {
    modal: '#movementDemoModal',
    open: (page) =>
      page.locator('#wodCardBody button[data-demo-mov][data-wod-row]').first().click(),
    close: '#closeDemoModalBtn'
  },
  benchmarks: {
    modal: '#benchmarksModal',
    open: (page) => page.locator('#openBenchmarksModalBtn').click(),
    close: '#closeBenchmarksModalBtn'
  },
  share: {
    modal: '#shareModal',
    open: (page) => page.locator('#shareWodBtn').click(),
    close: '#closeShareModalBtn'
  },
  scale: {
    modal: '#scaleModal',
    open: (page) => page.locator('#openScaleModalBtn').click(),
    close: '#closeScaleModalBtn'
  },
  timerFocus: {
    modal: '#timerFocusModal',
    open: async (page) => {
      const focusBtn = page.locator('[data-timer-action="focus"]:visible');
      if (!(await focusBtn.isVisible())) await startTimer(page);
      await focusBtn.click();
    },
    close: '#closeTimerFocusBtn'
  }
};
