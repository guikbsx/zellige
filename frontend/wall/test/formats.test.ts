// @vitest-environment happy-dom
// What the wall already owes an adaptive screen, whatever its size: the number of the page it
// tells is the one of the screen (specs/004-screen-formats).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Tile } from '@zellige/shared/layout';

import { layout, mountWall } from './mount';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const tiles: Tile[] = Array.from({ length: 30 }, (_, at) => ({
  size: 'small',
  kind: 'entity',
  entity_id: `light.lamp_${at}`,
}));

describe('an adaptive screen on the wall', () => {
  it('turns through as many pages as its list takes, and says it is on its first page', async () => {
    const asked: Array<Record<string, unknown>> = [];
    const callWS = vi.fn(async (message: Record<string, unknown>) => {
      asked.push(message);
      return null;
    }) as unknown as NonNullable<Hass['callWS']>;
    const home = await mountWall([], [], { callWS });
    const document = layout(tiles);
    document.screens[0]!.format = 'adaptive';
    await home.send(document);

    const root = home.wall.shadowRoot!;
    expect(root.querySelectorAll('zellige-page')).toHaveLength(3);
    const stage = root.querySelector('.stage')!;
    for (let turn = 0; turn < 2; turn += 1) {
      stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await home.settle();
    }
    await vi.advanceTimersByTimeAsync(60_000);

    const pages = asked.filter((one) => one.type === 'zellige/panels/ping').map((one) => one.page);
    expect(pages[pages.length - 1]).toBe('1');
  });
});
