// Visual regression screenshots of the page, the workout card, Setup and every modal, in
// light and dark, at phone and desktop sizes.
//
// Baselines are Linux-only (rendered in CI or the Playwright Docker image), so
// this file is skipped on other platforms unless PW_SCREENSHOTS=1. See
// e2e/README.md for how to update them.
import {
  test,
  expect,
  drawTimerAs,
  gotoApp,
  MODALS,
  openIntensityChart,
  openQuestion,
  openSetup,
  PHONE,
  runningTimer,
  WIDE
} from './fixtures/test.js';

const VIEWPORTS = {
  phone: PHONE,
  desktop: WIDE
};

test.skip(
  process.platform !== 'linux' && process.env.PW_SCREENSHOTS !== '1',
  'Screenshot baselines are rendered on Linux; run via CI or `npm run test:e2e:docker`.'
);

const BASELINE_VERSION_TEXT = 'v4.0.2';

async function prepare(page) {
  // Freeze the wall clock (timers keep running) so nothing date-based drifts.
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
  await gotoApp(page);
  // Let the initial reveal / placeholder transition finish.
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.waitForTimeout(800);
  // The footer's version badge shows behind several modals. Pin it to the
  // version the baselines were rendered with, so version bumps don't change them.
  await page.locator('#appVersionBadge').evaluate((el, text) => {
    el.textContent = text;
  }, BASELINE_VERSION_TEXT);
}

const shotOptions = (page, within = '') => ({
  // Stick figures animate continuously; their drawing is covered by the
  // node:test frame snapshots instead.
  mask: [page.locator(`${within} canvas`)],
  maskColor: '#ff00ff'
});

for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
  for (const colorScheme of ['light', 'dark']) {
    test.describe(`${vpName} ${colorScheme}`, () => {
      test.use({ viewport, colorScheme });

      test('page', async ({ page }) => {
        await prepare(page);
        await expect(page).toHaveScreenshot(`page-${vpName}-${colorScheme}.png`, shotOptions(page));
      });

      test('workout card', async ({ page }) => {
        await prepare(page);
        await expect(page.locator('#wodCardContainer')).toHaveScreenshot(
          `card-${vpName}-${colorScheme}.png`,
          shotOptions(page)
        );
      });

      test('open row', async ({ page }) => {
        await prepare(page);
        await openQuestion(page);
        await expect(page).toHaveScreenshot(
          `open-row-${vpName}-${colorScheme}.png`,
          shotOptions(page)
        );
      });

      test('Setup', async ({ page }) => {
        await prepare(page);
        await openSetup(page);
        const panel = page.locator(viewport === PHONE ? '#setupSheetCard' : '#setupColumn');
        await expect(panel).toHaveScreenshot(`setup-${vpName}-${colorScheme}.png`);
        await page.locator('[data-setup-row="equipment"]').click();
        await page.waitForTimeout(600); // the page or the panel slides in
        await expect(viewport === PHONE ? panel : page).toHaveScreenshot(
          `setup-equipment-${vpName}-${colorScheme}.png`,
          viewport === PHONE ? {} : shotOptions(page)
        );
      });

      test('intensity chart', async ({ page }) => {
        await prepare(page);
        await openIntensityChart(page);
        await page.locator('[data-intensity-chart]').press('ArrowRight');
        // Reps set by hand must not need new screenshots.
        await page.addStyleTag({
          content:
            '[data-level], [data-picked-level], [data-guide], [data-reps] { visibility: hidden }'
        });
        await page.waitForTimeout(600); // open transition
        await expect(page).toHaveScreenshot(
          `intensity-chart-${vpName}-${colorScheme}.png`,
          shotOptions(page)
        );
      });

      for (const format of ['AMRAP', 'EMOM']) {
        test(`${format} timer`, async ({ page }) => {
          await prepare(page);
          await runningTimer(page, format);
          await expect(page).toHaveScreenshot(
            `timer-${format.toLowerCase()}-${vpName}-${colorScheme}.png`,
            shotOptions(page)
          );
        });
      }

      for (const [name, m] of Object.entries(MODALS)) {
        test(`${name} modal`, async ({ page }) => {
          await prepare(page);
          if (name === 'timerFocus') await runningTimer(page, 'AMRAP');
          await m.open(page);
          await expect(page.locator(m.modal)).toBeVisible();
          await page.waitForTimeout(600); // open transition
          // It covers the page, with the figures there.
          const isTimer = name === 'timerFocus';
          if (isTimer) await drawTimerAs(page, 'running');
          await expect(page).toHaveScreenshot(
            `modal-${name}-${vpName}-${colorScheme}.png`,
            shotOptions(page, isTimer ? m.modal : '')
          );
        });
      }
    });
  }
}
