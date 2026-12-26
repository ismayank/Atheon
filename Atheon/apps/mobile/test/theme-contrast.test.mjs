import assert from 'node:assert/strict';
import test from 'node:test';

import { DAY_PALETTE, NIGHT_PALETTE } from '../src/constants/journey-theme.ts';

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map((pair) => {
    const s = parseInt(pair, 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const palette of [DAY_PALETTE, NIGHT_PALETTE]) {
  test(`${palette.mode}: text, controls and focus remain distinguishable on supported surfaces`, () => {
    function check(foreground, background, threshold) {
      const a = luminance(palette[foreground]);
      const b = luminance(palette[background]);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(ratio >= threshold, `${foreground} on ${background}: ${ratio.toFixed(2)} < ${threshold}`);
    }
    const accents = ['primary', 'error', 'reward', 'hydration', 'recovery'];
    for (const surface of ['canvas', 'card', 'cardSoft', 'grassSoft', 'berrySoft', 'skySoft', 'duskSoft', 'coinSoft']) {
      for (const text of ['text', 'muted', 'subtle', ...accents]) check(text, surface, 4.5);
      for (const control of ['borderStrong', 'focus']) check(control, surface, 3);
    }
    for (const fill of accents) check('onAccent', fill, 4.5);
    check('disabledText', 'disabledSurface', 4.5);
  });
}
