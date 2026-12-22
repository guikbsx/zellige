import { describe, expect, it } from 'vitest';

import { contrast, parseColor, accentOf } from '../src/theme/accent';
import { DEFAULT_COLOR } from '../src/theme/citron';
import { PALETTE } from '../src/theme/palette';

describe('the colours offered for Citron (FR-043)', () => {
  it('are about eight, the yellow where every installation starts first', () => {
    expect(PALETTE.length).toBeGreaterThanOrEqual(7);
    expect(PALETTE.length).toBeLessThanOrEqual(9);
    expect(PALETTE[0]!.color).toBe(DEFAULT_COLOR);
  });

  it('are written as the document keeps them, each once, under an id of their own', () => {
    for (const { color } of PALETTE) expect(color).toMatch(/^#[0-9A-F]{6}$/);
    expect(new Set(PALETTE.map(({ color }) => color)).size).toBe(PALETTE.length);
    expect(new Set(PALETTE.map(({ id }) => id)).size).toBe(PALETTE.length);
    for (const { id } of PALETTE) expect(id).toMatch(/^[a-z]+$/);
  });

  it('carry a text that reads at 4.5 to 1, whichever it is', () => {
    for (const { color } of PALETTE) {
      const ink = parseColor(accentOf(color).ink)!;
      expect(contrast(ink, parseColor(color)!), color).toBeGreaterThanOrEqual(4.5);
    }
  });
});
