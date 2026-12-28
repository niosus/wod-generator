// The page frame at phone, wide, small and landscape sizes: the bars, the Setup
// column and sheet, and what happens when the window changes between them.
import {
  test,
  expect,
  atRest,
  gotoApp,
  MODALS,
  openSetup,
  PHONE,
  readWorkout,
  rollBtn,
  setupChoice,
  startBtn,
  WIDE
} from './fixtures/test.js';

const SMALL = { width: 320, height: 568 };
const LANDSCAPE = { width: 844, height: 390 };
/** Low enough for any workout to scroll. */
const LOW = { ...WIDE, height: 400 };

const sheet = (page) => page.locator('#setupSheet');
const scrollY = (page) => page.evaluate(() => window.scrollY);
const setTextSize = (page, size) =>
  page.evaluate((s) => {
    document.documentElement.style.fontSize = s;
  }, size);
const asNativeApp = (page) =>
  page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true };
  });
/** The loading placeholder covers the page and takes its taps until it has faded. */
const loaded = async (page) => {
  await gotoApp(page);
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
};

/** Which of the elements lie over each other. */
async function overlaps(page, selectors) {
  const boxes = [];
  for (const selector of selectors) {
    boxes.push({ selector, ...(await page.locator(selector).boundingBox()) });
  }
  return boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter(
        (b) =>
          a.x < b.x + b.width - 0.5 &&
          b.x < a.x + a.width - 0.5 &&
          a.y < b.y + b.height - 0.5 &&
          b.y < a.y + a.height - 0.5
      )
      .map((b) => `${a.selector} and ${b.selector}`)
  );
}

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
  expect(await page.locator('#setupColumn').isVisible()).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(
    await overlaps(page, [
      '#setupColumn > .wordmark',
      '#setupPanel .setup-viewport',
      '#generateWodBtn',
      '#appHeader nav',
      '#wodCardContainer'
    ])
  ).toEqual([]);
});

test('1023px is still a phone, 1024px is wide', async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 768 });
  await gotoApp(page);
  await expect(page.locator('#bottomBar')).toBeVisible();
  await expect(page.locator('#setupColumn')).toBeHidden();
  expect((await page.locator('#wodCardContainer').boundingBox()).width).toBe(640);
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('#bottomBar')).toBeHidden();
  await expect(page.locator('#setupColumn #setupPanel')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  expect((await page.locator('#wodCardContainer').boundingBox()).width).toBe(640);
});

test('turning the phone with Setup open leaves nothing behind', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await gotoApp(page);
  await openSetup(page);
  await page.setViewportSize(LOW);
  await expect(page.locator('#setupSheet')).toBeHidden();
  await expect(page.locator('#setupColumn #setupPanel')).toBeVisible();
  await expect(page.locator('#setupPanel')).toHaveCount(1);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 600 } });

  test('turning with the equipment page open keeps the page and lets go of the scrolling', async ({
    page
  }) => {
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 100));
    await openSetup(page);
    await page.locator('[data-setup-row="equipment"]').click();
    await page.setViewportSize(LOW);
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('#setupColumn [data-setup-back]')).toBeInViewport();
    expect(await page.evaluate(() => document.body.style.position)).toBe('');
    expect(await scrollY(page)).toBe(100);
    // Back on the phone it is in the sheet, which is closed.
    await page.setViewportSize(PHONE);
    await expect(sheet(page)).toBeHidden();
    await openSetup(page);
    await expect(setupChoice(page, 'gear', 'minimal')).toBeInViewport();
  });

  test('turning with Setup open and the timer running keeps the timer running', async ({
    page
  }) => {
    test.setTimeout(45_000);
    await loaded(page);
    await startBtn(page).click();
    await page.locator('#wodTimerCompactCard [data-timer-action="toggle"]').click();
    const phase = page.locator('#wodTimerCompactCard [data-timer-phase]');
    await expect(phase).not.toHaveText(/get ready/i, { timeout: 10_000 });
    await openSetup(page);
    for (const size of [LOW, PHONE]) {
      const left = await startBtn(page).textContent();
      await page.setViewportSize(size);
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      expect(await page.evaluate(() => document.body.style.position)).toBe('');
      await expect(page.locator('#wodTimerSection')).toBeVisible();
      await expect(startBtn(page)).not.toHaveText(left);
      await expect(startBtn(page)).toHaveAccessibleName(/^Timer, \d+:\d\d left$/);
    }
  });

  test('a dialog leaves the column and the top buttons where they are', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 600 });
    await loaded(page);
    await page.evaluate(() => window.scrollTo(0, 120));
    const places = () =>
      page.evaluate(() =>
        ['#setupColumn', '#appHeader', '#wodTitle'].map(
          (selector) => document.querySelector(selector).getBoundingClientRect().top
        )
      );
    const before = await places();
    await MODALS.benchmarks.open(page);
    expect(await places()).toEqual(before);
  });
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

