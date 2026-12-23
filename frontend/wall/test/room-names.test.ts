// @vitest-environment happy-dom
// Which names lose their room on the wall (specs/005, FR-004): those Home Assistant gives to
// devices of the room of the page, never those chosen in the editor, never on « Maison ».
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Rooms, Tile } from '@zellige/shared/layout';

import { entity, tile } from './fake';
import { layout, mountWall } from './mount';

const CEILING = entity('light.ceiling', 'on', {
  friendly_name: 'Living room ceiling',
  supported_color_modes: ['brightness'],
  brightness: 153,
});
const DESK = entity('light.desk', 'off', { friendly_name: 'Living room desk' });
const HALL = entity('light.hall', 'off', { friendly_name: 'Lamp by the living room' });

const ROOMS: Rooms = {
  areas: [{ id: 'living', name: 'Living room' }],
  lights: [],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

const TILES: Tile[] = [
  tile('light.ceiling', { size: 'large' }),
  tile('light.desk', { col: 2, name: 'Living room desk' }),
  tile('light.hall', { col: 3 }),
];

async function mount(tiles = TILES) {
  const wall = await mountWall([CEILING, DESK, HALL], tiles, {
    formatEntityName: (state, name) =>
      name[0]!.type === 'area'
        ? state.entity_id === 'light.hall'
          ? 'Hall'
          : 'Living room'
        : (state.attributes.friendly_name as string),
  });
  const rooms = async () => {
    wall.feeds['zellige/rooms/subscribe']!(ROOMS);
    await wall.settle();
  };
  await rooms();
  const names = async () =>
    Promise.all(tiles.map(async (_, at) => (await wall.part(at, '.name')).textContent));
  return { ...wall, names };
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the names on the page of a room', () => {
  it('leave the room out, but for a chosen name and a device of another room', async () => {
    const wall = await mount();

    expect(await wall.names()).toEqual(['Ceiling', 'Living room desk', 'Lamp by the living room']);
    expect((await wall.part(0, '.main')).getAttribute('aria-label')).toBe('Ceiling, word on, 60 %');
  });

  it('stay whole on a screen of several rooms (specs/006, FR-011)', async () => {
    const wall = await mount();
    const document_ = layout([tile('light.ceiling')]);
    document_.screens[0]!.name = 'Downstairs';
    document_.screens[0]!.area_ids = ['living', 'kitchen'];
    await wall.send(document_);

    expect(wall.wall.shadowRoot!.querySelector('h1')!.textContent).toBe('Downstairs');
    expect((await wall.part(0, '.name')).textContent).toBe('Living room ceiling');
  });

  it('are the titles of the full screens too', async () => {
    const wall = await mount();

    await wall.hold(0);

    expect(wall.read('h1')).toBe('Ceiling');
  });
});
