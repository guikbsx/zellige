// @vitest-environment happy-dom
// The search of « Add a device » (specs/007-search-dashboards-motion, T010; FR-001 to FR-014 and
// FR-017): the chips, the line of types, the panel of the filters, the lines, what is said when
// nothing is found, the keyboard and the screen reader, on an invented house.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { go } from '../src/route';
import { unplacedCount } from '../src/screen/devices';
import {
  cleanScreenTests,
  click,
  DAY,
  hass,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  state,
  tile,
  titled,
  type,
  view,
  words,
} from './screen-fixtures';
import type { ZelligePanel } from '../src/zellige-panel';

const entity = (
  entity_id: string,
  name: string,
  area_id: string | null,
  extra: Partial<CatalogEntity> = {},
): CatalogEntity => ({
  entity_id,
  name,
  area_id,
  device_id: null,
  device_name: null,
  level: 1,
  why: null,
  added: new Date(Date.now() - 90 * DAY).toISOString(),
  platform: null,
  device_class: null,
  labels: [],
  ...extra,
});

const HOUSE: Catalog = {
  areas: [
    { id: 'bedroom', name: 'Bedroom', floor_id: 'up' },
    { id: 'kitchen', name: 'Kitchen', floor_id: 'down' },
    { id: 'living', name: 'Living room', floor_id: 'down' },
  ],
  floors: [
    { id: 'down', name: 'Downstairs' },
    { id: 'up', name: 'Upstairs' },
  ],
  labels: [{ id: 'mood', name: 'Mood', color: 'amber' }],
  integrations: [{ domain: 'hue', name: 'Hue' }],
  entities: [
    entity('light.desk', 'Desk lamp', 'living', {
      platform: 'hue',
      device_id: 'bridge',
      device_name: 'Hue bridge',
      labels: ['mood'],
    }),
    entity('switch.plug', 'Plug', 'living', { device_class: 'outlet' }),
    entity('light.corner', 'Corner lamp', 'living', {
      added: new Date(Date.now() - 3 * DAY).toISOString(),
    }),
    entity('cover.shutter', 'Shutter', 'living'),
    entity('switch.secret', 'Secret plug', 'living', { why: 'hidden', level: 2 }),
    entity('switch.kettle', 'Kettle', 'kitchen', { device_class: 'outlet', labels: ['mood'] }),
    entity('light.bed', 'Bed lamp', 'bedroom'),
  ],
  sensors: [],
};

const list = (panel: ZelligePanel) => parts(panel).devices;
const all = <T extends Element = HTMLElement>(panel: ZelligePanel, selector: string) =>
  Array.from(list(panel).querySelectorAll<T>(selector));
const lineNames = (panel: ZelligePanel) => all(panel, 'li .name').map(words);
const line = (panel: ZelligePanel, name: string) =>
  all(panel, 'li').find((one) => words(one.querySelector('.name')!) === name)!;
const chipNames = (panel: ZelligePanel) => all(panel, '.chip').map(words);
const types = (panel: ZelligePanel) => all(panel, '.type').map(words);
const headings = (panel: ZelligePanel) => all(panel, 'section > h3').map(words);
const search = (panel: ZelligePanel) =>
  inside<HTMLInputElement>(list(panel), 'input[type="search"]');
const filtersButton = (panel: ZelligePanel) => inside<HTMLButtonElement>(list(panel), '.filters');
const filterPanel = (panel: ZelligePanel) =>
  list(panel).querySelector('zellige-ed-filter-panel')?.shadowRoot ?? null;

async function unfold(panel: ZelligePanel, field: string) {
  const button = inside<HTMLButtonElement>(
    filterPanel(panel)!,
    `[data-field="${field}"] h3 button`,
  );
  if (button.getAttribute('aria-expanded') !== 'true') await click(panel, button);
}

const box = (panel: ZelligePanel, field: string, value: string) =>
  inside<HTMLInputElement>(
    filterPanel(panel)!,
    `[data-field="${field}"] input[data-value="${value}"]`,
  );

