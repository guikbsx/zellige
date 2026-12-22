import { describe, expect, it } from 'vitest';

import { contrast, parseColor, type Rgb } from '@zellige/shared/theme/accent';

import { editorTokens } from '../src/tokens';

const rgb = (color: string): Rgb => {
  const parsed = parseColor(color);
  if (!parsed) throw new Error(`not a colour: ${color}`);
  return parsed;
};

// The text of the editor, on each ground it is written on (FR-055: 4.5 to 1 at least).
const PAIRS: Array<[string, string]> = [
  ['--ed-text', '--ed-bg'],
  ['--ed-text', '--ed-surface'],
  ['--ed-text', '--ed-well'],
  ['--ed-muted', '--ed-bg'],
  ['--ed-muted', '--ed-surface'],
  ['--ed-muted', '--ed-well'],
  ['--ed-danger', '--ed-bg'],
  ['--ed-danger', '--ed-surface'],
  ['--ed-saved', '--ed-bg'],
  ['--ed-saved', '--ed-surface'],
  ['--ed-notice-text', '--ed-notice-bg'],
  ['--ed-on-accent', '--ed-accent'],
];

// The yellow of the mockups, a colour of the middle that the soft black fails on, a dark one,
// a very light one and the greys at both ends.
const COLORS = ['#FFE14D', '#2F9E8F', '#1B2A6B', '#F7F7F0', '#000000', '#FFFFFF', '#E53935'];

describe('the colours of the editor', () => {
  it.each([false, true])('read at 4.5 to 1 on every ground, dark %s', (dark) => {
    for (const color of COLORS) {
      const tokens = editorTokens(dark, color);
      for (const [text, ground] of PAIRS) {
        const ratio = contrast(rgb(tokens[text]!), rgb(tokens[ground]!));
        expect(ratio, `${text} on ${ground}, ${color}, dark ${dark}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('are Citron: the paper and the ink of the wall, in the mode of Home Assistant', () => {
    expect(editorTokens(false, '#FFE14D')).toMatchObject({
      '--ed-bg': '#f1f2ee',
      '--ed-text': '#111210',
    });
    expect(editorTokens(true, '#FFE14D')).toMatchObject({
      '--ed-bg': '#111210',
      '--ed-text': '#f4f4ee',
    });
  });

  it('take the colour of the installation, and the ink that reads on it', () => {
    expect(editorTokens(false, '#1B2A6B')).toMatchObject({
      '--ed-accent': '#1B2A6B',
      '--ed-on-accent': '#FFFFFF',
    });
    expect(editorTokens(false, '#FFE14D')).toMatchObject({
      '--ed-accent': '#FFE14D',
      '--ed-on-accent': '#111210',
    });
  });

  it('fall back on the yellow when the colour is not one', () => {
    expect(editorTokens(false, 'not a colour')['--ed-accent']).toBe('#FFE14D');
  });
});
