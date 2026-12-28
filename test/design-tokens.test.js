// The colors in css/tokens.css must be readable in both themes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  ''
);

// The variables of every top-level rule with exactly this selector.
function variables(selector) {
  const found = {};
  const rules = css.matchAll(/^([^\s@{}][^{}]*?)\s*\{([^{}]*)\}/gm);
  for (const [, name, body] of rules) {
    if (name !== selector) continue;
    for (const [, key, value] of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
      found[key] = value.trim();
    }
  }
  return found;
}

const light = variables(':root');
const THEMES = { light, dark: { ...light, ...variables('.dark') } };

// #rgb, #rrggbb or rgba() as [r, g, b, alpha].
function parse(color) {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const full = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    return [...[0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)), 1];
  }
  const rgba = color.match(/^rgba\(([^)]+)\)$/);
  assert.ok(rgba, `unknown color ${color}`);
  return rgba[1].split(',').map(Number);
}

const token = (theme, name) => {
  assert.ok(THEMES[theme][name], `${theme} --${name} is missing`);
  return parse(THEMES[theme][name]);
};

function luminance([r, g, b]) {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function ratio(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const contrast = (theme, text, bg) => ratio(token(theme, text), token(theme, bg));

// The text against --glass laid over `behind`.
function contrastOnGlass(theme, text, behind) {
  const [r, g, b, alpha] = token(theme, 'glass');
  const under = parse(behind);
  const mixed = [r, g, b].map((v, i) => v * alpha + under[i] * (1 - alpha));
  return ratio(token(theme, text), mixed);
}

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
  ['off-ink', 'off'],
  // On a sheet over another sheet
  ...['ink', 'over-sub', 'tint', 'rose'].flatMap((text) =>
    ['over-sheet', 'over-card', 'over-fill'].map((bg) => [text, bg])
  )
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

test('a sheet over another sheet looks different only in the dark', () => {
  for (const name of ['sheet', 'card', 'fill', 'sub']) {
    assert.equal(THEMES.light[`over-${name}`], THEMES.light[name]);
  }
  const { dark } = THEMES;
  assert.deepEqual(
    [dark['over-sheet'], dark['over-card'], dark['over-fill']],
    ['#1c1c1e', '#2c2c2e', '#3a3a3c']
  );
});

test('Tailwind names a color for every variable it reads, and the variable exists', async () => {
  const { default: config } = await import('../tailwind.config.js');
  const used = JSON.stringify(config.theme.extend.colors).matchAll(/var\(--([\w-]+)\)/g);
  const names = [...used].map(([, name]) => name);
  assert.ok(names.includes('orange-bg'));
  for (const name of names) {
    assert.ok(THEMES.light[name], `--${name} is missing`);
  }
});
