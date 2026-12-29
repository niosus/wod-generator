// A started workout timer must not be thrown away by a settings change or a
// new roll without asking first (see _guardTimerFromSettingsChange in ui.js).
import {
  test,
  expect,
  gotoApp,
  pickFromMenu,
  readWorkout,
  setupChoice,
  showWorkout,
  rollBtn,
  startBtn,
  openSetup,
  startTimer,
  endTimer,
  PHONE,
  WIDE
} from './fixtures/test.js';

const PREFS_KEY = 'wodroll_local_prefs_v3';

test.use({ viewport: WIDE });

const dialog = (page) => page.locator('#timerResetDialog');
const timerSection = (page) => page.locator('#wodTimerSection');
const toggle = (page) => page.locator('[data-timer-action="toggle"]:visible').first();
const clock = (page) => page.locator('[data-timer-clock]:visible').first();
const phase = (page) => page.locator('[data-timer-phase]:visible').first();
const duration = (page, d) => setupChoice(page, 'duration', d);

const savedDuration = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').duration, PREFS_KEY);

// The active length is the checked one in Setup.
async function expectActiveDuration(page, d) {
  await expect(duration(page, d)).toHaveAttribute('aria-checked', 'true');
  expect(await savedDuration(page)).toBe(d);
}

// Starts the timer and waits until the workout clock (not the "get ready"
// countdown) is running.
async function runTimer(page) {
  await startTimer(page);
  await expect(phase(page)).not.toHaveText(/get ready/i, { timeout: 10_000 });
}

async function expectClockRunning(page) {
  const now = await clock(page).textContent();
  await expect(clock(page)).not.toHaveText(now, { timeout: 5_000 });
}

test.beforeEach(async ({ page }) => {
  await gotoApp(page);
  // Count prompts so a burst of changes can be checked to ask only once.
  await page.evaluate(() => {
    window.__timerPrompts = 0;
    const show = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function showModal() {
      if (this.id === 'timerResetDialog') window.__timerPrompts++;
      return show.call(this);
    };
  });
  await expectActiveDuration(page, 'medium');
  await openSetup(page);
});

test('no prompt when the timer has not started', async ({ page }) => {
  await duration(page, 'short').click();
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(1);
  await expectActiveDuration(page, 'short');

  // Nor for one that was reset. It closes.
  await rollBtn(page).click();
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(0);
  await startTimer(page);
  await page.locator('[data-timer-action="focus"]:visible').click();
  await page.locator('[data-timer-action="reset"]:visible').click();
  await page.locator('#closeTimerFocusBtn').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await duration(page, 'long').click();
  await expectActiveDuration(page, 'long');
  await expect(timerSection(page)).toBeHidden();
  expect(await page.evaluate(() => window.__timerPrompts)).toBe(0);
  await expect(dialog(page)).toBeHidden();
});

test('changing a setting with a running timer asks; Keep reverts it and leaves the timer running', async ({
  page
}) => {
  test.setTimeout(45_000);
  const workout = await readWorkout(page);
  await runTimer(page);

  await duration(page, 'short').click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toHaveAccessibleName('Reset timer?');
  await expect(dialog(page)).toHaveAccessibleDescription(
    'Changing this will reset your running timer.'
  );
  await expect(page.locator('#timerResetKeepBtn')).toBeFocused();
  // The timer keeps going while the question is open.
  await expectClockRunning(page);

  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
  await expect(dialog(page)).toBeHidden();
  await expectActiveDuration(page, 'medium');
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(0);
  await expect(timerSection(page)).toBeVisible();
  await expect(toggle(page)).toHaveText(/pause/i);
  await expectClockRunning(page);
  expect(await readWorkout(page)).toEqual(workout);
});

