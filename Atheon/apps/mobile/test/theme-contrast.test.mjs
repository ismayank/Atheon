import assert from 'node:assert/strict';
import test from 'node:test';

import { DAY_PALETTE, NIGHT_PALETTE } from '../src/constants/journey-theme.ts';

function rgb(color, backdrop) {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color.slice(1).match(/../g).map(pair => parseInt(pair, 16));
  const match = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(color);
  assert.ok(match && backdrop, `Unsupported color: ${color}`);
  return match.slice(1, 4).map((v, i) => Number(v) * Number(match[4]) + backdrop[i] * (1 - Number(match[4])));
}
function luminance(channels) {
  const [r, g, b] = channels.map(channel => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const palette of [DAY_PALETTE, NIGHT_PALETTE]) {
  test(`${palette.mode}: text, controls and focus remain distinguishable on supported surfaces`, () => {
    function check(foreground, background, threshold) {
      const surface = rgb(palette[background], rgb(palette.canvas));
      const a = luminance(rgb(palette[foreground], surface));
      const b = luminance(surface);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(ratio >= threshold, `${foreground} on ${background}: ${ratio.toFixed(2)} < ${threshold}`);
    }
    for (const surface of ['canvas', 'card', 'cardSoft', 'grassSoft', 'berrySoft', 'skySoft', 'duskSoft', 'coinSoft']) {
      for (const text of ['textPrimary', 'textSecondary']) check(text, surface, 4.5);
      for (const control of ['borderStrong', 'focus']) check(control, surface, 3);
    }
    for (const fill of ['accent', 'accentDark']) check('onAccent', fill, 4.5);
  });
}
