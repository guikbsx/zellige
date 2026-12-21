// @vitest-environment happy-dom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';

import type { ZelligeTile } from '../src/tile';
import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, states, tile } from './fake';

const screen = (id: string, name: string, extra: Partial<Screen> = {}): Screen => ({
  id,
  name,
  area_id: id,
  mode: 'light',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [
    {
      tiles: [
        tile('light.ceiling', { size: 'large' }),
        tile('switch.fan', { col: 2, row: 1, size: 'medium' }),
      ],
    },
    { tiles: [tile('light.second_page')] },
  ],
  ...extra,
});

const layout = (...screens: Screen[]): Layout => ({
  screens,
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

const rooms: Rooms = {
  areas: [],
  lights: [{ entity_id: 'light.ceiling', area_id: 'living' }],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

/** Home Assistant, with the two feeds of Zellige to write into. */
function home(extra: Hass = {}) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const unsubscribe = vi.fn();
  const fake = fakeHass(states(entity('light.ceiling', 'on'), entity('switch.fan', 'off')), {
    language: 'en',
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return unsubscribe;
      },
    },
    ...extra,
  });
  const send = (document: Layout) =>
    feeds['zellige/layout/subscribe']!({ layout: document, wall: 'abc' });
  return { ...fake, feeds, send, unsubscribe };
}

async function settle(wall: ZelligeWall) {
  await new Promise((resolve) => setTimeout(resolve));
  await wall.updateComplete;
}

async function mount(hass?: Hass) {
  const wall = new ZelligeWall();
  if (hass) wall.hass = hass;
  document.body.append(wall);
  await settle(wall);
  const root = wall.shadowRoot!;
  const read = (selector: string) => root.querySelector(selector)?.textContent?.trim();
  const tiles = () => Array.from(root.querySelectorAll<ZelligeTile>('zellige-tile'));
  return { wall, root, read, tiles };
}

beforeEach(() => {
  localStorage.clear();
  // A panel shows the screen it was given; the tests of the choice are in choice.test.ts.
  localStorage.setItem('zellige.wall.screen', 'living');
});
afterEach(() => document.body.replaceChildren());

describe('zellige-wall', () => {
  it('waits for hass, then subscribes and draws the first screen', async () => {
    const { wall, read, tiles } = await mount();
    expect(tiles()).toHaveLength(0);
    const { hass, send, feeds } = home();

    wall.hass = hass;
    await settle(wall);
    send(layout(screen('living', 'Living room'), screen('kitchen', 'Kitchen')));
    feeds['zellige/rooms/subscribe']!(rooms);
    await settle(wall);

    expect(read('h1')).toBe('Living room');
    expect(read('.state')).toBe('1 light on');
    expect(read('.clock')).toMatch(/\d/);
    // The second page is drawn too, out of sight.
    expect(tiles().map((element) => element.getAttribute('style'))).toEqual([
      'grid-column:1 / span 2;grid-row:1 / span 2',
      'grid-column:3 / span 2;grid-row:2 / span 1',
      'grid-column:1 / span 1;grid-row:1 / span 1',
    ]);
  });

  it('shows the screen this panel remembers', async () => {
    const { hass, send } = home();
    localStorage.setItem('zellige.wall.screen', 'kitchen');
    const { wall, read } = await mount(hass);

    send(layout(screen('living', 'Living room'), screen('kitchen', 'Kitchen')));
    await settle(wall);

    expect(read('h1')).toBe('Kitchen');
  });

  it('says when no screen exists yet, in the language of the account', async () => {
    const { hass, send } = home({
      loadBackendTranslation: async () => (key) =>
        key.endsWith('wall_no_screen') ? "Aucun écran n'a encore été créé." : '',
    });
    const { wall, read, tiles } = await mount(hass);

    send(layout());
    await settle(wall);

    expect(read('.waiting')).toBe("Aucun écran n'a encore été créé.");
    expect(tiles()).toHaveLength(0);
  });

  it('follows a screen that changes, and the devices', async () => {
    const { hass, send } = home();
    const { wall, tiles } = await mount(hass);
    send(layout(screen('living', 'Living room')));
    await settle(wall);

    wall.hass = { ...hass, states: states(entity('light.ceiling', 'off')) };
    await settle(wall);
    expect(tiles()[0]!.shadowRoot!.querySelector('.word')!.textContent).toBe('word off');

    send(layout(screen('living', 'Living room', { pages: [{ tiles: [tile('switch.fan')] }] })));
    await settle(wall);
    expect(tiles()).toHaveLength(1);
  });

  it('takes the mode of the screen and the colour of the installation', async () => {
    const { hass, send } = home({ themes: { darkMode: false } });
    const { wall } = await mount(hass);

    send({
      ...layout(screen('living', 'Living room', { mode: 'dark' })),
      settings: { color: '#3366FF', icons: 'zellige' },
    });
    await settle(wall);

    expect(wall.hasAttribute('dark')).toBe(true);
    expect(wall.style.getPropertyValue('--accent')).toBe('#3366FF');
    expect(wall.style.getPropertyValue('--paper')).toBe('#111210');
    expect(document.documentElement.lang).toBe('en');
  });

  it('is scaled to the room it is given', async () => {
    const { hass, send } = home();
    const { wall, root } = await mount(hass);
    send(layout(screen('living', 'Living room')));
    wall.getBoundingClientRect = () => ({ width: 1280, height: 720 }) as DOMRect;

    window.dispatchEvent(new Event('resize'));
    await settle(wall);

    expect(root.querySelector<HTMLElement>('.stage')!.style.transform).toBe('scale(1.5)');
  });

  it('lets go of Home Assistant when it leaves the page', async () => {
    const { hass, unsubscribe } = home();
    const { wall } = await mount(hass);

    wall.remove();
    await new Promise((resolve) => setTimeout(resolve));

    expect(unsubscribe).toHaveBeenCalledTimes(2);
  });

  it('is defined once, even when the file is loaded again', async () => {
    expect(customElements.get('zellige-wall')).toBe(ZelligeWall);
    vi.resetModules();

    await expect(import('../src/zellige-wall')).resolves.toBeDefined();
  });
});
