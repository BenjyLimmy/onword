// The colours of both themes: every name in each of them, and texts that can be read.
import { test } from 'node:test';
import { HUES, themes } from '../../src/draw/theme.js';
import { ok, same } from '../support/assert.js';

const grounds = Object.entries(themes).flatMap(([theme, { colours, terminal }]) => [
  { name: theme, colours },
  { name: `terminal in ${theme}`, colours: terminal },
]);

/** Contrast of two colours as WCAG has it, from 1 to 21. */
function contrast(one, other) {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5]
      .map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** [the colour of the words, what they stand on, the least contrast]: 4.5 is what WCAG asks of text, 3 of large text. */
const TEXTS = [
  ['ink', 'ground', 7],
  ['ink', 'surface', 7],
  ['ink', 'sunk', 7],
  ['muted', 'ground', 4.5],
  ['muted', 'surface', 4.5],
  ['muted', 'sunk', 4.5],
  ...HUES.flatMap((hue) => [
    [`${hue}.on`, hue, 4.4],
    [`${hue}.ink`, 'surface', 4.5],
    [`${hue}.ink`, 'ground', 4.5],
    [`${hue}.ink`, `${hue}.soft`, 4.5],
    ['ink', `${hue}.soft`, 7],
  ]),
];

test('theme: every colour exists on every ground', () => {
  const [first, ...others] = grounds;
  const names = Object.keys(first.colours).sort();
  for (const { name, colours } of others) same(Object.keys(colours).sort(), names, `${name}:`);
});

test('theme: every colour is six digits, which is what a mix of colours can read', () => {
  for (const { name, colours } of grounds)
    for (const [key, value] of Object.entries(colours))
      ok(/^#[0-9a-f]{6}$/.test(value), `${key} of ${name} is ${value}`);
});

for (const { name, colours } of grounds)
  test(`theme: words can be read on what they stand on, ${name}`, () => {
    const poor = TEXTS.map(([words, ground, least]) => ({
      pair: `${words} on ${ground}`,
      least,
      is: contrast(colours[words], colours[ground]),
    })).filter(({ is, least }) => is < least);
    same(
      poor.map(({ pair, is, least }) => `${pair}: ${is.toFixed(2)}, not ${least}`),
      [],
    );
  });
