import fs from 'node:fs';
import {
  atRest,
  test,
  expect,
  gotoApp,
  readWorkout,
  MODALS,
  openIntensityChart,
  runningTimer,
  showToast,
  PHONE,
  WIDE,
  pickWorkouts,
  rollBtn,
  startTimer,
  askStop
} from './fixtures/test.js';

const SHARE_LINKS = JSON.parse(
  fs.readFileSync(new URL('./fixtures/share-links.json', import.meta.url), 'utf8')
);
const PREFS_KEY = 'wodroll_local_prefs_v3';

test.use({ viewport: WIDE });

test('page loads with no console errors', async ({ page }) => {
  // The fixture fails the test on any console error / page error.
  await gotoApp(page);
  await expect(page).toHaveTitle(/WODROLL/i);
  await page.waitForTimeout(500); // let late async init (icons, canvases) settle
});

test('the same seed always rolls the same first workout', async ({ page, freshPage }) => {
  await gotoApp(page);
  const first = await readWorkout(page);
  // The workout in the screenshot baselines. If this changes, the seeded sequence
  // shifted (see LIBRARY_LOAD_RANDOM_CALLS in fixtures/test.js).
  expect(first.title).toBe('Death By Pull-Ups');
  const second = await freshPage();
  await gotoApp(second);
  expect(await readWorkout(second)).toEqual(first);
});

test('one roll saves the preferences exactly once and records the workout once', async ({
  page
}) => {
  await gotoApp(page);
  await page.evaluate((key) => {
    window.__prefWrites = 0;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) window.__prefWrites++;
      return setItem.call(this, k, v);
    };
  }, PREFS_KEY);
  const before = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)).recentWorkoutSignatures.length,
    PREFS_KEY
  );
  await rollBtn(page).click();
  const after = await page.evaluate(
    (k) => ({
      writes: window.__prefWrites,
      recent: JSON.parse(localStorage.getItem(k)).recentWorkoutSignatures.length
    }),
    PREFS_KEY
  );
  expect(after.writes).toBe(1);
  expect(after.recent).toBe(before + 1);
});

test('re-roll renders a workout card with movement rows', async ({ page }) => {
  await gotoApp(page);
  const before = await readWorkout(page);
  await rollBtn(page).click();
  await expect.poll(async () => (await readWorkout(page)).title).not.toBe(before.title);
  const after = await readWorkout(page);
  expect(after.movementIds.length).toBeGreaterThan(0);
  expect(after.prescriptions.length).toBe(after.movementIds.length);
  expect(after.prescriptions.every((p) => p.length > 0)).toBe(true);
});

for (const [name, m] of Object.entries(MODALS)) {
  test(`${name} modal opens and closes by button and by Escape`, async ({ page }) => {
    await gotoApp(page);
    const modal = page.locator(m.modal);
    await expect(modal).toBeHidden();

    await m.open(page);
    await expect(modal).toBeVisible();
    await page.locator(m.close).click();
    await expect(modal).toBeHidden();

    await m.open(page);
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  });
}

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

/** Wait until the old workout is gone, and check that all of the new one is there. */
async function expectOneWholeWorkout(page) {
  await expect(page.locator('.wod-old')).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const list = document.getElementById('wodMovementsList');
        const parts = [
          ...document.getElementById('wodTitle').parentElement.children,
          ...list.children
        ];
        return parts.filter((el) => {
          const { opacity, transform } = getComputedStyle(el);
          return opacity !== '1' || transform !== 'none';
        }).length;
      })
    )
    .toBe(0);
}

test('a roll in the middle of a loading benchmark or a swap wins', async ({ page }) => {
  await loadCindy(page);
  await pickWorkouts(page, 'Generated');
  await rollBtn(page).click();
  await page.locator('#openBenchmarksModalBtn').click();
  await page.locator('#benchmarksModal').getByText('Cindy').first().click();
  await rollBtn(page).click();
  await expect(page.locator('#wodTitle')).not.toHaveText('Cindy');
  await expectOneWholeWorkout(page);
  const rows = page.locator('#wodMovementsList [data-wod-row-index]');
  expect(await rows.count()).toBe((await readWorkout(page)).movementIds.length);

  await loadCindy(page);
  await page.locator('#wodMovementsList [data-ask]').first().click();
  await page.evaluate(() => {
    document.querySelector('#wodMovementsList .wod-option').click();
    document.querySelector('#rerollWodBtn').click();
  });
  await expect(page.locator('#wodTitle')).not.toHaveText('Cindy');
  await expectOneWholeWorkout(page);
  await expect(page.locator('#wodMovementsList')).toHaveCSS('height', /px$/);
  expect(await page.locator('#wodMovementsList').evaluate((el) => el.style.height)).toBe('');
});

test('light and dark change at once, text and cards together', async ({ page }) => {
  await gotoApp(page);
  const colors = () =>
    page.evaluate(() =>
      [
        'body',
        '#wodTitle',
        '#wodMovementsList',
        '#wodMovementsList button',
        '#rerollWodBtn',
        '#shareWodBtn'
      ]
        .map((selector) => document.querySelector(selector))
        .map((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor].join())
    );
  const before = await colors();
  await page.evaluate(() => document.querySelector('#themeToggleBtn').click());
  const atOnce = await colors();
  await page.waitForTimeout(500);
  expect(atOnce).toEqual(await colors());
  expect(atOnce).not.toEqual(before);
});

/** The link at the end of the copied description. */
const copiedLink = (page) =>
  page.evaluate(async () => (await navigator.clipboard.readText()).match(/https?:\S+$/)[0]);

test('share round trip opens the same workout in a new page', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await gotoApp(page);
  await rollBtn(page).click(); // share something other than the first roll
  await expect(page.locator('#wodCardBody [data-wod-prescription-text]').first()).toBeVisible();
  const original = await readWorkout(page);

  await page.locator('#shareWodBtn').click();
  await expect(page.locator('#shareModal')).toBeVisible();
  await page.locator('[data-share-action="copy-text"]').click();
  await expect(page.locator('[data-share-action="copy-text"]')).toHaveAttribute(
    'data-state',
    'done'
  );
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/[?&]wod=/);
  const shareUrl = await copiedLink(page);

  const other = await context.newPage();
  await gotoApp(other, shareUrl);
  const reopened = await readWorkout(other);
  expect(reopened.title).toBe(original.title);
  expect(reopened.movementIds).toEqual(original.movementIds);
  expect(reopened.prescriptions).toEqual(original.prescriptions);
  expect(reopened.reps).toEqual(original.reps);
});

