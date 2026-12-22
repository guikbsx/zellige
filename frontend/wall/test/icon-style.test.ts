// @vitest-environment happy-dom
// The style of the icons the installation chose (FR-034): every tile, the
// header and the full screens follow it.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import homeNames from '../../shared/icons/home-assistant.json';
import { resetIcons } from '@zellige/shared/icons';
import type { Layout } from '@zellige/shared/layout';

import { entity, tile } from './fake';
import { layout, mountWall } from './mount';

const PATH = 'M12 2A10 10 0 0 0 2 12 10 10 0 0 0 12 22';
const BULB = (homeNames as Record<string, string>)['light-bulb']!;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetIcons();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetIcons();
});

const withIcons = (document: Layout, icons: 'zellige' | 'home_assistant'): Layout => ({
  ...document,
  settings: { ...document.settings, icons },
});

const DEVICES = [entity('light.ceiling', 'on', { friendly_name: 'Ceiling' })];

describe('the style of the icons', () => {
  it('draws the icons of Zellige unless the installation chose the other, and asks for nothing', async () => {
    const callWS = vi.fn<(message: { type: string }) => Promise<unknown>>(async () => ({
      icons: {},
    }));
    const wall = await mountWall(DEVICES, [tile('light.ceiling')], { callWS: callWS as never });

    const main = await wall.part(0, 'svg');

    expect(main.innerHTML).toContain('<path');
    // Nothing but the signals of the panel: one with no page, one when the screens have come.
    expect(new Set(callWS.mock.calls.map((call) => call[0].type))).toEqual(
      new Set(['zellige/panels/ping']),
    );
  });

  it('draws the icons of Home Assistant when the installation chose them, asking for the ones in sight', async () => {
    const callWS = vi.fn(async (message: Record<string, unknown>) => ({
      icons: Object.fromEntries((message.names as string[]).map((name) => [name, PATH])),
    }));
    const wall = await mountWall(DEVICES, [tile('light.ceiling')], { callWS: callWS as never });

    await wall.send(withIcons(layout([tile('light.ceiling')]), 'home_assistant'));
    await vi.advanceTimersByTimeAsync(0);
    await wall.settle();

    const asked = callWS.mock.calls.flatMap((call) => (call[0] as { names: string[] }).names);
    expect(asked).toContain(BULB);
    // Only what is drawn: the page holds a light and the header's chevron or weather at most.
    expect(asked.length).toBeLessThan(20);
    const svg = await wall.part(0, 'svg');
    expect(svg.innerHTML).toContain(`d="${PATH}"`);
    expect(svg.innerHTML).toContain('fill="currentColor"');
  });

  it('keeps the icons of Zellige when Home Assistant has no answer for them', async () => {
    const callWS = vi.fn(async () => {
      throw new Error('unknown_command');
    });
    const wall = await mountWall(DEVICES, [tile('light.ceiling')], { callWS: callWS as never });

    await wall.send(withIcons(layout([tile('light.ceiling')]), 'home_assistant'));
    await vi.advanceTimersByTimeAsync(0);
    await wall.settle();

    const svg = await wall.part(0, 'svg');
    expect(svg.innerHTML).toContain('<path');
    expect(svg.innerHTML).not.toContain(PATH);
  });

  it('goes back to the icons of Zellige when the installation does', async () => {
    const callWS = vi.fn(async (message: Record<string, unknown>) => ({
      icons: Object.fromEntries((message.names as string[]).map((name) => [name, PATH])),
    }));
    const wall = await mountWall(DEVICES, [tile('light.ceiling')], { callWS: callWS as never });
    await wall.send(withIcons(layout([tile('light.ceiling')]), 'home_assistant'));
    await vi.advanceTimersByTimeAsync(0);
    await wall.settle();

    await wall.send(withIcons(layout([tile('light.ceiling')]), 'zellige'));

    const svg = await wall.part(0, 'svg');
    expect(svg.innerHTML).not.toContain(PATH);
  });
});
