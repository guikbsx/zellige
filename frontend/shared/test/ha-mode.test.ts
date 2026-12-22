import { describe, expect, it } from 'vitest';

import { haDarkMode } from '../src/theme/ha-mode';

describe('the mode of Home Assistant', () => {
  it.each([
    ['dark', { themes: { darkMode: true } }, true],
    ['light', { themes: { darkMode: false } }, false],
    ['not said', { themes: {} }, false],
    ['without themes', {}, false],
    ['without hass', undefined, false],
  ])('is %s', (_name, hass, expected) => {
    expect(haDarkMode(hass)).toBe(expected);
  });

  it('is light for a value that is not a boolean: the fallback of an undocumented field', () => {
    expect(haDarkMode({ themes: { darkMode: 'true' as unknown as boolean } })).toBe(false);
  });
});
