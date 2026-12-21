import { describe, expect, it } from 'vitest';

import {
  accentOf,
  contrast,
  hex,
  inkOn,
  luminance,
  parseColor,
  type Rgb,
} from '../src/theme/accent';
import { themeTokens } from '../src/theme/citron';

const rgb = (color: string) => parseColor(color)!;

// A walk through the colour cube, the greys and the middle colours the soft
// black of the theme fails on.
const COLORS: string[] = [];
for (const red of [0, 64, 128, 192, 255]) {
  for (const green of [0, 64, 128, 192, 255]) {
    for (const blue of [0, 64, 128, 192, 255]) COLORS.push(hex([red, green, blue] as Rgb));
  }
}
for (let grey = 0; grey <= 255; grey += 5) COLORS.push(hex([grey, grey, grey]));

describe('reading a colour', () => {
  it('reads #RRGGBB in any case, and nothing else', () => {
    expect(parseColor('#ffe14d')).toEqual([255, 225, 77]);
    expect(parseColor(' #FFE14D ')).toEqual([255, 225, 77]);
    for (const wrong of ['', 'red', '#fff', '#FFE14', '#GGGGGG', 'FFE14D', '#FFE14D00']) {
      expect(parseColor(wrong)).toBeUndefined();
    }
  });

  it('measures like the accessibility guidelines', () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([255, 255, 255])).toBeCloseTo(1, 5);
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 3);
    expect(contrast([255, 255, 255], [255, 255, 255])).toBe(1);
  });
});

describe('the text on the colour', () => {
  it('is black on a light colour and white on a dark one', () => {
    expect(inkOn(rgb('#FFE14D'))).toBe('#111210');
    expect(inkOn(rgb('#FFFFFF'))).toBe('#111210');
    expect(inkOn(rgb('#1B2A6B'))).toBe('#FFFFFF');
    expect(inkOn(rgb('#000000'))).toBe('#FFFFFF');
  });

  it('reads at 4.5 to 1 on every colour, which the soft black alone would not', () => {
    for (const color of COLORS) {
      const ink = rgb(inkOn(rgb(color)));
      expect(contrast(ink, rgb(color)), `${color} with ${hex(ink)}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the hand-picked values of the yellow', () => {
    expect(accentOf('#FFE14D')).toMatchObject({
      color: '#FFE14D',
      stripe: '#F2CC1F',
      ink: '#111210',
      soft: '#4A4A3E',
    });
  });

  it('reads at 4.5 to 1 on the stripes and in its quiet form, on every colour', () => {
    for (const color of COLORS) {
      const accent = accentOf(color);
      for (const [name, ground] of [
        ['colour', accent.color],
        ['stripe', accent.stripe],
      ] as const) {
        expect(
          contrast(rgb(accent.ink), rgb(ground)),
          `${color}: text on the ${name}`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrast(rgb(accent.soft), rgb(ground)),
          `${color}: quiet text on the ${name}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('draws the halo from the colour of the installation', () => {
    expect(accentOf('#3366FF').halo(0.32)).toBe('rgba(51, 102, 255, 0.32)');
  });

  it('falls back to the yellow when the colour is not one', () => {
    expect(accentOf('banana').color).toBe('#FFE14D');
    expect(themeTokens(false, 'banana')['--accent']).toBe('#FFE14D');
  });
});

describe('the tokens of a colour', () => {
  it('bring the text, the stripes and the halo of that colour, in light and in dark', () => {
    const light = themeTokens(false, '#1B2A6B');
    expect(light['--accent']).toBe('#1B2A6B');
    expect(light['--on-accent']).toBe('#FFFFFF');
    expect(light['--tint-a']).toBe('rgba(27, 42, 107, 0.32)');
    expect(themeTokens(true, '#1B2A6B')['--tint-a']).toBe('rgba(27, 42, 107, 0.1)');
  });
});
