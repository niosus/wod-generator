// Accessibility checks with axe-core: the main page and every modal, open.
// Fails on serious and critical violations, color-contrast included.
import AxeBuilder from '@axe-core/playwright';
import {
  test,
  expect,
  gotoApp,
  MODALS,
  openIntensityChart,
  PHONE,
  showToast,
  rollBtn,
  startBtn,
  startTimer,
  WIDE
} from './fixtures/test.js';

// The equipment switches show "Opt" and are named "Optional", as designed: the
// full word does not fit. axe only compares whole words, so it reports that.
function withoutShortenedLabels(violation) {
  if (violation.id !== 'label-content-name-mismatch') return violation;
  const shortened = /data-value="optional"\]\[aria-label="Optional"/;
  return {
    ...violation,
    nodes: violation.nodes.filter((n) => !shortened.test(n.target.join(' ')))
  };
}

async function seriousViolations(page, include) {
  let builder = new AxeBuilder({ page });
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  return violations
    .map(withoutShortenedLabels)
    .filter((v) => v.nodes.length > 0)
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      targets: v.nodes.map((n) => n.target.join(' '))
    }));
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(`axe ${colorScheme}`, () => {
    test.use({ colorScheme });

    test('main page', async ({ page }) => {
      await gotoApp(page);
      await expect(page.locator('#wodCardContainer')).toBeVisible();
      await page.waitForTimeout(800);
      expect(await seriousViolations(page)).toEqual([]);
    });

    test('equipment page and a menu of Setup', async ({ page }) => {
      await gotoApp(page);
      await page.locator('[data-setup-row="format"]').click();
      await expect(page.getByRole('menu', { name: 'Format' })).toBeVisible();
      await page.waitForTimeout(400);
      expect(await seriousViolations(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await page.locator('[data-setup-row="equipment"]').click();
      await page.waitForTimeout(600);
      expect(await seriousViolations(page, '#setupPanel')).toEqual([]);
    });

    test('intensity chart', async ({ page }) => {
      await gotoApp(page);
      await openIntensityChart(page);
      await page.locator('[data-intensity-chart]').press('ArrowRight');
      await page.waitForTimeout(600);
      expect(await seriousViolations(page, '#advancedModal')).toEqual([]);
    });

    for (const [name, viewport] of [
      ['Setup with Movements beside it', WIDE],
      ['Movements over Setup, details over both', PHONE]
    ]) {
      test(name, async ({ page }) => {
        await page.setViewportSize(viewport);
        await gotoApp(page);
        await MODALS.advanced.open(page);
        await expect(page.locator('#advancedModal')).toBeVisible();
        await page.waitForTimeout(600);
        expect(await seriousViolations(page)).toEqual([]);
        await page.locator('#advancedModal [data-demo-mov]').first().click();
        await page.waitForTimeout(600);
        expect(await seriousViolations(page)).toEqual([]);
      });
    }

    test('timer reset question', async ({ page }) => {
      await gotoApp(page);
      await startTimer(page);
      await rollBtn(page).click();
      await expect(page.locator('#timerResetDialog')).toBeVisible();
      await page.waitForTimeout(400);
      expect(await seriousViolations(page, '#timerResetDialog')).toEqual([]);
    });

    for (const [name, m] of Object.entries(MODALS)) {
      test(`${name} modal`, async ({ page }) => {
        await gotoApp(page);
        await expect(page.locator('#wodCardContainer')).toBeVisible();
        await m.open(page);
        await expect(page.locator(m.modal)).toBeVisible();
        await page.waitForTimeout(600);
        expect(await seriousViolations(page, m.modal)).toEqual([]);
      });
    }
  });
}

// --- <dialog> behaviour: names, focus in and back, Escape order, overlays ---

const DIALOG_NAMES = {
  advanced: /^Movements$/,
  demo: /\S/,
  benchmarks: /Benchmark/i,
  share: /^Share workout$/,
  scale: /\S/,
  timerFocus: /Gym clock/
};

for (const [name, m] of Object.entries(MODALS)) {
  // Movements beside Setup is no modal: the page behind is inert, Setup is not.
  const isModal = name !== 'advanced';
  test(`${name} is a named dialog; focus goes in and comes back`, async ({ page }) => {
    await gotoApp(page);
    await expect(page.locator('#wodCardContainer')).toBeVisible();
    await m.open(page);
    const dialog = page.getByRole('dialog', { name: DIALOG_NAMES[name] });
    await expect(dialog).toBeVisible();
    expect(await page.locator(m.modal).evaluate((d) => d.matches(':modal'))).toBe(isModal);
    expect(await page.locator('#appMain').evaluate((el) => Boolean(el.closest('[inert]')))).toBe(
      !isModal
    );
    expect(
      await page.evaluate(
        (sel) => document.querySelector(sel).contains(document.activeElement),
        m.modal
      )
    ).toBe(true);
    const openerId = await page.evaluate(() => document.activeElement.id);
    expect(openerId).toBe(m.modal.slice(1)); // the dialog itself, not a search field
    await page.locator(m.close).click();
    await expect(page.locator(m.modal)).toBeHidden();
    expect(await page.locator(m.modal).evaluate((d) => d.open)).toBe(false);
    // Focus is back outside the dialog, on a real element (the opener).
    const back = await page.evaluate(() => document.activeElement?.tagName);
    expect(back).not.toBe('BODY');
  });
}

test('keyboard: opening the Movements dialog with Enter returns focus to its button on Escape', async ({
  page
}) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.locator('#openAdvancedModalBtn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#advancedModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#advancedModal')).toBeHidden();
  await expect(page.locator('#openAdvancedModalBtn')).toBeFocused();
});