const TOP = [
  '#appHeader .wordmark',
  '#openBenchmarksModalBtn',
  '#openScaleModalBtn',
  '#themeToggleBtn'
];
const BOTTOM = ['#openSetupBtn', '#rerollWodBtn', '#wodTimeCapBadge'];

test('with text at 200% the bars overlap nothing and stay on the screen', async ({ page }) => {
  for (const size of [PHONE, SMALL]) {
    await page.setViewportSize(size);
    await loaded(page);
    await page.locator('#toggleHardSwitch').evaluate((el) => el.click()); // Roll says Update
    await setTextSize(page, '200%');
    expect(await overlaps(page, TOP)).toEqual([]);
    expect(await overlaps(page, BOTTOM)).toEqual([]);
    for (const selector of [...TOP, ...BOTTOM]) {
      await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
      const fits = await page
        .locator(selector)
        .evaluate((el) => el.scrollWidth <= el.clientWidth || el.matches('.wordmark'));
      expect(fits, selector).toBe(true);
    }
    // The end of the page still comes clear of the bar, which is two rows high here.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const footer = await page.locator('#appFooter').boundingBox();
    const setup = await page.locator('#openSetupBtn').boundingBox();
    expect(footer.y + footer.height).toBeLessThanOrEqual(setup.y);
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

test('the iPhone app has room for a third icon at the top', async ({ page }) => {
  await asNativeApp(page);
  await page.setViewportSize(SMALL);
  await loaded(page);
  // As wodroll-app does it.
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'logbookBtn';
    button.innerHTML = '<svg width="20" height="20"></svg>';
    button.addEventListener('click', () => {
      window.logbookTaps = (window.logbookTaps ?? 0) + 1;
    });
    const themeContainer = document.getElementById('themeToggleBtn').parentElement;
    document.querySelector('#appHeader nav').insertBefore(button, themeContainer);
  });
  const top = [...TOP.slice(0, 3), '#logbookBtn'];
  expect(await overlaps(page, top)).toEqual([]);
  const button = await page.locator('#logbookBtn').boundingBox();
  const capsule = await page.locator('#appHeader .page-capsule').boundingBox();
  expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44);
  expect(button.x).toBeGreaterThanOrEqual(capsule.x);
  expect(button.x + button.width).toBeLessThanOrEqual(capsule.x + capsule.width);
  expect(capsule.x + capsule.width).toBe(SMALL.width - 16);

  // The header lets taps through to the workout, but not on this button.
  for (const [i, size] of [SMALL, PHONE, WIDE].entries()) {
    await page.setViewportSize(size);
    await page.locator('#logbookBtn').click({ timeout: 3_000 });
    expect(await page.evaluate(() => window.logbookTaps)).toBe(i + 1);
  }
});

