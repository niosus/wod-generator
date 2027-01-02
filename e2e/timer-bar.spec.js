// The timer's bar on a phone and its card on a wide screen: where they are, what they
// cover, and that they fit.
import {
  test,
  expect,
  answerStop,
  endTimer,
  gotoApp,
  MODALS,
  openSetup,
  PHONE,
  runningTimer,
  showWorkout,
  showToast,
  startBtn,
  startTimer,
  WIDE
} from './fixtures/test.js';

const BAR = '#wodTimerCompactCard';
const CARD = '#wodTimerDesktopCard';
const toggle = (page) => page.locator('[data-timer-action="toggle"]:visible');
const box = (page, selector) => page.locator(selector).boundingBox();
/** Nothing slides or grows any more. */
const settled = (page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => !(a instanceof CSSTransition))
        .map((a) => a.finished.catch(() => {}))
    )
  );
/** Draw the timer of `runningTimer` as paused. */
const drawPaused = (page) =>
  page.evaluate(async () => {
    const { UI, WorkoutTimer } = await new Promise((onInit) => {
      globalThis.WodrollExtensions.register({ id: 'pause-test', onInit });
    });
    UI.renderTimerSnapshot({ ...WorkoutTimer.getSnapshot(), status: 'paused' });
  });
const setTextSize = (page, size) =>
  page.evaluate((s) => {
    document.documentElement.style.fontSize = s;
  }, size);

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('the bar takes the place of the bottom bar, and gives it back', async ({ page }) => {
    await gotoApp(page);
    const before = await box(page, '#bottomBar');
    await startTimer(page);
    await settled(page);
    await expect(page.locator('#bottomBar')).toBeHidden();
    const bar = await box(page, BAR);
    expect([bar.x, bar.width]).toEqual([before.x, before.width]);
    expect(bar.y + bar.height).toBeCloseTo(before.y + before.height, 0);

    await endTimer(page);
    await expect(page.locator(BAR)).toBeHidden();
    await expect(page.locator('#rerollWodBtn')).toBeVisible();
    await expect(startBtn(page)).toBeFocused();
  });

  test('closing during the way in works, and Start during the way out', async ({ page }) => {
    await gotoApp(page);
    const states = await page.evaluate(async () => {
      const { UI, WorkoutTimer } = await new Promise((onInit) => {
        globalThis.WodrollExtensions.register({ id: 'timer-test', onInit });
      });
      const state = () => [
        WorkoutTimer.getStatus(),
        getComputedStyle(document.getElementById('wodTimerCompactCard')).pointerEvents
      ];
      const seen = [];
      for (const act of ['startWorkoutTimer', 'closeWorkoutTimer', 'startWorkoutTimer']) {
        UI[act]();
        seen.push(state());
        await new Promise(requestAnimationFrame);
      }
      return seen;
    });
    expect(states).toEqual([
      ['countdown', 'auto'],
      ['idle', 'none'],
      ['countdown', 'auto']
    ]);
    await settled(page);
    await expect(page.locator(BAR)).toBeVisible();
    await expect(page.locator('#bottomBar')).toBeHidden();
  });

  for (const width of [320, 360, 375, 390, 440, 448]) {
    test(`pausing moves nothing else in the bar, and it can be stopped, at ${width}px`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 740 });
      await gotoApp(page);
      const stop = page.locator(`${BAR} [data-timer-action="stop"]`);
      const restart = page.locator(`${BAR} [data-timer-action="restart"]`);
      for (const [format, rounds] of [
        ['AMRAP', 12],
        ['FOR_TIME', 0],
        ['helen', 2],
        ['holleyman', 12],
        ['holleyman', 29],
        ['EMOM', 0]
      ]) {
        await runningTimer(page, format, { rounds });
        await expect(stop).toBeInViewport({ ratio: 1 });
        await expect(restart).toBeHidden();
        const running = await box(page, BAR);
        await drawPaused(page);
        await page.waitForTimeout(400);
        await expect(restart).toBeInViewport({ ratio: 1 });
        const paused = await box(page, BAR);
        expect(paused, format).toEqual(running);
        const buttons = await page.locator(`${BAR} button:visible`).evaluateAll((all) =>
          all.map((el) => {
            const { left, right, top, bottom } = el.getBoundingClientRect();
            return { left, right, top, bottom };
          })
        );
        for (const [i, a] of buttons.entries()) {
          expect(a.left).toBeGreaterThanOrEqual(paused.x);
          expect(a.right).toBeLessThanOrEqual(paused.x + paused.width);
          for (const b of buttons.slice(i + 1)) {
            const isApart =
              a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
            expect(isApart, format).toBe(true);
          }
        }
        await stop.click();
        await answerStop(page);
        await expect(page.locator(BAR)).toBeHidden();
        await expect(startBtn(page)).toBeFocused();
      }
    });
  }

  test('the end of the page and messages stay clear of the bar', async ({ page }) => {
    await gotoApp(page);
    await runningTimer(page, 'EMOM');
    const bar = await box(page, BAR);
    expect(bar.height).toBeGreaterThan(80); // with the current movement
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const end = await box(page, '#appFooterAboutRow');
    expect(end.y + end.height).toBeLessThanOrEqual(bar.y);
    await showToast(page, 'Saved.');
    await expect(page.locator('#wodRollToast')).toHaveCSS('opacity', '1');
    const toast = await box(page, '#wodRollToast');
    expect(toast.y + toast.height).toBeLessThanOrEqual(bar.y);
  });

  test('a tap beside the buttons of a restored bar does nothing', async ({ page }) => {
    await gotoApp(page);
    await runningTimer(page, 'AMRAP', { status: 'paused' }); // opened without Start
    await page.locator(BAR).click({ position: { x: 4, y: 30 } });
    await expect(page.locator('#timerFocusModal')).toBeHidden();
  });

  test('a sheet covers the bar', async ({ page }) => {
    await gotoApp(page);
    await startTimer(page);
    await MODALS.share.open(page);
    await page.waitForTimeout(500);
    const { x, y, width, height } = await box(page, BAR);
    const isCovered = await page.evaluate(
      ([left, top]) => !!document.elementFromPoint(left, top).closest('#shareModal'),
      [x + width / 2, y + height / 2]
    );
    expect(isCovered).toBe(true);
  });
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE });

  /**
   * Tap twice on what `selector` shows, `across` its width. The taps don't wait for the page,
   * so they are `pause` apart however slow it is.
   */
  async function doubleTap(page, selector, pause, across = 0.5) {
    const { x, y, width, height } = await box(page, selector);
    const client = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const tap = () => [
      touch('touchStart', [{ x: x + width * across, y: y + height / 2 }]),
      touch('touchEnd', [])
    ];
    const first = tap();
    await new Promise((resolve) => setTimeout(resolve, pause));
    await Promise.all([...first, ...tap()]);
    await client.detach();
  }

  for (const width of [320, 390]) {
    test(`a double tap on Start leaves the timer running, a later tap takes it back, at ${width}px`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 740 });
      await gotoApp(page);
      await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
      for (const pause of [60, 250]) {
        await showWorkout(page, 'AMRAP'); // Pause is where Start was
        await doubleTap(page, '#wodTimeCapBadge', pause);
        await expect(toggle(page)).toHaveAccessibleName('Pause');
        await page.waitForTimeout(500);
        await expect(toggle(page)).toHaveAccessibleName('Pause');
        await toggle(page).tap();
        await expect(toggle(page)).toHaveAccessibleName('Start');
        await endTimer(page);
      }
    });
  }

  // The left part of the start pill is over the bar's clock, which opens the full-screen timer.
  for (const width of [320, 390]) {
    test(`a double tap on the left of Start stays in the bar, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await gotoApp(page);
      await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
      await showWorkout(page, 'AMRAP');
      await doubleTap(page, '#wodTimeCapBadge', 60, 0.25);
      await expect(toggle(page)).toHaveAccessibleName('Pause');
      await page.waitForTimeout(500);
      await expect(page.locator('#timerFocusModal')).toBeHidden();
      await page.locator(`${BAR} [data-timer-action="focus"]`).tap();
      await expect(page.locator('#timerFocusModal')).toBeVisible();
    });
  }

  test('a double tap on the clock opens the full-screen timer and leaves it open', async ({
    page
  }) => {
    await gotoApp(page);
    await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
    await startTimer(page);
    await doubleTap(page, `${BAR} [data-timer-action="focus"]`, 150);
    await page.waitForTimeout(500);
    await expect(page.locator('#timerFocusModal')).toBeVisible();
    await toggle(page).last().tap(); // Pause, in the countdown
    await expect(page.locator('#timerFocusModal [data-timer-action="toggle"]')).toHaveText(
      /start|pause/i
    );
  });

  test('a double tap on Finish does not open the full-screen timer', async ({ page }) => {
    await gotoApp(page);
    await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
    await runningTimer(page, 'FOR_TIME');
    await doubleTap(page, `${BAR} [data-timer-action="finish"]`, 120);
    await expect(toggle(page)).toHaveAccessibleName('Restart');
    await page.waitForTimeout(500);
    await expect(page.locator('#timerFocusModal')).toBeHidden();
    await page.locator(`${BAR} [data-timer-action="focus"]`).tap();
    await expect(page.locator('#timerFocusModal')).toBeVisible();
  });
});

test('with the keyboard a round is counted, and a workout for time is finished', async ({
  page
}) => {
  await page.setViewportSize(WIDE);
  await gotoApp(page);
  const card = page.locator('#wodTimerDesktopCard');
  const press = async (name) => {
    await expect(page.locator(':focus')).toHaveAccessibleName(name);
    await page.keyboard.press('Enter');
  };

  await runningTimer(page, 'AMRAP', { rounds: 3, isLive: true });
  await card.getByRole('button', { name: 'Remove a round' }).focus();
  await page.keyboard.press('Tab');
  await press('Add a round');
  await expect(card.locator('[data-round-counter]')).toHaveText('4');
  await page.keyboard.press('Shift+Tab');
  await press('Remove a round');
  await expect(card.locator('[data-round-counter]')).toHaveText('3');

  await runningTimer(page, 'FOR_TIME');
  await card.getByRole('button', { name: 'Pause' }).focus();
  await page.keyboard.press('Shift+Tab');
  await press('Finish');
  await expect(card.locator('[data-timer-phase]')).toHaveText('Finished');
});

for (const [name, size, bar] of [
  ['a phone', PHONE, BAR],
  ['a wide screen', WIDE, CARD]
]) {
  test(`three rounds of Helen finish it on ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await gotoApp(page);
    await runningTimer(page, 'helen', { rounds: 0, isLive: true });
    const timer = page.locator(bar);
    const button = timer.locator('[data-timer-action="round-plus"]');
    for (const done of [1, 2]) {
      await button.click();
      await expect(timer.locator('[data-round-counter]')).toHaveText(String(done));
      await expect(timer.locator('[data-timer-round-target]')).toHaveText('of 3');
    }
    await expect(button).toHaveAccessibleName(/^Finish/);
    await button.click(); // too soon after the last one
    await expect(timer.locator('[data-timer-phase]')).toHaveText('For time');
    await page.waitForTimeout(1100);
    await button.click();
    await expect(timer.locator('[data-timer-phase]')).toHaveText('Finished');
    await expect(button).toBeHidden();
  });
}

