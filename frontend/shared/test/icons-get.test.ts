import { describe, expect, it, vi } from 'vitest';

import type { Hass } from '../src/hass';
import { getIcons, ICONS_GET_MAX_NAMES } from '../src/websocket/icons-get';

const hassAnswering = (answer: (names: string[]) => Record<string, string>) => {
  const callWS = vi.fn(async (message: Record<string, unknown>) => ({
    icons: answer(message.names as string[]),
  }));
  return { callWS, hass: { callWS } as unknown as Hass };
};

describe('asking Home Assistant for icons', () => {
  it('asks for the names and returns what it found', async () => {
    const { callWS, hass } = hassAnswering(() => ({ lightbulb: 'M1 1' }));

    const icons = await getIcons(hass, ['lightbulb', 'nothing-here']);

    expect(callWS).toHaveBeenCalledWith({
      type: 'zellige/icons/get',
      names: ['lightbulb', 'nothing-here'],
    });
    expect(icons).toEqual({ lightbulb: 'M1 1' });
  });

  it('leaves out a name twice, and a name the command would refuse', async () => {
    const { callWS, hass } = hassAnswering(() => ({}));

    await getIcons(hass, ['fan', 'fan', 'hass:foo', 'Upper', '', 'x'.repeat(65), 'mdi:fan']);

    expect(callWS.mock.calls[0]![0]!.names).toEqual(['fan', 'mdi:fan']);
  });

  it('splits a long list into several questions', async () => {
    const { callWS, hass } = hassAnswering((names) =>
      Object.fromEntries(names.map((name) => [name, 'M0 0'])),
    );
    const names = Array.from({ length: ICONS_GET_MAX_NAMES + 5 }, (_, index) => `icon-${index}`);

    const icons = await getIcons(hass, names);

    expect(callWS).toHaveBeenCalledTimes(2);
    expect(Object.keys(icons)).toHaveLength(ICONS_GET_MAX_NAMES + 5);
  });

  it('finds nothing without a connection, and fails when Home Assistant does', async () => {
    expect(await getIcons({}, ['fan'])).toEqual({});
    const failing = {
      callWS: vi.fn(async () => {
        throw new Error('unknown_command');
      }),
    } as unknown as Hass;

    await expect(getIcons(failing, ['fan'])).rejects.toThrow('unknown_command');
  });
});