test('Escape closes the demo over the library first, then the library', async ({ page }) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.locator('#openScaleModalBtn').click();
  await expect(page.locator('#scaleModal')).toBeVisible();
  await page.locator('[data-graph-node]').first().click();
  await expect(page.locator('#movementDemoModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#movementDemoModal')).toBeHidden();
  await expect(page.locator('#scaleModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#scaleModal')).toBeHidden();
  // Scroll lock released.
  expect(await page.evaluate(() => document.body.style.position)).toBe('');
});

test('a toast shown over an open dialog is on top, and goes back to <body> after', async ({
  page
}) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.locator('#openBenchmarksModalBtn').click();
  await expect(page.locator('#benchmarksModal')).toBeVisible();
  await showToast(page, 'Saved.');
  const toast = page.locator('#wodRollToast');
  await expect(toast).toBeVisible();
  expect(await toast.evaluate((t) => t.parentElement.id)).toBe('benchmarksModal');
  // Topmost at its centre: nothing paints over it. Taps go through it, so it has
  // to take them for a moment to be found.
  expect(
    await toast.evaluate((t) => {
      const r = t.firstElementChild.getBoundingClientRect();
      const isHit = () =>
        t.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      const takesTaps = isHit();
      t.style.pointerEvents = 'auto';
      const onTop = isHit();
      t.style.pointerEvents = '';
      return { takesTaps, onTop };
    })
  ).toEqual({ takesTaps: false, onTop: true });
  await page.keyboard.press('Escape');
  await expect(page.locator('#benchmarksModal')).toBeHidden();
  expect(await toast.evaluate((t) => t.parentElement === document.body)).toBe(true);
});

test('a non-dialog overlay opened with UI._openModalEl over a dialog stays usable', async ({
  page
}) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.locator('#openBenchmarksModalBtn').click();
  await expect(page.locator('#benchmarksModal')).toBeVisible();
  // What the iOS wrapper does: its own fixed div modal, opened through the extension context.
  await page.evaluate(async () => {
    const modal = document.createElement('div');
    modal.id = 'extModal';
    modal.className = 'fixed inset-0 z-[80] hidden items-center justify-center';
    modal.innerHTML = '<div id="extCard"><button id="extBtn" type="button">Save</button></div>';
    document.body.appendChild(modal);
    const ctx = await new Promise((resolve) => {
      globalThis.WodrollExtensions.register({ id: 'a11y-test', onInit: resolve });
    });
    window.__extUI = ctx.UI;
    ctx.UI._openModalEl(modal, document.getElementById('extCard'));
    document.getElementById('extBtn').addEventListener('click', () => {
      window.__extClicked = true;
    });
  });
  await page.locator('#extBtn').click();
  expect(await page.evaluate(() => window.__extClicked)).toBe(true);
  await page.evaluate(() => {
    const m = document.getElementById('extModal');
    window.__extUI._closeModalEl(m, document.getElementById('extCard'));
  });
  await expect(page.locator('#extModal')).toBeHidden();
  expect(
    await page.evaluate(() => document.getElementById('extModal').parentElement === document.body)
  ).toBe(true);
  await expect(page.locator('#benchmarksModal')).toBeVisible();
});