test('the keyboard can take back Start at once', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await startBtn(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(toggle(page)).toHaveAccessibleName('Start'); // the countdown is taken back
});

test('the focus goes to the timer when what had it is gone', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await gotoApp(page);
  await startTimer(page);
  await expect(toggle(page)).toBeFocused();
  for (const [size, isLate] of [
    [PHONE, false],
    [WIDE, false],
    [PHONE, true],
    [WIDE, true]
  ]) {
    // The browser may take the focus from what is hidden before the app hears of the change.
    if (isLate) await toggle(page).blur();
    await page.setViewportSize(size);
    await expect(toggle(page)).toBeFocused();
  }
  // Movements opened from Setup, whose button the timer's bar takes away on a phone.
  await openSetup(page);
  await page.locator('#openAdvancedModalBtn').click();
  await expect(page.locator('#advancedModal')).toBeVisible();
  await page.setViewportSize(PHONE);
  await page.keyboard.press('Escape');
  await expect(page.locator('#advancedModal')).toBeHidden();
  await expect(toggle(page)).toBeFocused();
});

test('the focus stays away from the timer after a click elsewhere', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await gotoApp(page);
  await startTimer(page);
  await expect(toggle(page)).toBeFocused();
  await page.mouse.click(5, 400); // the empty margin
  await expect(page.locator('body')).toBeFocused();
  // Resolves after the app has heard of the change: its listener is older.
  await page.evaluate(() => {
    globalThis.turned = new Promise((resolve) =>
      matchMedia('(min-width: 1024px)').addEventListener('change', resolve, { once: true })
    );
  });
  await page.setViewportSize(PHONE);
  await page.evaluate(() => globalThis.turned);
  await expect(page.locator('body')).toBeFocused();
});