const countOf = (panel: ZelligePanel, field: string, value: string) =>
  words(box(panel, field, value).closest('label')!.querySelector('.count')!);

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

describe('when it opens', () => {
  it('has the rooms of the screen checked, and says how many others there are', async () => {
    const panel = await open(salon(), HOUSE);

    expect(words(inside(list(panel), '.where'))).toBe('Screen “Salon”: its room is checked');
    expect(chipNames(panel)).toEqual(['Living room']);
    expect(search(panel).getAttribute('aria-label')).toBe('Search among 6 entities');
    expect(headings(panel)).toEqual(['Living room (4)']);
    expect(words(inside(list(panel), '.others'))).toContain('2 others in other rooms');
  });

  it('has a line of types with their numbers, those that have something', async () => {
    const panel = await open(salon(), HOUSE);

    expect(types(panel)).toEqual(['All 4', 'Lights 2', 'Switches 1', 'Covers 1']);

    await click(panel, inside(list(panel), '.type[data-type="light"]'));

    expect(lineNames(panel)).toEqual(['Éclairage d’angle', 'Desk lamp']);
    expect(inside(list(panel), '.type[data-type="light"]').getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(types(panel)[0]).toBe('All 4');
  });

  it('checks no room for a screen without one, and lists the house', async () => {
    const panel = await open({ ...salon(), area_ids: [] }, HOUSE);

    expect(chipNames(panel)).toEqual([]);
    expect(headings(panel)).toEqual(['Kitchen (1)', 'Living room (4)', 'Bedroom (1)']);
    expect(lineNames(panel)).toContain('Kettle');
    expect(list(panel).querySelector('.others')).toBeNull();
  });
});

describe('the chips', () => {
  it('takes a room off at a touch, and puts it back with « Room of the screen »', async () => {
    const panel = await open(salon(), HOUSE);
    const chip = inside<HTMLButtonElement>(list(panel), '.chip');
    expect(chip.getAttribute('aria-label')).toBe('Remove the filter Living room');

    await click(panel, chip);
    expect(chipNames(panel)).toEqual([]);
    expect(lineNames(panel)).toContain('Bed lamp');

    await click(panel, inside(list(panel), '.back-rooms'));
    expect(chipNames(panel)).toEqual(['Living room']);
  });

  it('clears everything at once', async () => {
    const panel = await open(salon(), HOUSE);

    await click(panel, inside(list(panel), '.clear'));

    expect(chipNames(panel)).toEqual([]);
    expect(lineNames(panel)).toContain('Kettle');
  });
});

describe('typing', () => {
  it('looks in the other rooms too, under « Elsewhere in the house »', async () => {
    const panel = await open(salon(), HOUSE);

    await type(panel, search(panel), 'kettle');

    expect(words(inside(list(panel), '.empty'))).toBe('Nothing in Living room.');
    expect(headings(panel)).toEqual(['Elsewhere in the house (1)']);
    expect(words(line(panel, 'Kettle').querySelector('.sub')!)).toContain('Kitchen');
    expect(list(panel).querySelector('.others')).toBeNull();
  });

  it('offers to filter by what the letters look like, and empties the field', async () => {
    const panel = await open(salon(), HOUSE);

    await type(panel, search(panel), 'kit');
    const offers = all<HTMLButtonElement>(panel, '.proposals button');
    expect(offers.map(words)).toEqual(['Room Kitchen']);

    await click(panel, offers[0]!);

    expect(search(panel).value).toBe('');
    // Both rooms of the floor are checked: one chip says the floor.
    expect(chipNames(panel)).toEqual(['Downstairs']);
    expect(list(panel).querySelector('.proposals')).toBeNull();
  });

  it('is emptied by Escape', async () => {
    const panel = await open(salon(), HOUSE);
    await type(panel, search(panel), 'kettle');

    search(panel).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settle(panel);

    expect(search(panel).value).toBe('');
  });

  it('says when nothing matches, and offers to clear the filter', async () => {
    const panel = await open(salon(), HOUSE);

    await type(panel, search(panel), 'zzzz');

    expect(words(inside(list(panel), '.empty'))).toBe('No line matches the current filters.');
    expect(words(inside(list(panel), '[role="status"]'))).toBe('0 results');
  });
});

describe('the panel of the filters', () => {
  async function opened(house = HOUSE) {
    const panel = await open(salon(), house);
    await click(panel, filtersButton(panel));
    return panel;
  }

  it('takes the place of the list, and says how many results it would show', async () => {
    const panel = await opened();

    expect(filtersButton(panel).getAttribute('aria-expanded')).toBe('true');
    expect(filtersButton(panel).getAttribute('aria-label')).toBe('Filters, 1 in use');
    expect(list(panel).querySelector('li')).toBeNull();
    expect(words(inside(filterPanel(panel)!, '.show-results'))).toBe('Show 4 results');

    await click(panel, inside(filterPanel(panel)!, '.show-results'));

    expect(filterPanel(panel)).toBeNull();
    expect(lineNames(panel)).toHaveLength(4);
  });

  it('has its sections, without those that have nothing to choose', async () => {
    const panel = await opened();

    const titles = Array.from(filterPanel(panel)!.querySelectorAll('h3 button'), (button) =>
      words(button).replace(/ Living room$/, ''),
    );

    expect(titles).toEqual([
      'Rooms',
      'In Zellige',
      'Domains',
      'Device class',
      'Devices',
      'Integrations',
      'Labels',
      'State',
    ]);
  });

  it('checks a floor with all its rooms, in one chip, and half checks it otherwise', async () => {
    const panel = await opened();
    const floor = () => box(panel, 'rooms', 'down');
    expect(floor().indeterminate).toBe(true);

    floor().click();
    await settle(panel);

    expect(floor().checked).toBe(true);
    expect(box(panel, 'rooms', 'kitchen').checked).toBe(true);
    expect(chipNames(panel)).toEqual(['Downstairs']);
  });

  it('puts the rooms without a floor under « No floor », not under the floor above', async () => {
    const panel = await opened({
      ...HOUSE,
      areas: [...HOUSE.areas, { id: 'garden', name: 'Garden', floor_id: null }],
    });

    const rows = Array.from(filterPanel(panel)!.querySelectorAll('[data-field="rooms"] ul > li'));
    expect(rows.map((row) => words(row))).toEqual([
      expect.stringContaining('Downstairs'),
      expect.stringContaining('Kitchen'),
      expect.stringContaining('Living room'),
      expect.stringContaining('Upstairs'),
      expect.stringContaining('Bedroom'),
      'No floor',
      expect.stringContaining('Garden'),
      expect.stringContaining('No room'),
    ]);
  });

  it('gives each choice the number of lines it would give, and greys what gives none', async () => {
    const panel = await opened();
    await unfold(panel, 'labels');

    expect(countOf(panel, 'labels', 'mood')).toBe('1');
    expect(box(panel, 'rooms', 'bedroom').disabled).toBe(false);
    box(panel, 'labels', 'mood').click();
    await settle(panel);

    expect(countOf(panel, 'rooms', 'bedroom')).toBe('0');
    expect(box(panel, 'rooms', 'bedroom').disabled).toBe(true);
    expect(chipNames(panel)).toEqual(['Living room', 'Mood']);
    expect(words(inside(filterPanel(panel)!, '.show-results'))).toBe('Show 1 result');
  });

  it('brings a hidden entity only when « Hidden » is checked', async () => {
    const panel = await opened();
    await unfold(panel, 'states');

    box(panel, 'states', 'hidden').click();
    await settle(panel);
    await click(panel, filtersButton(panel));

    expect(lineNames(panel)).toEqual(['Secret plug']);
  });

  it('is emptied by « Clear », and closed by Escape, the focus back on its button', async () => {
    const panel = await opened();

    await click(panel, inside(filterPanel(panel)!, '.reset'));
    expect(chipNames(panel)).toEqual([]);

    box(panel, 'rooms', 'kitchen').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settle(panel);

    expect(filterPanel(panel)).toBeNull();
    expect((list(panel) as ShadowRoot).activeElement).toBe(filtersButton(panel));
  });

  it('names integrations and classes as Home Assistant does, in the language of the person', async () => {
    const asked: Array<[string, unknown]> = [];
    const panel = await open(salon(), HOUSE);
    const zellige = homeAssistantLocalize('en');
    panel.hass = hass({
      language: 'en',
      loadBackendTranslation: async (category: string, integrations?: string | string[]) => {
        asked.push([category, integrations]);
        if (category === 'title') {
          return (key) => (key === 'component.hue.title' ? 'Hue lights' : '');
        }
        if (category === 'entity_component') {
          return (key) => (key === 'component.switch.entity_component.outlet.name' ? 'Outlet' : '');
        }
        return zellige;
      },
    });
    await settle(panel);
    await click(panel, filtersButton(panel));
    await unfold(panel, 'classes');
    await unfold(panel, 'integrations');

    expect(asked).toContainEqual(['title', ['hue']]);
    expect(asked).toContainEqual(['entity_component', ['switch']]);
    expect(words(box(panel, 'classes', 'outlet').closest('label')!)).toContain('Outlet');
    expect(words(box(panel, 'integrations', 'hue').closest('label')!)).toContain('Hue lights');
  });
});

describe('a line', () => {
  it('has its device, « New » and the state Home Assistant words', async () => {
    const panel = await open(salon(), HOUSE);
    panel.hass = hass({
      states: {
        ...panel.hass!.states,
        'light.corner': state('light.corner', 'Corner lamp', 'unavailable'),
      },
      formatEntityState: (one) => `is ${one.state}`,
    });
    await settle(panel);

    const corner = line(panel, 'Corner lamp');
    expect(words(corner.querySelector('.badge')!)).toBe('New');
    expect(words(corner.querySelector('.state')!)).toBe('Unavailable');
    const desk = line(panel, 'Desk lamp');
    expect(words(desk.querySelector('.sub')!)).toContain('Hue bridge');
    expect(words(desk.querySelector('.state')!)).toBe('is on');
  });

  it('shows the tile of one already on the page', async () => {
    const panel = await open(salon(), HOUSE);

    await click(panel, line(panel, 'Desk lamp').querySelector('button.row'));

    expect(titled(panel)).toBe('Desk lamp');
    expect(server.writes).toEqual([]);
  });

  it('shows one that is on another page of the screen, never adds it twice', async () => {
    const panel = await open(salon(), HOUSE);
    const shutter = line(panel, 'Shutter');
    expect(words(shutter.querySelector('.sub')!)).toContain('on the page Salon 2');

    const show = shutter.querySelector<HTMLButtonElement>('button.show')!;
    expect(show.getAttribute('aria-label')).toBe('Show Shutter');
    await click(panel, show);

    expect(titled(panel)).toBe('Shutter');
    expect(server.writes).toEqual([]);
  });

  it('adds one that has no tile', async () => {
    const panel = await open(salon(), HOUSE);

    await click(panel, inside(list(panel), 'button[aria-label="Add Éclairage d’angle"]'));

    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toContain('light.corner');
  });
});

describe('the filters of an open screen (FR-014)', () => {
  it('stay through the settings of a tile and those of the screen', async () => {
    const panel = await open(salon(), HOUSE);
    await click(panel, inside(list(panel), '.clear'));
    await type(panel, search(panel), 'lamp');

    go(view(panel), { view: 'screen-settings', id: 'salon' });
    await settle(panel);
    go(view(panel), { view: 'screen', id: 'salon' });
    await settle(panel);

    expect(chipNames(panel)).toEqual([]);
    expect(search(panel).value).toBe('lamp');
  });

  it('start again from the rooms of the screen once it is opened again', async () => {
    const panel = await open(salon(), HOUSE);
    await click(panel, inside(list(panel), '.clear'));

    go(view(panel), { view: 'list' });
    await settle(panel);
    go(view(panel), { view: 'screen', id: 'salon' });
    await settle(panel);

    expect(chipNames(panel)).toEqual(['Living room']);
  });
});

it('keeps up with a house of 300 entities', async () => {
  const many = Array.from({ length: 300 }, (_, at) =>
    entity(`light.n${at}`, `Lamp ${at}`, 'living'),
  );
  const panel = await open(salon([[tile('light.n0', 0, 0, 'small')]]), {
    ...HOUSE,
    entities: many,
  });
  vi.useRealTimers();

  await type(panel, search(panel), 'lamp 29');

  expect(lineNames(panel).length).toBeGreaterThan(0);
});

describe('sensors and detectors (specs/008, FR-030)', () => {
  const many = Array.from({ length: 500 }, (_, at) =>
    entity(`sensor.probe_${at}`, `Probe ${at}`, 'living', { level: 2, why: 'hand' }),
  );
  const flooded: Catalog = {
    ...HOUSE,
    entities: [
      ...HOUSE.entities,
      ...many,
      entity('binary_sensor.window', 'Window', 'living', { level: 2, why: 'hand' }),
      entity('counter.coffees', 'Coffees', 'living', { level: 2, why: 'hand' }),
      entity('update.firmware', 'Firmware', 'living', { level: 2, why: 'config' }),
    ],
  };
  const folded = (panel: ZelligePanel) => inside<HTMLButtonElement>(list(panel), '.readings');

  it('are folded in their room, and counted', async () => {
    const panel = await open(salon(), flooded);

    expect(headings(panel)).toEqual(['Living room (507)']);
    expect(all(panel, 'li')).toHaveLength(6);
    expect(words(folded(panel))).toBe('Sensors and detectors (501)');
    expect(folded(panel).getAttribute('aria-expanded')).toBe('false');
    expect(types(panel)).toEqual(
      expect.arrayContaining(['Sensors 500', 'Detectors 1', 'Counters 1', 'Updates 1']),
    );
  });

  it('open at a touch, a chunk at a time, and fold again', async () => {
    const panel = await open(salon(), flooded);

    await click(panel, folded(panel));
    expect(folded(panel).getAttribute('aria-expanded')).toBe('true');
    expect(all(panel, 'li').length).toBeGreaterThan(6);
    expect(all(panel, 'li').length).toBeLessThan(200);
    expect(list(panel).querySelector('.more.next')).not.toBeNull();

    await click(panel, folded(panel));
    expect(all(panel, 'li')).toHaveLength(6);
    expect(list(panel).querySelector('.more.next')).toBeNull();
  });

  it('come unfolded when looked for, by typing or by their kind', async () => {
    const panel = await open(salon(), flooded);

    await type(panel, search(panel), 'probe 49');
    expect(lineNames(panel)).toContain('Probe 49');
    expect(list(panel).querySelector('.readings')).toBeNull();

    await type(panel, search(panel), '');
    await click(panel, inside(list(panel), '.type[data-type="binary_sensor"]'));
    expect(lineNames(panel)).toEqual(['Window']);
  });
});

describe('the devices left to place', () => {
  it('are not the sensors, detectors, counters or updates', () => {
    const catalog: Catalog = {
      ...HOUSE,
      entities: ['sensor.a', 'binary_sensor.b', 'counter.c', 'update.d', 'light.e'].map((id) =>
        entity(id, id, 'living', id === 'light.e' ? {} : { level: 2, why: 'hand' }),
      ),
    };

    expect(unplacedCount({ ...salon(), pages: [] }, catalog)).toBe(1);
  });
});
