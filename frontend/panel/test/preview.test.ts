// @vitest-environment happy-dom
// The tab draws, for now, the first screen it is sent, as the wall does and read-only: the
// drawing it will use to show the screens being edited, measured in its script (tasks.md, T013).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ZelligeTile } from '@zellige/shared/draw/tile';
import type { Hass, HassConnection } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';

import { ZelligePanel } from '../src/zellige-panel';

const SALON: Screen = {
  id: 'salon',
  name: 'Salon',
  area_id: null,
  mode: 'dark',
  sleep_after: null,
  header: { temperature: null, humidity: null, third: null },
  pages: [
    {
      tiles: [
        { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.desk' },
        { col: 1, row: 0, size: 'medium', kind: 'entity', entity_id: 'switch.plug' },
      ],
    },
  ],
};

const LAYOUT: Layout = {
  screens: [SALON, { ...SALON, id: 'cuisine', name: 'Cuisine' }],
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
};

const ROOMS: Rooms = {
  areas: [],
  lights: [],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

/** A connection that answers `subscribeMessage` as the integration would. */
function connected(layout: Layout | undefined) {
  const subscribed: string[] = [];
  const unsubscribe = vi.fn();
  const connection = {
    subscribeMessage: vi.fn(
      async (callback: (event: unknown) => void, message: { type: string }) => {
        subscribed.push(message.type);
        if (message.type === 'zellige/layout/subscribe' && layout) callback({ layout, wall: null });
        if (message.type === 'zellige/rooms/subscribe') callback(ROOMS);
        return unsubscribe;
      },
    ),
  } as unknown as HassConnection;
  const callService = vi.fn(async () => {});
  const hass: Hass = {
    connected: true,
    connection,
    callService,
    states: {
      'light.desk': { entity_id: 'light.desk', state: 'on', attributes: { brightness: 128 } },
      'switch.plug': { entity_id: 'switch.plug', state: 'off', attributes: {} },
    },
    formatEntityState: (state) => `word ${state.state}`,
  };
  return { hass, callService, subscribed, unsubscribe };
}

async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 4; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

async function mount(hass: Hass) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass;
  document.body.append(panel);
  await settle(panel);
  return panel;
}

const page = (panel: ZelligePanel) => panel.shadowRoot!.querySelector('zellige-page');
const tiles = (panel: ZelligePanel) =>
  Array.from(panel.shadowRoot!.querySelectorAll<ZelligeTile>('zellige-tile'));

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the preview of the tab', () => {
  it('asks for the screens and the rooms', async () => {
    const { hass, subscribed } = connected(LAYOUT);

    await mount(hass);

    expect(subscribed.sort()).toEqual(['zellige/layout/subscribe', 'zellige/rooms/subscribe']);
  });

  it('draws the first screen it is sent, page by page, read-only', async () => {
    const { hass } = connected(LAYOUT);

    const panel = await mount(hass);

    expect(page(panel)).not.toBeNull();
    expect(
      panel.shadowRoot!.querySelector('zellige-page')!.querySelector('header h1')!.textContent,
    ).toBe('Salon');
    expect(tiles(panel)).toHaveLength(2);
    for (const tile of tiles(panel)) {
      expect(tile.readonly).toBe(true);
      expect(tile.shadowRoot!.querySelector('button')).toBeNull();
    }
  });

  it('draws nothing while it has no screen', async () => {
    const { hass } = connected({ ...LAYOUT, screens: [] });

    const panel = await mount(hass);

    expect(page(panel)).toBeNull();
  });

  it('paints the page with the colours of the screen', async () => {
    const { hass } = connected(LAYOUT);

    const panel = await mount(hass);
    const room = panel.shadowRoot!.querySelector<HTMLElement>('.preview')!;

    expect(room.style.getPropertyValue('--paper')).toBe('#111210');
    expect(room.style.getPropertyValue('--accent')).not.toBe('');
  });

  it('never commands a device, whatever is done to what it draws', async () => {
    const { hass, callService } = connected(LAYOUT);
    const panel = await mount(hass);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const down = (target: Element, type: string) => {
      const event = new Event(type, { bubbles: true, composed: true });
      Object.assign(event, { clientX: 50, clientY: 50, pointerId: 1, button: 0, isPrimary: true });
      target.dispatchEvent(event);
    };

    for (const tile of tiles(panel)) {
      for (const target of [tile, ...Array.from(tile.shadowRoot!.querySelectorAll('*'))]) {
        down(target, 'pointerdown');
        vi.advanceTimersByTime(600);
        down(target, 'pointerup');
        (target as HTMLElement).click?.();
      }
    }

    expect(callService).not.toHaveBeenCalled();
  });

  it('lets go of what it asked for when it leaves the page', async () => {
    const { hass, unsubscribe } = connected(LAYOUT);
    const panel = await mount(hass);

    panel.remove();
    await new Promise((resolve) => setTimeout(resolve));

    expect(unsubscribe).toHaveBeenCalledTimes(2);
  });
});