test('swapping the move a name is about renames the workout, also in the copied link', async ({
  page,
  context
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Pull-ups, air squats and sit-ups, named after the pull-ups.
  await gotoApp(page, '?wod=QtkPAA8fNgEMAPQ');
  const title = page.locator('#wodTitle');
  await expect(title).toHaveText('Pull Yourself Together');

  await page.locator('[data-ask="gear"][data-ask-index="0"]').click();
  await page
    .locator('#wodCardBody [data-swap-item-index="0"][data-swap-mov-id="table_rows"]')
    .click();
  await expect(title).not.toHaveText('Pull Yourself Together');
  await expect.poll(async () => (await readWorkout(page)).movementIds[0]).toBe('table_rows');
  const swapped = await readWorkout(page);
  await expect(page.locator('#timerFocusWodTitle')).toHaveText(swapped.title);
  await expect(page.locator('#sharedWodTitleNotice')).toHaveText(swapped.title);

  await page.locator('#shareWodBtn').click();
  await page.locator('[data-share-action="copy-text"]').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/[?&]wod=/);
  const other = await context.newPage();
  await gotoApp(other, await copiedLink(page));
  expect(await readWorkout(other)).toEqual(swapped);
});

test.describe('saved share links keep opening the same workout', () => {
  for (const link of SHARE_LINKS) {
    test(link.name, async ({ page, freshPage }) => {
      if (link.format === 'cfg') {
        await gotoApp(page, link.path);
        const prefs = await page.evaluate(
          (k) => JSON.parse(localStorage.getItem(k) || 'null'),
          PREFS_KEY
        );
        expect(prefs).toMatchObject(link.expected.prefs);
        await expect(page.locator('html')).toHaveClass(/\bdark\b/);
        // Seeded: opening the same setup link on a fresh device rolls the same workout.
        const first = await readWorkout(page);
        const again = await freshPage();
        await gotoApp(again, link.path);
        expect(await readWorkout(again)).toEqual(first);
        return;
      }
      for (const p of [page, await freshPage()]) {
        await gotoApp(p, link.path);
        // Tabata rows leave their interval to the header, so look for it there.
        const interval = / \((\d+s Work \/ \d+s Rest)\)$/;
        const { prescriptions } = link.expected;
        // The saved prescriptions hold the reps.
        const { reps: _reps, title, ...shown } = await readWorkout(p);
        const { title: name, ...expected } = link.expected;
        // The generator writes names in capitals, the card shows them in title case.
        expect(title.toUpperCase()).toBe(name.toUpperCase());
        expect(shown).toEqual({
          ...expected,
          prescriptions: prescriptions.map((text) => text.replace(interval, ''))
        });
        const [, shared] = prescriptions.join('\n').match(new RegExp(interval, 'm')) ?? [];
        if (shared)
          await expect(p.locator('#wodPrescriptionHeader')).toContainText(shared, {
            ignoreCase: true
          });
        await expect(p.locator('#sharedWodNotice')).toBeVisible();
      }
    });
  }
});

test('timer starts, advances, pauses and resumes', async ({ page }) => {
  test.setTimeout(45_000);
  await gotoApp(page);
  await startTimer(page);
  const toggle = page.locator('[data-timer-action="toggle"]:visible');
  const clock = page.locator('[data-timer-clock]:visible');
  const phase = page.locator('[data-timer-phase]:visible');
  // A short "get ready" countdown runs first; wait until the workout clock runs.
  await expect(phase).not.toHaveText(/get ready/i, { timeout: 10_000 });
  const running = await clock.textContent();
  await expect(clock).not.toHaveText(running, { timeout: 5_000 });

  await toggle.click();
  await expect(toggle).toHaveText(/resume/i);
  const paused = await clock.textContent();
  await page.waitForTimeout(2_200);
  await expect(clock).toHaveText(paused);

  await toggle.click();
  await expect(toggle).toHaveText(/pause/i);
  await expect(clock).not.toHaveText(paused, { timeout: 5_000 });
});

test('digits of numbers that roll, and of the clock, are equally wide', async ({ page }) => {
  await gotoApp(page);
  const expectTabular = async (selector) => {
    const numbers = page.locator(selector);
    await expect(numbers.first()).toBeVisible();
    for (const number of await numbers.all()) {
      await expect(number).toHaveCSS('font-variant-numeric', /tabular-nums/);
    }
  };
  for (const [size, clock] of [
    [PHONE, '#wodTimerCompactCard'],
    [WIDE, '#wodTimerDesktopCard']
  ]) {
    await page.setViewportSize(size);
    await runningTimer(page, 'AMRAP');
    await expectTabular('.rolling-number:visible');
    for (const number of ['[data-wod-reps-badge]', `${clock} [data-round-counter]`]) {
      await expect(page.locator(number).first()).toHaveClass(/rolling-number/);
    }
    await expectTabular(`${clock} [data-timer-clock]`);
  }
  await page.locator('#wodTimerDesktopCard [data-timer-action="focus"]').click();
  await expectTabular('#timerFocusModal [data-timer-clock]');
  await expectTabular('#timerFocusModal [data-round-counter]');
});

test('light/dark theme toggle persists across reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await gotoApp(page);
  const html = page.locator('html');
  await expect(html).not.toHaveClass(/\bdark\b/);
  const button = page.locator('#themeToggleBtn');
  await expect(button).toHaveAccessibleName('Switch to dark theme');

  await button.click();
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(button).toHaveAccessibleName('Switch to light theme');
  await page.reload();
  await gotoApp(page);
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(button).toHaveAccessibleName('Switch to light theme');

  await button.click();
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.reload();
  await gotoApp(page);
  await expect(html).not.toHaveClass(/\bdark\b/);
  // That is what the device shows too, so the page follows it from now on.
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveClass(/\bdark\b/);
});

