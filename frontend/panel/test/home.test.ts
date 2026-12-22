// @vitest-environment happy-dom
// The tab « Home » (tasks.md, T109 and T113; FR-035, FR-037, FR-038; US4; mockup ED-9): the
// list « Rooms and scenes » in three sections, rooms of two sizes, a room without a screen that
// cannot be placed, a full page that refuses, the weather of the header, a change made
// elsewhere, and what « Turn everything off » turns off.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Tile } from '@zellige/shared/layout';

import {
  acceptHomeSaves,
  AREAS,
  home,
  houseOf,
  lastHomeWrite,
  list,
  openHome,
  room,
  rowNames,
  settings,
} from './home-fixtures';
import {
  cleanScreenTests,
  click,
  entity,
  hit,
  inside,
  open,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  tile,
  view,
  words,
} from './screen-fixtures';

let restore = () => {};

beforeEach(() => {
  resetScreenTests();
  restore = acceptHomeSaves();
});

afterEach(() => {
  restore();
  cleanScreenTests();
});

const rowOf = (panel: Parameters<typeof list>[0], name: string) =>
  Array.from(list(panel).querySelectorAll('li')).find(
    (one) => one.querySelector('.name')!.textContent!.trim() === name,
  )!;

describe('the list « Rooms and scenes »', () => {
  it('has its three sections, and the room of this panel apart', async () => {
    const panel = await openHome();

    expect(words(inside(list(panel), 'h2'))).toBe('Rooms and scenes');
    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine', 'Evening']);
    expect(rowNames(panel, 'Hidden on this screen')).toEqual(['Salon']);
    expect(words(rowOf(panel, 'Salon'))).toContain('This panel’s room');
    expect(rowNames(panel, 'Not placed yet')).toEqual(['Chambre', 'Garage']);
  });

  it('says what each tile is and its size', async () => {
    const panel = await openHome();

    expect(words(rowOf(panel, 'Cuisine'))).toContain('Room');
    expect(words(rowOf(panel, 'Cuisine'))).toContain('Medium');
    expect(words(rowOf(panel, 'Evening'))).toContain('Scene');
    expect(words(rowOf(panel, 'Evening'))).toContain('Small');
  });

  it('shows the page of the house, not the screen: the devices of the room are not offered', async () => {
    const panel = await openHome();

    expect(parts(panel).root.querySelector('zellige-ed-devices')!.hasAttribute('hidden')).toBe(
      true,
    );
    expect(words(list(panel))).not.toContain('Desk lamp');
  });

  it('mentions that a cell of a room opens the page of that room', async () => {
    const panel = await openHome();

    expect(words(settings(panel))).toContain('A room cell opens the page of that room.');
  });

  it('offers a room small or medium, and no larger', async () => {
    const panel = await openHome();

    await click(panel, inside(rowOf(panel, 'Cuisine'), '.row'));

    const radios = Array.from(parts(panel).picker()!.querySelectorAll<HTMLInputElement>('input'));
    expect(radios).toHaveLength(2);
    expect(radios.map((radio) => radio.disabled)).toEqual([false, false]);
  });

  it('places a room that has a screen on the first free place, and writes the shared page', async () => {
    const panel = await openHome();

    await click(panel, inside(rowOf(panel, 'Chambre'), '.plus'));

    const written = lastHomeWrite();
    expect(written.base_rev).toBe(1);
    expect(written.home.tiles).toHaveLength(4);
    expect(written.home.tiles.at(-1)).toMatchObject({
      kind: 'screen',
      screen_id: 'chambre',
      size: 'medium',
    });
    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine', 'Evening', 'Chambre']);
    expect(rowNames(panel, 'Not placed yet')).toEqual(['Garage']);
    expect(server.writes.filter((write) => write.type === 'zellige/screens/save')).toEqual([]);
  });

  it('marks a room without a screen « No screen », cannot place it, and leads to its creation', async () => {
    const panel = await openHome();
    const garage = rowOf(panel, 'Garage');

    expect(words(garage)).toContain('No screen');
    expect(garage.querySelector('.plus')).toBeNull();
    await click(panel, inside(garage, '.create'));

    expect(words(garage)).toContain('Create its screen');
    expect(view(panel).localName).toBe('zellige-ed-create');
    expect(server.writes).toEqual([]);
  });

  it('refuses a room when the page has no place left, and says what to do', async () => {
    const full = Array.from({ length: 12 }, (_, at) =>
      tile(`scene.s${at}`, at % 4, Math.floor(at / 4), 'small'),
    );
    const panel = await openHome(houseOf(home(full)));

    await click(panel, inside(rowOf(panel, 'Chambre'), '.plus'));

    expect(server.writes).toEqual([]);
    expect(words(list(panel))).toContain(
      'The Home page is full. Remove a tile or make one smaller to add Chambre.',
    );
    expect(rowNames(panel, 'Not placed yet')).toEqual(['Chambre', 'Cuisine', 'Garage', 'Salon']);
  });

  it('takes a tile off the page without deleting the room: it goes back among those not placed', async () => {
    const panel = await openHome();
    await click(panel, inside(rowOf(panel, 'Cuisine'), '.row'));

    await click(panel, inside(parts(panel).tile, '.remove'));

    expect(lastHomeWrite().home.tiles.map((one: Tile) => one.screen_id ?? one.entity_id)).toEqual([
      'salon',
      'scene.evening',
    ]);
    expect(rowNames(panel, 'Not placed yet')).toEqual(['Chambre', 'Cuisine', 'Garage']);
  });

  it('never asks a device for anything', async () => {
    const panel = await openHome();

    await click(panel, inside(rowOf(panel, 'Chambre'), '.plus'));
    await click(panel, inside(rowOf(panel, 'Evening'), '.row'));

    expect(server.callService).not.toHaveBeenCalled();
  });
});

