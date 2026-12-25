// Chrome 67 ignores a style it does not know, without a word (research.md, R12).
import './setup';
import { describe, expect, it } from 'vitest';

import { helperStyles } from '../src/sheets/helper-styles';
import { barStyles, keypadStyles, pushStyles, sheetStyles } from '../src/sheets/styles';
import { tileStyles } from '@zellige/shared/draw/styles';
import { ZelligeKelvin, ZelligeWheel } from '../src/sheets/colour';
import { wallStyles } from '../src/styles';

const UNKNOWN = [
  /\binset\s*:/,
  /\baspect-ratio\s*:/,
  /\b(?:min|max|clamp)\(/,
  /:(?:is|where|focus-visible)\b/,
  /\blinear\(/,
  /\b(?:row|column)-gap\s*:/,
  /(?<!grid-)\bgap\s*:/,
];

describe.each([
  ['the page', wallStyles],
  ['the tiles', tileStyles],
  ['the full screens', sheetStyles],
  ['the helpers, the lists and the weather', helperStyles],
  ['the gauge to push', pushStyles],
  ['the keypad', keypadStyles],
  ['the narrow gauges', barStyles],
  ['the colour wheel', ZelligeWheel.styles],
  ['the white temperature', ZelligeKelvin.styles],
])('the styles of %s', (_name, styles) => {
  it('use nothing Chrome 67 lacks', () => {
    const written = styles.cssText.replace(/\/\*[\s\S]*?\*\//g, '');

    expect(UNKNOWN.filter((pattern) => pattern.test(written))).toEqual([]);
  });
});
