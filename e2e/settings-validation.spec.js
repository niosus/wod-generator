// Corrupt saved settings and broken ?cfg= setup links must not break the app:
// it still loads, rolls workouts, and saves clean settings, with no console errors.
// Good ones, also from before 5.0.0, show in Setup.
import {
  test,
  expect,
  gotoApp,
  openSetup,
  readWorkout,
  setupChoice,
  rollBtn
} from './fixtures/test.js';

const PREFS_KEY = 'wodroll_local_prefs_v3';
const LEGACY_PREFS_KEY = 'wodforge_local_prefs_v3';

test.use({ viewport: { width: 1280, height: 800 } });

const GARBAGE = {
  'corrupt JSON': { [PREFS_KEY]: '{"theme": "dark", "mode": ' },
  'wrong types and unknown values': {
    [PREFS_KEY]: JSON.stringify({
      theme: 'neon',
      mode: 42,
      format: 'TABATA',
      duration: ['long'],
      includeHardMovements: 'yes',
      equipmentStates: { bodyweight: 'nope', hoverboard: 'available', kettlebell: 7 },
      excludedMovements: ['not-a-movement', null, 3],
      recentWorkoutSignatures: 'abc'
    })
  },
  'non-object JSON in the legacy key': { [LEGACY_PREFS_KEY]: '[1, 2, 3]' }
};

const BROKEN_CFG_LINKS = [
  '?cfg=!!!not-base64!!!',
  '?cfg=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  '#cfg=%E0%A4%A'
];

// Each kind of garbage is paired with one broken setup link.
Object.entries(GARBAGE).forEach(([name, entries], i) => {
  const path = BROKEN_CFG_LINKS[i];
  test(`app loads and rolls with ${name} and ${path}`, async ({ page }) => {
    await page.addInitScript((e) => {
      // Seed once per test, not on every navigation inside it.
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v);
    }, entries);

    await gotoApp(page, path);
    const first = await readWorkout(page);
    expect(first.movementIds.length).toBeGreaterThan(0);

    await rollBtn(page).click();
    await expect.poll(async () => (await readWorkout(page)).title).not.toBe(first.title);
    const after = await readWorkout(page);
    expect(after.movementIds.length).toBeGreaterThan(0);
    expect(after.prescriptions.every((p) => p.length > 0)).toBe(true);

    // Whatever the app saved back is valid.
    const prefs = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k) || 'null'),
      PREFS_KEY
    );
    if (prefs) {
      expect(['system', 'light', 'dark']).toContain(prefs.theme);
      expect(['smart', 'algorithmic', 'benchmark']).toContain(prefs.mode);
      expect(['ANY', 'AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS']).toContain(prefs.format);
      expect(['short', 'medium', 'long']).toContain(prefs.duration);
      expect(typeof prefs.includeHardMovements).toBe('boolean');
      for (const v of Object.values(prefs.equipmentStates)) {
        expect(['available', 'optional', 'off']).toContain(v);
      }
      expect(prefs.equipmentStates).not.toHaveProperty('hoverboard');
      expect(prefs.excludedMovements).not.toContain('not-a-movement');
      expect(prefs.excludedMovements.every((id) => typeof id === 'string')).toBe(true);
    }
  });
});

/** What Setup shows for: long, EMOM, generated, hard ones on, one move changed. */
async function expectSetup(page) {
  const row = (name) => page.locator(`[data-setup-row="${name}"] .setup-value`);
  await expect(setupChoice(page, 'duration', 'long')).toHaveAttribute('aria-checked', 'true');
  // The gear is none of the presets.
  await expect(
    page.locator('#setupPanel [data-segmented="gear"] [aria-checked="true"]')
  ).toHaveCount(0);
  await expect(row('format')).toHaveText('EMOM');
  await expect(row('mode')).toHaveText('Generated');
  await expect(page.locator('#toggleHardSwitch')).toHaveAttribute('aria-checked', 'true');
  await expect(row('equipment')).toHaveText('1 on, 5 optional');
  await expect(row('movements')).toHaveText('1 changed');
}

test('a setup link copied in version 4 fills in Setup', async ({ page }) => {
  await gotoApp(page, '?cfg=wqlVQgAAAQAAAAAAAAAAAAAA');
  await expectSetup(page);
});

test('settings saved in version 4 fill in Setup', async ({ page }) => {
  const saved = {
    presetVersion: 3,
    theme: 'dark',
    mode: 'algorithmic',
    format: 'EMOM',
    duration: 'long',
    includeHardMovements: true,
    equipmentStates: {
      bodyweight: 'available',
      running_area: 'optional',
      pullup_bar: 'optional',
      gym_rings: 'optional',
      parallel_bars: 'optional',
      kettlebell: 'available',
      bike_erg: 'optional',
      jump_rope: 'off'
    },
    excludedMovements: ['pullups']
  };
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [PREFS_KEY, JSON.stringify(saved)]
  );
  await gotoApp(page);
  await expectSetup(page);
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
});

test('Reset settings works when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      }
    });
  });
  await gotoApp(page);
  await openSetup(page);
  await setupChoice(page, 'duration', 'long').click();
  await page.locator('#resetPrefsBtn').click();
  await expect(page.getByText('Settings reset.')).toBeVisible();
  await expect(setupChoice(page, 'duration', 'medium')).toHaveAttribute('aria-checked', 'true');
});