describe('the choice « Scene or action »', () => {
  const CHOICES = {
    ...AREAS,
    entities: [
      ...AREAS.entities,
      entity('scene.movie', 'Movie night', 'living'),
      entity('script.tidy', 'Tidy up', 'kitchen'),
    ],
  };
  const picker = (panel: Parameters<typeof list>[0]) =>
    inside(parts(panel).root, 'zellige-ed-scene-action').shadowRoot!;
  const plus = (panel: Parameters<typeof list>[0], name: string) =>
    picker(panel).querySelector<HTMLButtonElement>(`.plus[aria-label="Add ${name}"]`)!;
  const open = async (layout = houseOf()) => {
    const panel = await openHome(layout, CHOICES);
    await click(panel, inside(list(panel), '[data-picker="scene"]'));
    return panel;
  };

  it('is the button at the bottom of the list, and opens the same window as elsewhere', async () => {
    const panel = await open();

    expect(words(inside(list(panel), '[data-picker="scene"]'))).toBe('Scene or action');
    expect(words(inside(picker(panel), 'h2'))).toBe('Scene or action');
    expect(parts(panel).root.querySelector('zellige-ed-device-picker')).toBeNull();
  });

  it('puts a scene on the shared page, small, and keeps the window open for the next one', async () => {
    const panel = await open();

    await click(panel, plus(panel, 'Movie night'));

    const written = lastHomeWrite();
    expect(written.home.tiles.at(-1)).toMatchObject({
      kind: 'entity',
      entity_id: 'scene.movie',
      size: 'small',
    });
    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine', 'Evening', 'Movie night']);
    expect(picker(panel)).toBeTruthy();
    expect(server.writes.filter((write) => write.type === 'zellige/screens/save')).toEqual([]);
  });

  it('marks what is already on the page, « Already on Home »', async () => {
    const panel = await open();

    expect(words(picker(panel))).toContain('Already on Home');
    expect(plus(panel, 'Evening')).toBeNull();
  });

  it('offers « All lights off » with the actions, once, and never a Salon page for it', async () => {
    const panel = await open();
    const actions = Array.from(
      picker(panel).querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ).find((one) => one.textContent!.trim() === 'Actions')!;
    await click(panel, actions);

    await click(panel, plus(panel, 'All lights off'));

    expect(lastHomeWrite().home.tiles.at(-1)).toMatchObject({ kind: 'lights_off', size: 'small' });
    expect(plus(panel, 'All lights off')).toBeNull();
    expect(words(picker(panel))).toContain('Already on Home');
  });

  it('writes the own page of the screen, not the shared one, when the screen has its own', async () => {
    const own = home([room('cuisine', 0, 0)]);
    const panel = await open(houseOf(undefined, { home: own }));

    await click(panel, plus(panel, 'Movie night'));

    expect(server.writes.filter((write) => write.type === 'zellige/home/save')).toEqual([]);
    const written = server.writes.find((write) => write.type === 'zellige/screens/save')!;
    expect((written.screen as { home: { tiles: Tile[] } }).home.tiles).toHaveLength(2);
  });

  it('closes on a full page and says why in the list, writing nothing', async () => {
    const full = Array.from({ length: 12 }, (_, at) =>
      tile(`scene.s${at}`, at % 4, Math.floor(at / 4), 'small'),
    );
    const panel = await open(houseOf(home(full)));

    await click(panel, plus(panel, 'Movie night'));

    expect(server.writes).toEqual([]);
    expect(parts(panel).root.querySelector('zellige-ed-scene-action')).toBeNull();
    expect(words(list(panel))).toContain(
      'The Home page is full. Remove a tile or make one smaller to add Movie night.',
    );
    expect(parts(panel).root.querySelector('zellige-ed-page-full')).toBeNull();
  });

  it('never commands a device', async () => {
    const panel = await open();

    await click(panel, plus(panel, 'Movie night'));

    expect(server.callService).not.toHaveBeenCalled();
  });
});