/** Cindy opens with pull-ups; Minimal, the gear at the start, has the pull-up bar as optional. */
async function loadCindy(page) {
  await gotoApp(page);
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  await page.locator('#openBenchmarksModalBtn').click();
  await page.locator('#benchmarksModal').getByText('Cindy').first().click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await atRest(page.locator('#wodCardContainer'));
}

test('a question opens its row, and an option changes the movement', async ({ page }) => {
  await loadCindy(page);
  const row = page.locator('[data-wod-row-index="0"]');
  const name = row.locator('[data-wod-prescription-text]');
  const tooHard = row.getByRole('button', { name: 'Too hard?' });
  const noBar = row.getByRole('button', { name: 'No gear? Swap pull-up bar' });
  const options = row.getByRole('group').getByRole('button');
  const closed = (await row.boundingBox()).height;
  await expect(name).toHaveText('Pull-Ups');
  await expect(options).toHaveCount(0);

  await noBar.click();
  await expect(noBar).toHaveAttribute('aria-expanded', 'true');
  await expect(options).toHaveCount(2);
  await tooHard.click();
  await expect(noBar).toHaveAttribute('aria-expanded', 'false');
  await expect(options).toHaveCount(1);
  await expect(options).toContainText('Bar Inverted Rows');

  await options.click();
  await expect(name).toHaveText('Bar Inverted Rows');
  await expect(options).toHaveCount(0);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  // The new movement has questions of its own.
  await expect(tooHard).toHaveAttribute('aria-expanded', 'false');
  await expect(row.getByRole('button', { name: 'No gear? Swap dip bars' })).toBeVisible();
  await expect(noBar).toHaveCount(0);
  await expect.poll(async () => (await row.boundingBox()).height).toBeCloseTo(closed, 1);
});