test('footer About toggles by button and row; the GitHub link sits outside the control', async ({
  page
}) => {
  await gotoApp(page);
  const btn = page.locator('#appFooterAboutBtn');
  const panel = page.locator('#appFooterAboutPanel');
  await expect(panel).toBeHidden();
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#appFooterAboutRow').click({ position: { x: 5, y: 5 } });
  await expect(panel).toBeHidden();
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
});

test('benchmark cards load with the keyboard', async ({ page }) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.locator('#openBenchmarksModalBtn').click();
  const card = page.locator('[data-load-benchmark]').first();
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#benchmarksModal')).toBeHidden();
});

// --- Zoom: allowed on the web, off in the native (Capacitor) app ---

test('the web viewport allows pinch zoom; controls opt out of double-tap zoom', async ({
  page
}) => {
  await gotoApp(page);
  const content = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(content).not.toMatch(/user-scalable\s*=\s*no/);
  expect(content).not.toMatch(/maximum-scale/);
  expect(
    await page.locator('#openAdvancedModalBtn').evaluate((el) => getComputedStyle(el).touchAction)
  ).toBe('manipulation');
});

test('inside the native app (Capacitor) the head script turns zoom off', async ({ page }) => {
  // Capacitor's iOS bridge defines window.Capacitor before any page script runs.
  await page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} };
  });
  await gotoApp(page);
  const content = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(content).toContain('user-scalable=no');
  expect(content).toContain('maximum-scale=1.0');
  expect(content).toContain('viewport-fit=cover');
});

// --- Visible fixes (focus ring, reduced motion, graph) ---

test('keyboard focus shows a ring, including on the hard movements switch', async ({ page }) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  const sw = page.locator('#toggleHardSwitch');
  await expect(sw).toBeVisible();
  // A key press first, so the browser treats the next focus as keyboard focus.
  await page.keyboard.press('Shift');
  await sw.evaluate((el) => el.focus());
  await expect(sw).toBeFocused();
  expect(await sw.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
  const outline = await sw.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).toBe('solid');
});

test('a mouse click shows no focus ring', async ({ page }) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.locator('#appFooterAboutBtn').click();
  expect(
    await page.locator('#appFooterAboutBtn').evaluate((el) => getComputedStyle(el).outlineStyle)
  ).toBe('none');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('modals open and close without animation and the demo figure stands still', async ({
    page
  }) => {
    await gotoApp(page);
    await expect(page.locator('#wodCardContainer')).toBeVisible();
    await page.locator('#openAdvancedModalBtn').click();
    const card = page.locator('#advancedModalCard');
    expect(
      await card.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration))
    ).toBeLessThan(0.001);
    await page.keyboard.press('Escape');
    await expect(page.locator('#advancedModal')).toBeHidden({ timeout: 150 });

    await page.locator('#wodCardBody button[data-demo-mov][data-wod-row]').first().click();
    await expect(page.locator('#movementDemoModal')).toBeVisible();
    await page.waitForTimeout(300);
    const frame = () => page.locator('#demoModalCanvas').evaluate((c) => c.toDataURL());
    const a = await frame();
    await page.waitForTimeout(500);
    expect(await frame()).toBe(a);
  });

  test('nothing travels with reduced motion', async ({ page }) => {
    await gotoApp(page);
    await rollBtn(page).click();
    await startBtn(page).click();
    expect(
      await page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) =>
              a.effect.getKeyframes().some((k) => k.transform && k.transform !== 'none')
            ).length
      )
    ).toBe(0);
  });
});

test('graph jump buttons are not nested in the node buttons', async ({ page }) => {
  await gotoApp(page);
  await expect(page.locator('#wodCardContainer')).toBeVisible();
  await page.locator('#openScaleModalBtn').click();
  await expect(page.locator('#scaleModal')).toBeVisible();
  expect(await page.locator('[data-graph-node] [data-portal-target]').count()).toBe(0);
});