describe('the weather of the header', () => {
  it('is chosen among those of the house, the first being taken when none is chosen', async () => {
    const panel = await openHome();
    const select = inside<HTMLSelectElement>(settings(panel), 'select');

    expect(Array.from(select.options).map((option) => words(option))).toEqual([
      'Home weather',
      'Cabin weather',
    ]);
    expect(select.value).toBe('weather.home');

    select.value = 'weather.cabin';
    select.dispatchEvent(new Event('change'));
    await settle(panel);

    expect(lastHomeWrite().home.weather).toBe('weather.cabin');
  });
});

describe('a change made elsewhere', () => {
  it('is said on the shared page, which can be loaded again', async () => {
    const panel = await openHome();
    server.setLayout({ ...server.layout, home: { ...home([room('cuisine', 0, 0)]), rev: 2 } });
    await settle(panel);

    expect(words(settings(panel))).toContain('The shared Home page was changed elsewhere.');
    await click(panel, inside(settings(panel), '.reload'));

    expect(settings(panel).querySelector('[role="alert"]')).toBeNull();
    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine']);
  });

  it('is told too on a gesture that the server refused', async () => {
    const panel = await openHome();
    server.layout = { ...server.layout, home: { ...server.layout.home, rev: 5 } };

    await click(panel, inside(rowOf(panel, 'Chambre'), '.plus'));

    expect(words(settings(panel))).toContain('The shared Home page was changed elsewhere.');
  });
});

describe('« Turn everything off » (FR-035)', () => {
  const lightsOff: Tile = { col: 0, row: 2, size: 'small', kind: 'lights_off' };

  it('says on the page Home that it turns off every light of the house', async () => {
    const panel = await openHome(houseOf(home([lightsOff])));

    await click(panel, inside(rowOf(panel, 'All lights off'), '.row'));

    expect(words(parts(panel).tile)).toContain('Turns off every light of the house.');
  });

  it('says on a page of the room that it turns off the lights of the room', async () => {
    const panel = await open(salon([[lightsOff]]));

    await click(panel, hit(panel, 0));

    expect(words(parts(panel).tile)).toContain('Turns off the lights of this room.');
    expect(words(parts(panel).tile)).not.toContain('of the house');
  });
});
