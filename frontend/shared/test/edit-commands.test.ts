import { describe, expect, it, vi } from 'vitest';

import type { Hass } from '../src/hass';
import type { NewScreen, Screen } from '../src/layout';
import { getAccountsSummary } from '../src/websocket/accounts-summary';
import { saveHome } from '../src/websocket/home-save';
import { createScreen } from '../src/websocket/screens-create';
import { deleteScreen } from '../src/websocket/screens-delete';
import { saveScreen } from '../src/websocket/screens-save';
import { saveSettings } from '../src/websocket/settings-save';

const hassAnswering = <T>(answer: T) => {
  const callWS = vi.fn(async () => answer);
  return { callWS, hass: { callWS } as unknown as Hass };
};

const newScreen: NewScreen = {
  name: 'Bureau',
  area_id: null,
  mode: 'auto',
  sleep_after: 60,
  remind_lights: true,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [] }],
  home: null,
};

describe('the commands that write the screens', () => {
  it('creates a screen and returns the id and the revision the server gave', async () => {
    const { callWS, hass } = hassAnswering({ id: 'bureau', rev: 1 });

    expect(await createScreen(hass, newScreen)).toEqual({ id: 'bureau', rev: 1 });

    expect(callWS).toHaveBeenCalledWith({ type: 'zellige/screens/create', screen: newScreen });
  });

  it('saves a screen against the revision that was read', async () => {
    const { callWS, hass } = hassAnswering({ rev: 4 });
    const screen = { ...newScreen, id: 'bureau', rev: 3 } as Screen;

    expect(await saveScreen(hass, 3, screen)).toEqual({ rev: 4 });

    expect(callWS).toHaveBeenCalledWith({ type: 'zellige/screens/save', base_rev: 3, screen });
  });

  it('deletes a screen against the revision that was read', async () => {
    const { callWS, hass } = hassAnswering(null);

    await deleteScreen(hass, 'bureau', 3);

    expect(callWS).toHaveBeenCalledWith({
      type: 'zellige/screens/delete',
      screen_id: 'bureau',
      base_rev: 3,
    });
  });

  it('saves the home page of a format, and says which', async () => {
    const { callWS, hass } = hassAnswering({ rev: 6 });
    const home = { weather: null, tiles: [] };

    await saveHome(hass, 5, home, 'portrait');

    expect(callWS).toHaveBeenCalledWith({
      type: 'zellige/home/save',
      base_rev: 5,
      home,
      format: 'portrait',
    });
  });

  it('saves the shared home page and the settings, each against its own revision', async () => {
    const home = { weather: null, tiles: [] };
    const settings = { color: '#FFE14D', icons: 'zellige' as const };

    const first = hassAnswering({ rev: 6 });
    expect(await saveHome(first.hass, 5, home)).toEqual({ rev: 6 });
    expect(first.callWS).toHaveBeenCalledWith({ type: 'zellige/home/save', base_rev: 5, home });

    const second = hassAnswering({ rev: 3 });
    expect(await saveSettings(second.hass, 2, settings)).toEqual({ rev: 3 });
    expect(second.callWS).toHaveBeenCalledWith({
      type: 'zellige/settings/save',
      base_rev: 2,
      settings,
    });
  });

  it('asks whether an account without rights exists', async () => {
    const { callWS, hass } = hassAnswering({ has_non_admin: true });

    expect(await getAccountsSummary(hass)).toEqual({ has_non_admin: true });

    expect(callWS).toHaveBeenCalledWith({ type: 'zellige/accounts/summary' });
  });

  it('passes on the error Home Assistant answers, with its code', async () => {
    const refusal = { code: 'conflict', message: 'the object is at revision 4, not 3' };
    const hass = {
      callWS: vi.fn(async () => {
        throw refusal;
      }),
    } as unknown as Hass;

    await expect(saveScreen(hass, 3, { ...newScreen, id: 'bureau' } as Screen)).rejects.toBe(
      refusal,
    );
  });

  it('fails without a connection rather than pretend it was written', async () => {
    await expect(createScreen({}, newScreen)).rejects.toThrow('connection');
    await expect(getAccountsSummary({})).rejects.toThrow('connection');
  });
});