test('Keep takes the thumb back to the old choice, also after a drag', async ({ page }) => {
  await startTimer(page);
  const control = page.locator('#setupPanel [data-segmented="duration"]');
  const thumb = control.locator('.segmented-thumb');
  const distance = async (value) => {
    const [a, b] = [await thumb.boundingBox(), await duration(page, value).boundingBox()];
    return Math.abs(a.x - b.x);
  };
  const center = async (value) => {
    const box = await duration(page, value).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  for (const pick of [
    () => duration(page, 'short').click(),
    async () => {
      await page.mouse.move(...(await center('medium')));
      await page.mouse.down();
      await page.mouse.move(...(await center('long')), { steps: 5 });
      await page.mouse.up();
    }
  ]) {
    await pick();
    await expect(dialog(page)).toBeVisible();
    await expect.poll(() => distance('medium')).toBeGreaterThan(20);
    await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
    await expect.poll(() => distance('medium')).toBeLessThanOrEqual(1);
    await expect(control).not.toHaveAttribute('data-dragging');
  }
});

test('after Keep the focus is on the choice that stays, not on the one tried', async ({ page }) => {
  await startTimer(page);
  const control = page.locator('#setupPanel [data-segmented="duration"]');
  const keep = dialog(page).getByRole('button', { name: 'Keep timer', exact: true });
  for (const pick of [
    async () => {
      await duration(page, 'medium').focus();
      await page.keyboard.press('ArrowRight');
      await expect(keep).toBeFocused();
      await page.keyboard.press('Enter');
    },
    async () => {
      await duration(page, 'short').click();
      await keep.click();
    }
  ]) {
    await pick();
    await expect(dialog(page)).toBeHidden();
    await expect(duration(page, 'medium')).toBeFocused();
    // One Tab stop: the next key leaves the control.
    await page.keyboard.press('Tab');
    await expect(control.locator(':focus')).toHaveCount(0);
  }
});

test('Reset applies the setting and closes the timer', async ({ page }) => {
  test.setTimeout(45_000);
  await runTimer(page);

  await duration(page, 'short').click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Reset timer', exact: true }).click();

  await expect(dialog(page)).toBeHidden();
  await expectActiveDuration(page, 'short');
  await expect(page.locator('#wodCardContainer.wod-outdated')).toHaveCount(1);
  await expect(timerSection(page)).toBeHidden();
});

test('a paused timer is protected too', async ({ page }) => {
  test.setTimeout(45_000);
  await runTimer(page);
  await toggle(page).click();
  await expect(toggle(page)).toHaveText(/resume/i);
  const paused = await clock(page).textContent();

  await duration(page, 'long').click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();

  await expectActiveDuration(page, 'medium');
  await expect(toggle(page)).toHaveText(/resume/i);
  await expect(clock(page)).toHaveText(paused);
});

const savedPrefs = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)), PREFS_KEY);

test('Keep puts the old values back in Setup and leaves its page open', async ({ page }) => {
  test.setTimeout(45_000);
  await runTimer(page);
  const before = await savedPrefs(page);
  const panel = page.locator('#setupPanel');
  const keep = () => dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();

  for (const change of [
    () => pickFromMenu(page, 'format', 'EMOM'),
    () => pickFromMenu(page, 'mode', 'benchmark'),
    () => page.locator('#toggleHardSwitch').click(),
    () => setupChoice(page, 'gear', 'full').click()
  ]) {
    const shown = await panel.innerText();
    await change();
    await keep();
    await expect.poll(() => panel.innerText()).toBe(shown);
    await expect(page.locator('#toggleHardSwitch')).toHaveAttribute('aria-checked', 'false');
    await expect(setupChoice(page, 'gear', 'minimal')).toHaveAttribute('aria-checked', 'true');
    expect(await savedPrefs(page)).toEqual(before);
  }

  await page.locator('[data-setup-row="equipment"]').click();
  await setupChoice(page, 'equipment-kettlebell', 'off').click();
  await expect(dialog(page)).toBeVisible();
  // Escape is Keep, and closes nothing else.
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(setupChoice(page, 'equipment-kettlebell', 'optional')).toHaveAttribute(
    'aria-checked',
    'true'
  );
  await expect(page.locator('[data-setup-page="equipment"]')).toBeInViewport();
  expect(await savedPrefs(page)).toEqual(before);
  await expect(toggle(page)).toHaveText(/pause/i);
  await expectClockRunning(page);
});

test('a burst of changes asks once and Keep reverts all of them', async ({ page }) => {
  test.setTimeout(45_000);
  await runTimer(page);

  // Several changes in one go (like a drag across controls).
  await page.evaluate(() => {
    const panel = document.getElementById('setupPanel');
    panel.querySelector('[data-segmented="duration"] [data-value="short"]').click();
    panel.querySelector('[data-segmented="duration"] [data-value="long"]').click();
    panel.querySelector('[data-segmented="gear"] [data-value="full"]').click();
  });
  await expect(dialog(page)).toBeVisible();
  expect(await page.evaluate(() => window.__timerPrompts)).toBe(1);

  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
  await expectActiveDuration(page, 'medium');
  await expect(setupChoice(page, 'gear', 'minimal')).toHaveAttribute('aria-checked', 'true');
  await expect(toggle(page)).toHaveText(/pause/i);
});

test('rolling a new workout while the timer has time left asks first', async ({ page }) => {
  test.setTimeout(45_000);
  const workout = await readWorkout(page);
  await runTimer(page);
  await expect(rollBtn(page)).toBeHidden(); // it is in the way during a workout
  await endTimer(page);

  await rollBtn(page).click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toHaveAccessibleDescription(
    'Rolling a new workout will reset your running timer.'
  );
  await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
  expect(await readWorkout(page)).toEqual(workout);
  await expect(startBtn(page)).toHaveAccessibleName(/^Continue timer/);

  await rollBtn(page).click();
  await dialog(page).getByRole('button', { name: 'Reset timer', exact: true }).click();
  await expect.poll(async () => (await readWorkout(page)).title).not.toBe(workout.title);
  await expect(timerSection(page)).toBeHidden();
  await expect(startBtn(page)).toHaveAccessibleName(/^Start timer/);
  expect(await page.evaluate(() => window.__timerPrompts)).toBe(2);
});