test('the bars and the column keep clear of the notch and the home indicator', async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  const setInsets = (insets) =>
    client.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 0, right: 0, bottom: 0, left: 0, ...insets }
    });
  await page.setViewportSize(PHONE);
  await setInsets({ top: 59, bottom: 34 });
  await gotoApp(page);
  const box = (selector) => page.locator(selector).boundingBox();
  const nav = await box('#appHeader nav');
  expect(nav.y).toBe(63);
  expect((await box('#appMain > *')).y).toBeGreaterThanOrEqual(nav.y + nav.height);
  const roll = await box('#rerollWodBtn');
  expect(roll.y + roll.height).toBe(PHONE.height - 26);
  await openSetup(page);
  const sheetRoll = await box('#generateWodBtn');
  expect(sheetRoll.y + sheetRoll.height).toBeLessThanOrEqual(PHONE.height - 34);
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 667, height: 375 });
  await setInsets({ left: 59, right: 59, bottom: 21 });
  expect((await box('#openSetupBtn')).x).toBeGreaterThanOrEqual(59);
  expect((await box('#appHeader .wordmark')).x).toBeGreaterThanOrEqual(59);
  expect((await box('#wodCardContainer')).x).toBeGreaterThanOrEqual(59);

  await page.setViewportSize({ width: 1180, height: 820 });
  await setInsets({ top: 24, bottom: 20 });
  expect((await box('#setupColumn > .wordmark')).y).toBeGreaterThanOrEqual(24);
  expect((await box('#appHeader nav')).y).toBeGreaterThanOrEqual(24);
  const wideRoll = await box('#generateWodBtn');
  expect(wideRoll.y + wideRoll.height).toBeLessThanOrEqual(800);
});

test('Movements takes the place of the Setup sheet and leads back to the same spot', async ({
  page
}) => {
  await page.setViewportSize(SMALL);
  await loaded(page);
  await openSetup(page);
  const list = page.locator('[data-setup-page="root"] .setup-scroll');
  await page.locator('#openAdvancedModalBtn').scrollIntoViewIfNeeded();
  const before = await list.evaluate((el) => el.scrollTop);
  expect(before).toBeGreaterThan(0);
  for (const close of [
    () => page.keyboard.press('Escape'),
    () => page.locator('#closeAdvancedModalBtn').click()
  ]) {
    await page.locator('#openAdvancedModalBtn').click();
    await atRest(page.locator('#advancedModalCard'));
    await expect(sheet(page)).toBeHidden();
    await close();
    await expect(page.locator('#advancedModal')).toBeHidden();
    await atRest(page.locator('#setupSheetCard'));
    expect(await list.evaluate((el) => el.scrollTop)).toBe(before);
    await expect(page.locator('#openAdvancedModalBtn')).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('#openSetupBtn')).toBeFocused();
});

test('turning with Movements open from Setup opens no sheet over the wide page', async ({
  page
}) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await MODALS.advanced.open(page);
  await atRest(page.locator('#advancedModalCard'));
  await page.setViewportSize(WIDE);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#setupColumn #openAdvancedModalBtn')).toBeFocused();
});

test('Roll closes Setup, rolls and shows the workout from its top', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  const first = await readWorkout(page);
  await page.evaluate(() => window.scrollTo(0, 200));
  await openSetup(page);
  await setupChoice(page, 'duration', 'short').click();
  await expect(startBtn(page)).toBeDisabled();
  await page.locator('#generateWodBtn').click();
  await expect(sheet(page)).toBeHidden();
  const second = await readWorkout(page);
  expect(second).not.toEqual(first);
  expect(await scrollY(page)).toBe(0);
  await expect(startBtn(page)).toBeEnabled();

  await page.evaluate(() => window.scrollTo(0, 200));
  await rollBtn(page).click();
  expect(await readWorkout(page)).not.toEqual(second);
  expect(await scrollY(page)).toBe(0);
});

test('on a wide screen Setup stays on its page after a roll', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await loaded(page);
  await page.locator('[data-setup-row="equipment"]').click();
  await rollBtn(page).click();
  await expect(page.locator('[data-setup-back]')).toBeInViewport();
});

