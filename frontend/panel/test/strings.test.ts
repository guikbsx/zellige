import { describe, expect, it, vi } from 'vitest';

import { loadStrings, text } from '@zellige/shared/strings';

describe('panel texts', () => {
  it('asks Home Assistant for the panel section and uses its answer', async () => {
    const localize = vi.fn(() => 'Zellige est installé.');
    const loadBackendTranslation = vi.fn(async () => localize);

    const loaded = await loadStrings({ loadBackendTranslation });

    expect(loadBackendTranslation).toHaveBeenCalledWith('config_panel', 'zellige');
    expect(text(loaded, 'installed')).toBe('Zellige est installé.');
    expect(localize).toHaveBeenCalledWith('component.zellige.config_panel.installed');
  });

  it.each([
    ['the call is missing', {}],
    [
      'the call fails',
      {
        loadBackendTranslation: async () => {
          throw new Error('not connected');
        },
      },
    ],
    ['the key is unknown', { loadBackendTranslation: async () => () => '' }],
  ])('falls back to English when %s', async (_case, hass) => {
    const loaded = await loadStrings(hass);

    expect(text(loaded, 'installed')).toBe('Zellige is installed. No screen has been created yet.');
  });
});