test('on a wide screen the card is below the title, and stays in view', async ({ page }) => {
  await page.setViewportSize({ ...WIDE, height: 520 });
  await gotoApp(page);
  await runningTimer(page, 'EMOM');
  const title = await box(page, '#wodTitle');
  const [head, card, body] = [
    await box(page, '.wod-head'),
    await box(page, CARD),
    await box(page, '#wodCardBody')
  ];
  expect(card.y).toBeGreaterThanOrEqual(head.y + head.height);
  expect(body.y).toBeGreaterThanOrEqual(card.y + card.height);
  expect([card.x, card.width]).toEqual([body.x, body.width]);

  await page.evaluate(() => window.scrollTo(0, 240));
  const header = await box(page, '#appHeader nav');
  const stuck = await box(page, CARD);
  expect(stuck.y).toBeGreaterThanOrEqual(header.y + header.height);
  expect(stuck.y).toBeLessThan(header.y + header.height + 24);
  // What gets the focus is not under it.
  await page.locator('#wodCardBody button[data-demo-mov]').first().focus();
  const row = await box(page, '#wodCardBody button[data-demo-mov]:focus');
  expect(row.y).toBeGreaterThanOrEqual(stuck.y + stuck.height);

  // Nor does a button on it scroll the page.
  await page.evaluate(() => window.scrollTo(0, 240));
  for (const action of ['toggle', 'focus', 'stop']) {
    await page.locator(`${CARD} [data-timer-action="${action}"]`).focus();
    expect(await page.evaluate(() => window.scrollY), action).toBe(240);
  }

  // Closed there, the movements stay where they are.
  await page.evaluate(() => window.scrollTo(0, 240));
  const before = (await box(page, '#wodCardBody')).y;
  await page.locator('[data-timer-action="stop"]:visible').click();
  await answerStop(page);
  await settled(page);
  expect((await box(page, '#wodCardBody')).y).toBeCloseTo(before, 0);
  await expect(page.locator(CARD)).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  const { x, y, height } = await box(page, '#wodTitle');
  expect({ x, y, height }).toEqual({ x: title.x, y: title.y, height: title.height });

  // The next time it stays below the top buttons again.
  await startBtn(page).click();
  await settled(page);
  await page.evaluate(() => window.scrollTo(0, 240));
  expect((await box(page, CARD)).y).toBe(stuck.y);
});