test('both start buttons follow the timer', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await loaded(page);
  await expect(startBtn(page)).toHaveText(/^\s*\d+:00\s*$/);
  await expect(startBtn(page)).toHaveAccessibleName(/^Start timer, \d+:00( cap)?$/);
  await page.setViewportSize(WIDE);
  await expect(startBtn(page)).toHaveText('Start');
  await startBtn(page).click();
  const toggle = page.locator('#wodTimerDesktopCard [data-timer-action="toggle"]');
  await toggle.click();
  await expect(page.locator('#wodTimerDesktopCard [data-timer-phase]')).not.toHaveText(
    /get ready/i,
    { timeout: 10_000 }
  );
  await page.waitForTimeout(1100);
  await page.locator('#wodTimerDesktopCard [data-timer-action="close"]').click();
  await expect(startBtn(page)).toHaveText(/^\s*\d+:[0-5]\d\s*$/);
  const left = (await startBtn(page).textContent()).trim();
  expect(left).not.toMatch(/:00$/);
  await expect(startBtn(page)).toHaveAccessibleName(`Continue timer, ${left} left`);
  await page.setViewportSize(PHONE);
  await expect(startBtn(page)).toHaveText(left);
});

test('what gets the keyboard focus is not under a bar', async ({ page }) => {
  for (const size of [PHONE, LANDSCAPE]) {
    await page.setViewportSize(size);
    await loaded(page);
    await page.locator('#themeToggleBtn').focus();
    const covered = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const seen = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el.closest('main, footer')) return null;
        const { top, bottom } = el.getBoundingClientRect();
        const header = document.querySelector('#appHeader nav').getBoundingClientRect();
        const bar = document.getElementById('openSetupBtn').getBoundingClientRect();
        // A row taller than the room between the bars can't fit.
        if (bottom - top > bar.top - header.bottom) return null;
        return top < header.bottom || bottom > bar.top ? el.outerHTML.slice(0, 80) : null;
      });
      if (seen) covered.push(seen);
    }
    expect(covered).toEqual([]);
  }
});

test('the loading page has the shapes of the loaded one', async ({ page }) => {
  // Hold the app's script back, to look at the page before it runs.
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/*.js', async (route) => {
    await held;
    await route.continue();
  });
  const PAIRS = {
    phone: {
      '.page-header .wordmark': '#appHeader .wordmark',
      '.page-capsule': '#appHeader .page-capsule',
      '[data-shape="theme"]': '#themeToggleBtn',
      '[data-shape="card"]': '#wodCardContainer',
      '[data-shape="setup"]': '#openSetupBtn',
      '[data-shape="roll"]': '#rerollWodBtn'
    },
    wide: {
      '.setup-column .wordmark': '#setupColumn > .wordmark',
      '[data-shape="gear"]': '[data-segmented="gear"]',
      '[data-shape="column-roll"]': '#generateWodBtn',
      '[data-shape="card"]': '#wodCardContainer',
      '[data-shape="theme"]': '#themeToggleBtn'
    }
  };
  const place = async (selector) => {
    const { x, y, width } = await page.locator(selector).first().boundingBox();
    return [x, y, width].map(Math.round);
  };
  await page.setViewportSize(PHONE);
  await page.goto('', { waitUntil: 'commit' });
  await expect(page.locator('#appLoadingPlaceholder')).toBeVisible();
  const shapes = {};
  for (const [name, size] of Object.entries({ phone: PHONE, wide: WIDE })) {
    await page.setViewportSize(size);
    for (const shape of Object.keys(PAIRS[name])) {
      shapes[`${name} ${shape}`] = await place(`#appLoadingPlaceholder ${shape}`);
    }
  }
  release();
  await expect(page.locator('#appLoadingPlaceholder')).toHaveCount(0);
  for (const [name, size] of Object.entries({ phone: PHONE, wide: WIDE })) {
    await page.setViewportSize(size);
    for (const [shape, real] of Object.entries(PAIRS[name])) {
      expect(await place(real), `${name} ${shape}`).toEqual(shapes[`${name} ${shape}`]);
    }
  }
});
