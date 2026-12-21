import { describe, expect, it } from 'vitest';

import { isDark, themeTokens } from '../src/theme/citron';

const sun = (state: string) => ({ 'sun.sun': { entity_id: 'sun.sun', state, attributes: {} } });

describe('the Citron theme', () => {
  it('follows the mode of the screen', () => {
    expect(isDark('light', sun('below_horizon'))).toBe(false);
    expect(isDark('dark', sun('above_horizon'))).toBe(true);
  });

  it('follows the sun in automatic mode, and is light without one', () => {
    expect(isDark('auto', sun('below_horizon'))).toBe(true);
    expect(isDark('auto', sun('above_horizon'))).toBe(false);
    expect(isDark('auto', undefined)).toBe(false);
  });

  it('has the same tokens in light and in dark', () => {
    expect(Object.keys(themeTokens(true, '#FFE14D'))).toEqual(
      Object.keys(themeTokens(false, '#FFE14D')),
    );
  });

  it('puts the colour of the installation in the tokens', () => {
    expect(themeTokens(false, '#FFE14D')['--accent']).toBe('#FFE14D');
    expect(themeTokens(false, '#FFE14D')['--accent-stripe']).toBe('#F2CC1F');
    expect(themeTokens(true, '#3366FF')['--accent']).toBe('#3366FF');
  });
});
