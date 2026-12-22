// @vitest-environment happy-dom
import './setup';
import { describe, expect, it } from 'vitest';

import { PALETTE } from '@zellige/shared/theme/palette';

import { hardToTell } from '../src/installation/blend';

describe('a colour that is hard to tell from the background', () => {
  it.each(PALETTE.map((one) => [one.id, one.color]))(
    'is never said of the colour « %s » of the list, in either mode',
    (_id, color) => {
      expect(hardToTell(color!, false)).toBe(false);
      expect(hardToTell(color!, true)).toBe(false);
    },
  );

  it('is said of a near-white in light mode, and not in dark mode', () => {
    expect(hardToTell('#FAFAF5', false)).toBe(true);
    expect(hardToTell('#FAFAF5', true)).toBe(false);
  });

  it('is said of a near-black in dark mode, and not in light mode', () => {
    expect(hardToTell('#0A0B09', true)).toBe(true);
    expect(hardToTell('#0A0B09', false)).toBe(false);
  });

  it('is said of the grey of a tile that is off, in both modes', () => {
    expect(hardToTell('#CCCCCC', false)).toBe(true);
    expect(hardToTell('#444444', true)).toBe(true);
  });

  it('is not said of what is not yet a whole colour', () => {
    expect(hardToTell('#FAFA', false)).toBe(false);
    expect(hardToTell('', true)).toBe(false);
  });
});