test('a hidden timer asks once: Reset clears it for good', async ({ page }) => {
  await startTimer(page);
  await expect(phase(page)).not.toHaveText(/get ready/i, { timeout: 10_000 });
  await page.locator('[data-timer-action="close"]:visible').click();
  await expect(startBtn(page)).toHaveAccessibleName(/Continue timer/);
  await duration(page, 'long').click();
  await page.locator('#timerResetConfirmBtn').click();
  await rollBtn(page).click();
  await expect(page.locator('#timerResetDialog')).toBeHidden();
  await expect(startBtn(page)).toHaveAccessibleName(/^Start timer/);
  expect(await page.evaluate(() => window.__timerPrompts)).toBe(1);
});

test('turning the phone keeps the clock running', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await startTimer(page);
  for (const [size, shown, hidden] of [
    [WIDE, '#wodTimerDesktopCard', '#wodTimerCompactCard'],
    [PHONE, '#wodTimerCompactCard', '#wodTimerDesktopCard']
  ]) {
    await page.setViewportSize(size);
    await expect(page.locator(shown)).toBeVisible();
    await expect(page.locator(hidden)).toBeHidden();
    await expect(toggle(page)).toHaveAccessibleName('Pause');
    await expectClockRunning(page);
  }
});

test.describe('scrolled down', () => {
  test.use({ seed: 10 }); // a workout of five movements, long enough to scroll

  for (const [place, viewport, button] of [
    ['beside Setup', { ...WIDE, height: 500 }, '#rerollWodBtn'],
    ['in the sheet', PHONE, '#generateWodBtn']
  ]) {
    test(`Roll ${place} asks first, and Keep leaves you where you were`, async ({ page }) => {
      test.setTimeout(45_000);
      const workout = await readWorkout(page);
      await runTimer(page);
      await endTimer(page); // Roll is away while it is open
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.scrollTo(0, 100));
      await openSetup(page);
      const equipment = page.locator('[data-setup-page="equipment"]');
      await page.locator('[data-setup-row="equipment"]').click();

      await page.locator(button).click();
      await expect(dialog(page)).toBeVisible();
      await dialog(page).getByRole('button', { name: 'Keep timer', exact: true }).click();
      await expect(dialog(page)).toBeHidden();
      await expect(equipment).toBeInViewport();
      expect(await page.evaluate(() => window.scrollY)).toBe(100);
      await expect(page.locator(button)).toBeFocused();
      expect(await readWorkout(page)).toEqual(workout);

      await page.locator(button).click();
      await dialog(page).getByRole('button', { name: 'Reset timer', exact: true }).click();
      await expect.poll(async () => (await readWorkout(page)).title).not.toBe(workout.title);
      if (viewport === PHONE) await expect(page.locator('#setupSheet')).toBeHidden();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect(await page.evaluate(() => window.__timerPrompts)).toBe(2);
    });
  }
});

test.describe('intensity', () => {
  const tier = (page, value) => page.locator(`[data-wod-intensity="${value}"]`);
  const keep = (page) => dialog(page).getByRole('button', { name: 'Keep timer', exact: true });

  test('that changes the intervals of a running Tabata asks first', async ({ page }) => {
    await showWorkout(page, 'INTERVALS');
    const workout = await readWorkout(page);
    await startTimer(page);
    const thumb = page.locator('#wodIntensityChoiceGrid .segmented-thumb');
    const before = await thumb.boundingBox();

    // By a tap, then by the arrow keys.
    for (const pick of [
      async () => {
        await tier(page, 'high').click();
        await keep(page).click();
      },
      async () => {
        await tier(page, 'standard').focus();
        await page.keyboard.press('ArrowRight');
        await expect(keep(page)).toBeFocused();
        await page.keyboard.press('Enter');
      }
    ]) {
      await pick();
      await expect(dialog(page)).toBeHidden();
      await expect(tier(page, 'standard')).toHaveAttribute('aria-checked', 'true');
      await expect(tier(page, 'standard')).toBeFocused();
      await expect.poll(async () => (await thumb.boundingBox()).x).toBeCloseTo(before.x, 0);
      await expect(toggle(page)).toHaveAccessibleName('Pause');
      expect(await readWorkout(page)).toEqual(workout);
    }

    await tier(page, 'high').click();
    await expect(dialog(page)).toHaveAccessibleDescription(
      'Changing this will reset your running timer.'
    );
    await dialog(page).getByRole('button', { name: 'Reset timer', exact: true }).click();
    await expect(tier(page, 'high')).toHaveAttribute('aria-checked', 'true');
    await expect(timerSection(page).locator('[data-timer-action="toggle"]:visible')).not.toHaveText(
      /pause/i
    );
  });

  test('that leaves the clock as it is asks nothing', async ({ page }) => {
    await showWorkout(page, 'AMRAP');
    await startTimer(page);
    await tier(page, 'high').click();
    await expect(tier(page, 'high')).toHaveAttribute('aria-checked', 'true');
    await expect(toggle(page)).toHaveAccessibleName('Pause');
    expect(await page.evaluate(() => window.__timerPrompts)).toBe(0);
  });
});