test('Start gives the focus to Pause, and closing gives it back', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await gotoApp(page);
  await startTimer(page);
  await expect(toggle(page)).toBeFocused();
  await page.locator('[data-timer-action="stop"]:visible').click();
  await expect(startBtn(page)).toBeFocused();
});

test('counting rounds moves nothing in the bar or the card', async ({ page }) => {
  for (const [size, selector] of [
    [PHONE, BAR],
    [WIDE, CARD]
  ]) {
    await page.setViewportSize(size);
    await gotoApp(page);
    await runningTimer(page, 'AMRAP', { rounds: 9, isLive: true });
    const places = () =>
      page.locator(selector).evaluate((el) =>
        // The pill in the bar may grow to its left, where there is nothing.
        [...el.querySelectorAll('button:not(.timer-rounds), .timer-plus, [data-timer-clock]')].map(
          (e) => {
            const { x, y } = e.getBoundingClientRect();
            return [x, y].map(Math.round);
          }
        )
      );
    const before = await places();
    for (const rounds of [10, 11, 12]) {
      await page.locator('[data-timer-action="round-plus"]:visible').click();
      expect(await places(), `${rounds} rounds`).toEqual(before);
    }
    await expect(page.locator(`${selector} [data-round-counter]`)).toHaveText('12');
  }
});