for (const [place, viewport] of Object.entries({ 'a phone': PHONE, 'a wide screen': WIDE })) {
  test(`the options of a row that closes fade where they are, on ${place}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await loadCindy(page);
    const question = page.locator('[data-ask="scale"][data-ask-index="0"]');
    await question.click();
    await atRest(page.locator('#wodCardContainer'));
    const placeOf = () =>
      page.locator('[data-wod-row-index="0"]').evaluate((row) => {
        const { top, height } = row.querySelector('.wod-options').getBoundingClientRect();
        return [top - row.getBoundingClientRect().top, height].map(Math.round);
      });
    const open = await placeOf();
    // Read in the same task as the tap: the options are still there then.
    const closing = await question.evaluate((el) => {
      el.click();
      const row = el.closest('.wod-row');
      const { top, height } = row.querySelector('.wod-options').getBoundingClientRect();
      return [top - row.getBoundingClientRect().top, height].map(Math.round);
    });
    expect(closing).toEqual(open);
  });
}

test('with the keyboard: a question, an option, and the focus is on that row', async ({ page }) => {
  await loadCindy(page);
  const row = page.locator('[data-wod-row-index="0"]');
  const question = row.getByRole('button', { name: 'No gear? Swap pull-up bar' });
  await question.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(row.locator('[data-swap-item-index]').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(question).toBeFocused();
  await expect(question).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(row.locator('[data-wod-prescription-text]')).toHaveText('Ring Pull-Ups');
  const top = row.locator('[data-demo-mov]');
  await expect(top).toBeFocused();
  expect(await top.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
  await page.keyboard.press('Enter');
  await expect(page.locator('#movementDemoModal')).toBeVisible();
});

test('everything works with the keyboard alone, from the length to the end of the timer', async ({
  page
}) => {
  await gotoApp(page);
  const focused = page.locator(':focus');
  /** Press `key` until the focus is on `selector`. */
  const goTo = async (selector, key = 'Tab') => {
    for (let i = 0; i < 80; i++) {
      if (await focused.evaluateAll(([el], wanted) => el?.matches(wanted), selector)) return;
      await page.keyboard.press(key);
    }
    throw new Error(`${key} never reached ${selector}`);
  };
  const press = (key) => page.keyboard.press(key);

  await goTo('#showSetupBtn');
  await press('Enter');
  await expect(focused).toHaveAccessibleName('Close Setup');
  await goTo('[data-segmented="duration"] button');
  await press('ArrowRight');
  await expect(focused).toHaveText('25+ min');
  await expect(focused).toHaveAttribute('aria-checked', 'true');

  await goTo('[data-setup-row="format"]');
  await press('Enter');
  await expect(page.getByRole('menuitemradio', { name: 'Any' })).toBeFocused();
  await press('ArrowDown');
  await press('ArrowDown');
  await press('Enter');
  await expect(page.locator('[data-setup-row="format"]')).toBeFocused();
  await expect(page.locator('[data-setup-row="format"]')).toHaveText(/EMOM/);

  await goTo('[data-setup-row="equipment"]');
  await press('Enter');
  await goTo('[data-segmented="equipment-running_area"] button');
  await press('ArrowRight');
  await expect(focused).toHaveText('Off');
  await expect(focused).toHaveAttribute('aria-checked', 'true');

  await goTo('#rerollWodBtn');
  await expect(focused).toHaveText('Update');
  await press('Enter');
  await expect(focused).toHaveText('Roll');
  await expect(page.locator('#wodPrescriptionHeader')).toHaveText(/EMOM/);

  await goTo('[data-ask="gear"]');
  const row = page.locator('.wod-row', { has: focused });
  const index = await row.getAttribute('data-wod-row-index');
  const movement = async () => (await readWorkout(page)).movementIds[index];
  const before = await movement();
  await press('Enter');
  await expect(focused).toHaveAttribute('aria-expanded', 'true');
  await goTo('.wod-option');
  await press('Enter');
  await expect.poll(movement).not.toBe(before);
  await goTo('[data-undo-swap]');
  await press('Enter');
  await expect.poll(movement).toBe(before);

  await goTo('#wodStartBtn', 'Shift+Tab');
  await press('Enter');
  await expect(focused).toHaveAccessibleName('Pause');
  await goTo('#wodTimerDesktopCard [data-timer-action="focus"]');
  await press('Enter');
  await expect(page.locator('#timerFocusModal')).toBeVisible();
  await expect(page.locator('#timerFocusModal [data-timer-phase]')).not.toHaveText('Get ready');
  await page.waitForTimeout(1100);
  await goTo('#timerFocusModal [data-timer-action="toggle"]');
  await press('Enter');
  await goTo('#timerFocusModal [data-timer-action="stop"]', 'Shift+Tab');
  await press('Enter');
  await expect(focused).toHaveText('Keep going');
  await goTo('#timerResetConfirmBtn', 'Shift+Tab');
  await press('Enter');
  await expect(page.locator('#timerFocusModal')).toBeHidden();
  await expect(page.locator('#wodTimerSection')).toBeHidden();
  await expect(page.locator('#wodStartBtn')).toBeFocused();
  await expect(page.locator('#wodStartBtn')).toHaveAccessibleName(/^Start timer/);
});

test('a row that opens at the end of the screen comes up above the bottom bar', async ({
  page
}) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await loadCindy(page);
  const question = page.locator('[data-ask-index="1"]').first();
  const bar = await page.locator('#rerollWodBtn').boundingBox();
  // The question is in view just above the bar, but its options would not be.
  await question.evaluate((el, limit) => {
    window.scrollBy({ top: el.getBoundingClientRect().bottom - limit, behavior: 'instant' });
  }, bar.y - 8);
  await question.click();
  const row = page.locator('[data-wod-row-index="1"]');
  await expect(row.locator('[data-scale-item-index]')).toBeVisible();
  await expect
    .poll(async () => {
      const { y, height } = await row.boundingBox();
      return y + height;
    })
    .toBeLessThanOrEqual(bar.y);
});

test("the coach's notes unfold and fold", async ({ page }) => {
  await gotoApp(page);
  const button = page.getByRole('button', { name: "Coach's notes" });
  const text = page.locator('#wodStimulusText');
  await expect(text).toBeHidden();
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(text).toBeVisible();
  await expect(text).toBeInViewport({ ratio: 1 });
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(text).toBeHidden();
});

test('opening and closing a movement leaves the scrolled page where it was', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await gotoApp(page);
  // Clicks retried while the loading placeholder is up would scroll the page.
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 120));
  const positions = () =>
    page.evaluate(() =>
      ['#appHeader', '#wodTitle', '#wodMovementsList'].map((selector) => {
        const { left, top, width } = document.querySelector(selector).getBoundingClientRect();
        return { left, top, width };
      })
    );
  // Hiding the overflow would make the scroll bar vanish while the dialog is open.
  const pageOverflow = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).overflowY);
  const before = await positions();
  expect(await pageOverflow()).toBe('scroll');
  await MODALS.demo.open(page);
  expect(await pageOverflow()).toBe('scroll');
  expect(await positions()).toEqual(before);
  await page.mouse.move(5, 250);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(200);
  expect(await positions()).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  expect(await positions()).toEqual(before);
});

test('movement demo canvas draws a figure', async ({ page }) => {
  await gotoApp(page);
  await MODALS.demo.open(page);
  const canvas = page.locator('#demoModalCanvas');
  await expect(canvas).toBeVisible();
  await expect
    .poll(() =>
      canvas.evaluate((c) => {
        const ctx = c.getContext('2d');
        const { data } = ctx.getImageData(0, 0, c.width, c.height);
        // Count pixels that differ from the first pixel (the background).
        let differing = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (
            Math.abs(data[i] - data[0]) +
              Math.abs(data[i + 1] - data[1]) +
              Math.abs(data[i + 2] - data[2]) +
              Math.abs(data[i + 3] - data[3]) >
            24
          )
            differing++;
        }
        return differing;
      })
    )
    .toBeGreaterThan(200);
});

test('progression graph: Tab reaches a movement node and Enter opens its demo', async ({
  page
}) => {
  await gotoApp(page);
  await MODALS.scale.open(page);
  await expect(page.locator('#graphViewport')).toHaveAttribute('aria-label', /progression graph/i);

  // The node after the last stack pill in tab order is the tree's first movement.
  await page.locator('[data-stack-jump]').last().focus();
  await page.keyboard.press('Tab');
  const node = page.locator('[data-graph-node]:focus');
  await expect(node).toHaveCount(1);
  await expect(node).toHaveAttribute('role', 'button');
  const label = await node.textContent();

  // The focus ring shows for keyboard focus only.
  expect(await node.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');

  await page.keyboard.press('Enter');
  await expect(page.locator('#movementDemoModal')).toBeVisible();
  const title = await page.locator('#demoModalTitle').textContent();
  expect(label).toContain(title.trim());
});

test('progression graph: clicking a node shows no focus ring', async ({ page }) => {
  await gotoApp(page);
  await MODALS.scale.open(page);
  const node = page.locator('[data-graph-node]').first();
  await node.click();
  await expect(page.locator('#movementDemoModal')).toBeVisible();
  expect(await node.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
});

test('share sheet offers the description with its link, and the image; Escape closes it and focus returns', async ({
  page,
  context
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await gotoApp(page);
  await page.locator('#shareWodBtn').focus();
  await page.locator('#shareWodBtn').click();
  const modal = page.locator('#shareModal');
  await expect(modal).toBeVisible();
  for (const id of ['copy-text', 'copy-image', 'save-image']) {
    await expect(modal.locator(`[data-share-action="${id}"]`)).toBeVisible();
  }

  await modal.locator('[data-share-action="copy-text"]').click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/Workout Link: .*[?&]wod=/);

  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page.locator('#shareWodBtn')).toBeFocused();
});

test('the shared image is previewed, and its theme can differ from the app', async ({ page }) => {
  await gotoApp(page);
  const appIsDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
  const before = await appIsDark();
  await MODALS.share.open(page);
  const image = page.locator('#shareModal .share-preview img');
  // Brightness of the image's corner, once it has loaded.
  const corner = () =>
    image.evaluate(async (img) => {
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data[0];
    });
  const theme = (name) => page.locator('#shareModal').getByRole('radio', { name });
  await expect(theme(before ? 'Dark' : 'Light')).toHaveAttribute('aria-checked', 'true');

  await theme('Dark').click();
  await expect.poll(corner).toBe(0x18);
  await theme('Light').click();
  await expect.poll(corner).toBe(0xff);
  expect(await image.evaluate((img) => img.naturalWidth)).toBe(1080);
  expect(await appIsDark()).toBe(before);

  // What is saved is what is shown.
  const shown = await image.getAttribute('src');
  const size = await page.evaluate(async (src) => (await (await fetch(src)).blob()).size, shown);
  const downloading = page.waitForEvent('download');
  await page.locator('[data-share-action="save-image"]').click();
  const saved = await (await downloading).path();
  expect(fs.statSync(saved).size).toBe(size);
});

test('the intensity chart names the movement that is tapped and opens it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoApp(page);
  await openIntensityChart(page);
  const chart = page.locator('#movementIntensityChart');
  const dot = chart.locator('[data-dot="pullups"]');
  await dot.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await dot.boundingBox();
  await page.mouse.click(x + width / 2 + 2, y + height / 2);
  await expect(chart).toContainText(/Pull-Ups\s+Intensity 3, \d+ reps/);

  // The chart fits the dialog, also after the phone is turned.
  const fits = () =>
    page.locator('#advancedModalBody').evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(await fits()).toBe(true);
  await page.setViewportSize({ width: 812, height: 375 });
  await expect
    .poll(() => chart.locator('svg[data-intensity-chart]').evaluate((el) => el.clientWidth))
    .toBeGreaterThan(600);
  expect(await fits()).toBe(true);

  await chart.locator('[data-demo-mov="pullups"]').click();
  await expect(page.locator('#demoModalTitle')).toHaveText('Pull-Ups');
});

test('arrow keys keep the picked dot in view, clear of its name', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoApp(page);
  await openIntensityChart(page);
  const chart = page.locator('[data-intensity-chart]');
  const isUncovered = () =>
    chart.locator('[data-picked]').evaluate((ring) => {
      const { left, top, width, height } = ring.getBoundingClientRect();
      return [top, top + height].every((y) => {
        const hit = document.elementFromPoint(left + width / 2, y);
        return ring.ownerSVGElement.contains(hit);
      });
    });
  const keys = ['ArrowRight', ...Array(5).fill('ArrowDown'), ...Array(5).fill('ArrowUp')];
  for (const key of keys) {
    await chart.press(key);
    expect(await isUncovered(), `after ${key}`).toBe(true);
  }
});

// --- Sheets on a phone, dialogs on a wide screen ---

/** Where the card of the modal `sel` is, once it has stopped moving. */
async function restingBox(page, sel) {
  const card = page.locator(`${sel} > .surface`);
  await atRest(card);
  return card.boundingBox();
}

/** Drag the header of the sheet `sel` down by `distance` px with the mouse. */
async function dragHeader(page, sel, distance) {
  const { x, y } = await page.locator(`${sel} .surface-title`).boundingBox();
  await page.mouse.move(x + 5, y + 5);
  await page.mouse.down();
  await page.mouse.move(x + 5, y + 5 + distance, { steps: 10 });
}

const dragDown = async (page) => {
  await restingBox(page, '#benchmarksModal');
  await dragHeader(page, '#benchmarksModal', 400);
  await page.mouse.up();
};
const tapOutside = (page) => page.mouse.click(195, 10);
const tapClose = (page) => page.locator('#closeBenchmarksModalBtn').click();
const pressEscape = (page) => page.keyboard.press('Escape');

test('a sheet closes by dragging, tapping outside, its button and Escape', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  for (const close of [dragDown, tapOutside, tapClose, pressEscape]) {
    await MODALS.benchmarks.open(page);
    await expect(page.locator('#benchmarksModal')).toBeVisible();
    await close(page);
    await expect(page.locator('#benchmarksModal')).toBeHidden();
    await expect(page.locator('#openBenchmarksModalBtn')).toBeFocused();
  }
});

test('a sheet dragged a little goes back, also when the mouse is let go above it', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await MODALS.share.open(page);
  const rest = await restingBox(page, '#shareModal');
  await dragHeader(page, '#shareModal', 56);
  expect((await page.locator('#shareModalCard').boundingBox()).y).toBeCloseTo(rest.y + 50, 0);
  await page.mouse.move(195, 20); // up over the dimmed page
  await page.mouse.up();
  expect(await restingBox(page, '#shareModal')).toEqual(rest);
  await expect(page.locator('#shareModal')).toBeVisible();
});

for (const size of [PHONE, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`at ${size.width}x${size.height} sheets come out of the edges of the screen and progressions fill it`, async ({
    page
  }) => {
    await page.setViewportSize(size);
    await gotoApp(page);
    for (const name of ['advanced', 'demo', 'benchmarks', 'share']) {
      const { modal, open } = MODALS[name];
      await open(page);
      const box = await restingBox(page, modal);
      const all = await page.locator(modal).boundingBox();
      const width = Math.min(all.width, 640);
      const x = (all.width - width) / 2;
      expect(box.x, name).toBe(x);
      expect(box.width, name).toBe(width);
      expect(box.y + box.height, name).toBe(size.height);
      expect(box.y, name).toBeGreaterThan(16);
      await expect(page.locator(`${modal} > .surface`)).toHaveCSS(
        'border-radius',
        '44px 44px 0px 0px'
      );
      await page.keyboard.press('Escape');
      await expect(page.locator(modal)).toBeHidden();
      if (name === 'advanced') {
        // Setup is still open below it.
        const setup = await restingBox(page, '#setupSheet');
        expect([setup.x, setup.y + setup.height]).toEqual([x, size.height]);
        await page.keyboard.press('Escape');
        await expect(page.locator('#setupSheet')).toBeHidden();
      }
    }
    await MODALS.scale.open(page);
    const card = await restingBox(page, '#scaleModal');
    const { width } = await page.locator('#scaleModal').boundingBox();
    expect(card).toEqual({ x: 0, y: 0, width, height: size.height });
  });
}

// Safari's toolbar fades into the color of the page.
test('on a phone Progressions has the color of the page, and its graph stands out', async ({
  page
}) => {
  const colorOf = (selector) =>
    page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor);
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(PHONE);
    await gotoApp(page);
    await MODALS.scale.open(page);
    await restingBox(page, '#scaleModal');
    const color = await colorOf('#scaleModalCard');
    expect(color, colorScheme).toBe(await colorOf('body'));
    expect(await colorOf('#graphViewport'), colorScheme).toBe(
      colorScheme === 'dark' ? 'rgb(28, 28, 30)' : 'rgb(255, 255, 255)'
    );
    // On a wide screen it is a dialog, as before.
    await page.setViewportSize(WIDE);
    expect(await colorOf('#scaleModalCard'), colorScheme).toBe(
      colorScheme === 'dark' ? 'rgb(28, 28, 30)' : 'rgb(255, 255, 255)'
    );
  }
});

test('on a wide screen they are centered and cannot be dragged', async ({ page }) => {
  await gotoApp(page);
  // Movements is a panel beside Setup there, see layout.spec.js.
  for (const name of ['demo', 'benchmarks', 'share', 'scale']) {
    const { modal, open } = MODALS[name];
    await open(page);
    const box = await restingBox(page, modal);
    const all = await page.locator(modal).boundingBox();
    expect(Math.abs(box.x * 2 + box.width - all.width), name).toBeLessThanOrEqual(1);
    expect(Math.abs(box.y * 2 + box.height - all.height), name).toBeLessThanOrEqual(1);
    await dragHeader(page, modal, 300);
    expect(await page.locator(`${modal} > .surface`).boundingBox(), name).toEqual(box);
    await page.mouse.up();
    await page.keyboard.press('Escape');
    await expect(page.locator(modal)).toBeHidden();
  }
});

test('a closing sheet does not block the next tap, and can be opened again', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  const modal = page.locator('#benchmarksModal');
  await MODALS.benchmarks.open(page);
  const rest = await restingBox(page, '#benchmarksModal');
  // Escape and the tap on the button behind it, long before the sheet is out.
  const point = await page.locator('#openBenchmarksModalBtn').evaluate((button) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    const { left, top, width, height } = button.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    // Read before the click, which draws the icons anew.
    const seen = {
      reachesButton: button.contains(hit),
      stillOnScreen: getComputedStyle(document.getElementById('benchmarksModal')).display
    };
    button.click();
    return seen;
  });
  expect(point).toEqual({ reachesButton: true, stillOnScreen: 'flex' });
  expect(await restingBox(page, '#benchmarksModal')).toEqual(rest);
  await page.waitForTimeout(500);
  await expect(modal).toBeVisible();
  expect(await modal.evaluate((el) => el.matches(':modal') && !el.inert)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  expect(await page.evaluate(() => document.body.style.position)).toBe('');
});

test('a sheet closing over another dialog stays on top of it, and the dialog reacts at once', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await MODALS.scale.open(page);
  await page.locator('[data-graph-node]').first().click();
  await restingBox(page, '#movementDemoModal');
  const closing = await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    const demo = document.getElementById('movementDemoModal');
    return {
      inTopLayer: demo.matches(':popover-open'),
      hit: document.getElementById('scaleModal').contains(document.elementFromPoint(195, 500))
    };
  });
  expect(closing).toEqual({ inTopLayer: true, hit: true });
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  await expect(page.locator('#scaleModal')).toBeVisible();
});

test('messages are centered above the bottom bar', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await showToast(page, 'Saved.');
  const toast = page.locator('#wodRollToast');
  await expect(toast).toHaveCSS('opacity', '1');
  const barTop = (await page.locator('#openSetupBtn').boundingBox()).y;
  await expect
    .poll(async () => {
      const { y, height } = await toast.boundingBox();
      return Math.round(y + height);
    })
    .toBe(barTop - 12);
  const { x, width } = await toast.boundingBox();
  expect(Math.abs(x * 2 + width - PHONE.width)).toBeLessThanOrEqual(1);
  // What it lies over takes the tap all the same.
  const isInTheWay = await toast.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
  expect(isInTheWay).toBe(false);
});

/** Nothing is open, on its way out, out of place or holding the page. */
async function expectAllClosed(page) {
  await expect
    .poll(() =>
      page.evaluate(() => ({
        left: [...document.querySelectorAll('.app-modal')]
          .filter(
            (el) =>
              el.open ||
              el.inert ||
              el.hasAttribute('popover') ||
              !el.classList.contains('hidden') ||
              [...el.children].some((child) => child.style.transform)
          )
          .map((el) => el.id),
        body: document.body.style.position
      }))
    )
    .toEqual({ left: [], body: '' });
}

test('a sheet reopened in the middle of its close over another dialog is modal again', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await MODALS.scale.open(page);
  await restingBox(page, '#scaleModal');
  const node = await page.locator('[data-graph-node]').first().boundingBox();
  const tapNode = () => page.mouse.click(node.x + node.width / 2, node.y + node.height / 2);
  await tapNode();
  const rest = await restingBox(page, '#movementDemoModal');
  const demo = page.locator('#movementDemoModal');

  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);
  expect(await demo.evaluate((el) => el.matches(':popover-open') && el.inert)).toBe(true);
  await tapNode();
  expect(await restingBox(page, '#movementDemoModal')).toEqual(rest);
  await page.waitForTimeout(500); // past the end of the first close
  expect(
    await demo.evaluate((el) => ({
      modal: el.matches(':modal'),
      inert: el.inert,
      popover: el.hasAttribute('popover'),
      onTop: el.contains(document.elementFromPoint(195, 500))
    }))
  ).toEqual({ modal: true, inert: false, popover: false, onTop: true });

  await page.keyboard.press('Escape');
  await expect(demo).toBeHidden();
  await expect(page.locator('#scaleModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expectAllClosed(page);
});

test('a sheet follows the window across 1024px while open, dragged or closing', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  const expectCentered = async () => {
    const box = await restingBox(page, '#benchmarksModal');
    const all = await page.locator('#benchmarksModal').boundingBox();
    expect(Math.abs(box.x * 2 + box.width - all.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.y * 2 + box.height - all.height)).toBeLessThanOrEqual(1);
  };

  await MODALS.benchmarks.open(page);
  const rest = await restingBox(page, '#benchmarksModal');
  await page.setViewportSize(WIDE);
  await expectCentered();
  await page.setViewportSize(PHONE);
  expect(await restingBox(page, '#benchmarksModal')).toEqual(rest);

  await dragHeader(page, '#benchmarksModal', 60);
  await page.setViewportSize(WIDE);
  await page.mouse.up();
  await expectCentered();
  await page.keyboard.press('Escape');
  await expectAllClosed(page);

  await page.setViewportSize(PHONE);
  await MODALS.benchmarks.open(page);
  await restingBox(page, '#benchmarksModal');
  await page.keyboard.press('Escape');
  await page.setViewportSize(WIDE);
  await expectAllClosed(page);
});

// Safari colors the strips behind its status bar and toolbar like what is at the edge.
/** The colors of the strips in the middle of the top and bottom edge, null where there is none. */
const edges = (page) =>
  page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    return [1, window.innerHeight - 1].map((y) => {
      const el = document.elementFromPoint(window.innerWidth / 2, y);
      canvas.fillStyle = getComputedStyle(el).backgroundColor;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
      return el.matches('.page-edge') ? [r, g, b] : null;
    });
  });
const LIGHT = [242, 242, 247]; // #f2f2f7
const LIGHT_DIMMED = [174, 174, 178]; // #f2f2f7 and 28% black

test('behind a sheet the top edge has the color of the dimmed page, and the bottom is the sheet', async ({
  page
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  await expect(page.locator('.page-edge:visible')).toHaveCount(0);

  await MODALS.share.open(page);
  await restingBox(page, '#shareModal');
  await expect.poll(() => edges(page)).toEqual([LIGHT_DIMMED, null]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => edges(page)).toEqual([[0, 0, 0], null]);
  await page.mouse.click(PHONE.width / 2, PHONE.height - 2);
  expect(await page.locator('#shareModal').evaluate((el) => el.open)).toBe(true);
  await page.mouse.click(PHONE.width / 2, 2);
  await expect(page.locator('#shareModal')).toBeHidden();
  await expect(page.locator('.page-edge:visible')).toHaveCount(0);
});

test('over another sheet, in a dialog and in one that fills the screen, the edges match as well', async ({
  page
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await MODALS.scale.open(page);
  await restingBox(page, '#scaleModal');
  expect(await edges(page)).toEqual([LIGHT, null]);
  // A tap at the edge of the full screen is not one on the page behind it.
  await page.mouse.click(PHONE.width / 2, 2);
  await expect(page.locator('#scaleModal')).toBeVisible();

  await page.locator('[data-graph-node]').first().click();
  await restingBox(page, '#movementDemoModal');
  await expect.poll(() => edges(page)).toEqual([LIGHT_DIMMED, null]);
  await page.mouse.click(PHONE.width / 2, 2);
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  expect(await edges(page)).toEqual([LIGHT, null]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#scaleModal')).toBeHidden();

  await askStop(page);
  await restingBox(page, '#timerResetDialog');
  await expect.poll(() => edges(page)).toEqual([LIGHT_DIMMED, null]);
});

// Safari takes the color once, as soon as the strip is there.
test('the strips have their final color from the first frame on', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  for (const [button, selector] of [
    ['#shareWodBtn', '#shareModal'],
    ['#openScaleModalBtn', '#scaleModal']
  ]) {
    const first = await page.evaluate(
      ([opener, id]) =>
        new Promise((resolve) => {
          document.querySelector(opener).click();
          requestAnimationFrame(() =>
            resolve(
              [...document.querySelectorAll(`${id} .page-edge`)].map(
                (el) => getComputedStyle(el).backgroundColor
              )
            )
          );
        }),
      [button, selector]
    );
    await restingBox(page, selector);
    const last = await page
      .locator(`${selector} .page-edge`)
      .evaluateAll((all) => all.map((el) => getComputedStyle(el).backgroundColor));
    expect(first.length, selector).toBeGreaterThan(0);
    expect(first, selector).toEqual(last);
    await page.keyboard.press('Escape');
    await expect(page.locator(selector)).toBeHidden();
  }
});

// Safari then fades the area behind its status bar together with the page.
test('the strips leave as soon as the closing starts, and are back when it is opened again', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  /** How many strips of `id` have a box, one frame after `action` in the page. */
  const stripsAfter = (id, action) =>
    page.evaluate(
      ([selector, name]) =>
        new Promise((resolve) => {
          const act = {
            escape: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
            openShare: () => document.getElementById('shareWodBtn').click(),
            nothing: () => {}
          };
          act[name]();
          requestAnimationFrame(() => {
            const modal = document.querySelector(selector);
            const strips = [...modal.querySelectorAll('.page-edge')];
            resolve({
              isShown: modal.offsetHeight > 0,
              strips: strips.filter((el) => el.offsetHeight > 0).length
            });
          });
        }),
      [id, action]
    );

  await MODALS.share.open(page);
  await restingBox(page, '#shareModal');
  expect(await stripsAfter('#shareModal', 'nothing')).toEqual({ isShown: true, strips: 1 });
  expect(await stripsAfter('#shareModal', 'escape')).toEqual({ isShown: true, strips: 0 });
  expect(await stripsAfter('#shareModal', 'openShare')).toEqual({ isShown: true, strips: 1 });
  await restingBox(page, '#shareModal');
  await dragHeader(page, '#shareModal', 250);
  await page.evaluate(() => {
    document.addEventListener('pointerup', () =>
      requestAnimationFrame(() => {
        const strip = document.querySelector('#shareModal > .page-edge');
        window.afterDrag = [strip.parentElement.offsetHeight > 0, strip.offsetHeight];
      })
    );
  });
  await page.mouse.up();
  await expect(page.locator('#shareModal')).toBeHidden();
  expect(await page.evaluate(() => window.afterDrag)).toEqual([true, 0]);

  // Over Progressions, whose own strip stays.
  await MODALS.scale.open(page);
  await restingBox(page, '#scaleModal');
  await page.locator('[data-graph-node]').first().click();
  await restingBox(page, '#movementDemoModal');
  expect(await stripsAfter('#movementDemoModal', 'escape')).toEqual({ isShown: true, strips: 0 });
  expect(await stripsAfter('#scaleModal', 'nothing')).toEqual({ isShown: true, strips: 1 });
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  expect(await stripsAfter('#scaleModal', 'escape')).toEqual({ isShown: true, strips: 0 });
  await expect(page.locator('#scaleModal')).toBeHidden();

  await askStop(page);
  await restingBox(page, '#timerResetDialog');
  expect(await stripsAfter('#timerResetDialog', 'nothing')).toEqual({ isShown: true, strips: 1 });
  expect(await stripsAfter('#timerResetDialog', 'escape')).toEqual({ isShown: true, strips: 0 });
});

test('the strips leave for a moment when the appearance changes, for Safari to see the new color', async ({
  page
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await MODALS.share.open(page);
  await restingBox(page, '#shareModal');
  await page.evaluate(() => {
    const strip = document.querySelector('#shareModal > .page-edge');
    window.stripWas = [];
    const look = () => {
      const { display } = getComputedStyle(strip);
      if (window.stripWas.at(-1)?.display !== display) {
        window.stripWas.push({ display, at: performance.now() });
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => page.evaluate(() => window.stripWas.length)).toBe(3);
  const [, gone, back] = await page.evaluate(() => window.stripWas);
  expect([gone.display, back.display]).toEqual(['none', 'block']);
  expect(back.at - gone.at).toBeGreaterThan(300);
});

test('a sheet that moves never leaves a gap below it', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await page.evaluate(() => {
    const card = document.getElementById('benchmarksModalCard');
    window.seenFrames = [];
    const look = () => {
      if (card.offsetHeight > 0) {
        const { left, right, top, bottom } = card.getBoundingClientRect();
        window.seenFrames.push({
          covers: left === 0 && right === window.innerWidth && bottom >= window.innerHeight - 0.01,
          isMoving: top > 60
        });
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await MODALS.benchmarks.open(page);
  await restingBox(page, '#benchmarksModal');
  await dragHeader(page, '#benchmarksModal', 100);
  await page.mouse.move(100, 5, { steps: 5 }); // above its place
  await page.mouse.up();
  await restingBox(page, '#benchmarksModal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#benchmarksModal')).toBeHidden();
  const seen = await page.evaluate(() => window.seenFrames);
  expect(seen.filter(({ isMoving }) => isMoving).length).toBeGreaterThan(3);
  expect(seen.filter(({ covers }) => !covers)).toEqual([]);
});

for (const reducedMotion of ['reduce', 'no-preference']) {
  test(`Back from the graph scrolls the details, reduced motion: ${reducedMotion}`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize(PHONE);
    await gotoApp(page);
    await MODALS.demo.open(page);
    await page.locator('#demoToAllProgressionsBtn').click();
    await expect(page.locator('#scaleModal')).toBeVisible();
    const body = page.locator('#movementDemoBody');
    await body.evaluate((el) => {
      window.scrollSteps = [];
      el.addEventListener('scroll', () => {
        if (el.scrollTop > 0) window.scrollSteps.push(el.scrollTop);
      });
    });
    await page.locator('#scaleModalBackBtn').click();
    await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
    await page.waitForTimeout(700);
    const steps = await page.evaluate(() => new Set(window.scrollSteps).size);
    if (reducedMotion === 'reduce') expect(steps).toBe(1);
    else expect(steps).toBeGreaterThan(1);
  });
}

test('each swapped row has its own Undo, and the focus stays on that row', async ({ page }) => {
  await loadCindy(page);
  const before = await readWorkout(page);
  const row = (idx) => page.locator(`[data-wod-row-index="${idx}"]`);
  const undo = page.getByRole('button', { name: 'Undo swap' });
  const swap = async (idx) => {
    await row(idx).getByRole('button', { name: 'Too hard?' }).click();
    await row(idx).getByRole('group').getByRole('button').click();
  };
  await expect(undo).toHaveCount(0);
  await swap(1);
  const onlySecond = await readWorkout(page);
  await swap(0);
  await expect(undo).toHaveCount(2);
  expect((await undo.first().boundingBox()).height).toBeGreaterThanOrEqual(44);
  await row(1).getByRole('button', { name: 'Undo swap' }).click();
  await expect(undo).toHaveCount(1);
  await swap(1);

  await row(0).getByRole('button', { name: 'Undo swap' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => readWorkout(page)).toEqual(onlySecond);
  await expect(row(0).getByRole('button', { name: 'Too hard?' })).toBeFocused();
  await row(1).getByRole('button', { name: 'Undo swap' }).click();
  await expect.poll(() => readWorkout(page)).toEqual(before);
  await expect(undo).toHaveCount(0);

  await swap(0);
  await rollBtn(page).click();
  await expect(undo).toHaveCount(0);
});

test('a swap made in the movement details can be undone', async ({ page }) => {
  await loadCindy(page);
  const before = await readWorkout(page);
  await page.locator('[data-wod-row-index="0"] [data-demo-mov]').click();
  await page.locator('#movementDemoModal [data-apply-ladder-mov]').first().click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo swap' }).click();
  await expect.poll(() => readWorkout(page)).toEqual(before);
});

// Safari doesn't give the focus to a button that is tapped, so the sheet has nothing to give
// it back to. A click by script does the same here.
test('after a tap on Use in the details the focus is on the swapped row, with no ring', async ({
  page
}) => {
  await loadCindy(page);
  const top = page.locator('[data-wod-row-index="0"] [data-demo-mov]');
  await page.evaluate(() => document.activeElement.blur());
  await top.evaluate((button) => button.click());
  await page.locator('#movementDemoModal [data-apply-ladder-mov]').first().click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(top).toBeFocused();
  expect(await top.evaluate((button) => button.matches(':focus-visible'))).toBe(false);
});