test.describe('a Tabata whose next movement has a long name', () => {
  test.use({ seed: 10 });

  test('the card keeps its height from work to rest', async ({ page }) => {
    await page.setViewportSize(WIDE);
    await gotoApp(page);
    await startTimer(page); // "Get ready" names the next movement, "Work" only the rest
    await settled(page);
    const before = (await box(page, CARD)).height;
    await expect(page.locator('[data-timer-phase]:visible')).toHaveText('Work', {
      timeout: 10_000
    });
    await settled(page);
    expect((await box(page, CARD)).height).toBe(before);
  });
});

test('the wide card says where a Tabata is, and nothing that "Now" says already', async ({
  page
}) => {
  await page.setViewportSize(WIDE);
  await gotoApp(page);
  const where = page.locator(`${CARD} [data-timer-subphase]`);
  for (const [elapsed, phase] of [
    [5, 'Work'],
    [25, 'Rest']
  ]) {
    await runningTimer(page, 'INTERVALS', { elapsed, status: 'paused' });
    await expect(page.locator(`${CARD} [data-timer-phase]`)).toHaveText(phase);
    await expect(where).toBeVisible();
    await expect(where).toHaveText(/^Block 1 of \d, interval 1 of 8$/);
  }
  // The countdown's "First: ..." and a ladder's "Target ..." are on the "Now" line.
  await endTimer(page);
  await showWorkout(page, 'INTERVALS');
  await startBtn(page).click();
  await expect(page.locator(`${CARD} [data-timer-phase]`)).toHaveText('Get ready');
  await expect(where).toBeHidden();
  await runningTimer(page, 'EMOM', { elapsed: 75, status: 'paused' });
  await expect(where).toHaveText(/^Round \d+ of \d+$/);
});

for (const [name, size, text] of [
  ['a small phone', { width: 320, height: 568 }, '100%'],
  ['a small phone with large text', { width: 320, height: 568 }, '200%'],
  ['a phone on its side', { width: 667, height: 375 }, '100%'],
  ['a low window with large text', { width: 1024, height: 768 }, '200%'],
  ['the smallest wide screen', { width: 1024, height: 768 }, '100%']
]) {
  test(`everything fits and can be tapped on ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await gotoApp(page);
    await setTextSize(page, text);
    for (const [format, rounds] of [
      ['AMRAP', 12],
      ['FOR_TIME', 0],
      ['holleyman', 12],
      ['holleyman', 29],
      ['EMOM', 0],
      ['INTERVALS', 0]
    ]) {
      await runningTimer(page, format, { rounds });
      const found = await page.locator(size.width < 1024 ? BAR : CARD).evaluate((el) => {
        const card = el.getBoundingClientRect();
        const bad = [];
        const buttons = [];
        for (const e of el.querySelectorAll('button, [data-timer-clock], [data-timer-phase], p')) {
          if (!e.checkVisibility({ visibilityProperty: true })) continue;
          const r = e.getBoundingClientRect();
          const isOut =
            r.left < card.left ||
            r.right > card.right ||
            r.top < card.top ||
            r.bottom > card.bottom;
          if (isOut || e.scrollWidth > e.clientWidth + 1) bad.push(`out: ${e.outerHTML}`);
          if (e.localName !== 'button') continue;
          if (r.width < 44 || r.height < 44) bad.push(`small: ${e.outerHTML}`);
          if (
            buttons.some(
              (b) =>
                b.left < r.right - 0.5 &&
                r.left < b.right - 0.5 &&
                b.top < r.bottom - 0.5 &&
                r.top < b.bottom - 0.5
            )
          )
            bad.push(`over another: ${e.outerHTML}`);
          buttons.push(r);
        }
        if (document.documentElement.scrollWidth > innerWidth) bad.push('the page is too wide');
        return bad;
      });
      expect(found, format).toEqual([]);
    }
  });
}
