// @vitest-environment happy-dom
// The choice « Devices from other rooms » (tasks.md, T136; FR-030, FR-032, FR-034; mockup
// ED-12): the devices of levels 1 and 2 with their room, never those of level 3, never a domain
// that has no tile, and a device that is already placed: the editor says so and offers to show it.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Tile } from '@zellige/shared/layout';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';
import { homeAssistantLocalize } from '../../shared/test/localize';

import type { ZelligeEdDevicePicker } from '../src/pickers/device';
import '../src/pickers/device';
import { screenOf } from './fake-zellige';
import {
  CATALOG,
  cleanScreenTests,
  click,
  entity,
  inside,
  lastWrite,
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

const level = (base: CatalogEntity, extra: Partial<CatalogEntity>): CatalogEntity => ({
  ...base,
  ...extra,
});

const HOUSE: Catalog = {
  areas: CATALOG.areas,
  entities: [
    ...CATALOG.entities,
    // Found by hand: a hidden one, and one of the configuration category.
    level(entity('switch.pump', 'Pump', 'kitchen'), { level: 2, why: 'hidden' }),
    level(entity('light.strip', 'Led strip', 'living'), { level: 2, why: 'config' }),
    entity('lock.gate', 'Gate', null),
    entity('button.bell', 'Bell', 'kitchen'),
    // Never: a domain with no tile, a scene or a script (they have their own choice), level 3.
    entity('sensor.temperature', 'Temperature', 'living'),
    entity('person.alix', 'Alix', null),
    entity('scene.evening', 'Evening', 'living'),
    entity('script.tidy', 'Tidy up', 'kitchen'),
    level(entity('light.diagnostic', 'Diagnostic lamp', 'living'), { level: 3 as never }),
  ],
  floors: [],
  labels: [],
  integrations: [],
  sensors: [],
};

async function mount(given: Partial<ZelligeEdDevicePicker> = {}) {
  const picker = document.createElement('zellige-ed-device-picker') as ZelligeEdDevicePicker;
  Object.assign(picker, {
    hass: server.hass({ states: {} }),
    localize: homeAssistantLocalize('en'),
    catalog: HOUSE,
    pages: [[], []] as Tile[][],
    labels: ['Salon 1', 'Salon 2'],
    ...given,
  });
  document.body.append(picker);
  await picker.updateComplete;
  return picker;
}

const root = (picker: ZelligeEdDevicePicker) => picker.shadowRoot!;
const rowsOf = (picker: ZelligeEdDevicePicker) =>
  Array.from(root(picker).querySelectorAll<HTMLElement>('li'));
const namesOf = (picker: ZelligeEdDevicePicker) =>
  rowsOf(picker).map((row) => row.querySelector('.name')!.textContent!.trim());

async function search(picker: ZelligeEdDevicePicker, query: string) {
  const field = root(picker).querySelector<HTMLInputElement>('input[type="search"]')!;
  field.value = query;
  field.dispatchEvent(new Event('input'));
  await picker.updateComplete;
}

function heard(picker: ZelligeEdDevicePicker, type: string) {
  const details: unknown[] = [];
  picker.addEventListener(type, (event) => details.push((event as CustomEvent).detail));
  return details;
}

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

describe('what is offered', () => {
  it('is the devices of levels 1 and 2, whatever their room, sorted by name', async () => {
    const picker = await mount();

    expect(namesOf(picker)).toEqual([
      'Bell',
      'Desk lamp',
      'Éclairage d’angle',
      'Gate',
      'Kitchen light',
      'Led strip',
      'Plug',
      'Pump',
      'Shutter',
    ]);
  });

  it('says what each one is, and in which room', async () => {
    const picker = await mount();
    const row = (name: string) => rowsOf(picker)[namesOf(picker).indexOf(name)]!;

    expect(words(row('Desk lamp'))).toContain('Light · Living room');
    expect(words(row('Pump'))).toContain('Plug · Kitchen');
    expect(words(row('Bell'))).toContain('Button · Kitchen');
    // A device that has no room says nothing of one.
    expect(words(row('Gate'))).toContain('Lock');
    expect(words(row('Gate'))).not.toContain('·');
  });

  it('never offers the devices of level 3', async () => {
    const picker = await mount();

    expect(namesOf(picker)).not.toContain('Diagnostic lamp');
    await search(picker, 'diagnostic');
    expect(namesOf(picker)).toEqual([]);
  });

  it('never offers a domain that has no tile, nor a scene or a script', async () => {
    const picker = await mount();

    for (const name of ['Temperature', 'Alix', 'Evening', 'Tidy up']) {
      expect(namesOf(picker)).not.toContain(name);
    }
  });

  it('finds the hidden devices and those of the configuration category', async () => {
    const picker = await mount();

    await search(picker, 'pump');
    expect(namesOf(picker)).toEqual(['Pump']);
    await search(picker, 'strip');
    expect(namesOf(picker)).toEqual(['Led strip']);
  });

  it('names a device as Home Assistant does when it knows its state', async () => {
    const picker = await mount({
      hass: server.hass({
        states: {
          'light.desk': {
            entity_id: 'light.desk',
            state: 'on',
            attributes: { friendly_name: 'Bureau lamp' },
          },
        },
      }),
    });

    expect(namesOf(picker)).toContain('Bureau lamp');
    expect(namesOf(picker)).not.toContain('Desk lamp');
  });
});

describe('the search', () => {
  it('finds by name, by room, by domain and by identifier, without capitals or accents', async () => {
    const picker = await mount();

    await search(picker, 'ECLAIRAGE');
    expect(namesOf(picker)).toEqual(['Éclairage d’angle']);
    await search(picker, 'kitchen');
    expect(namesOf(picker)).toEqual(['Bell', 'Kitchen light', 'Pump']);
    await search(picker, 'lock');
    expect(namesOf(picker)).toEqual(['Gate']);
    await search(picker, 'switch.plug');
    expect(namesOf(picker)).toEqual(['Plug']);
  });

  it('says so when nothing matches', async () => {
    const picker = await mount();

    await search(picker, 'zzzz');

    expect(namesOf(picker)).toEqual([]);
    expect(words(root(picker))).toContain('No device matches.');
  });

  it('cuts a long list in pieces of fifty', async () => {
    const many = Array.from({ length: 60 }, (_, at) =>
      entity(`switch.s${String(at).padStart(2, '0')}`, `Plug ${String(at).padStart(2, '0')}`, null),
    );
    const picker = await mount({
      catalog: { areas: [], entities: many, floors: [], labels: [], integrations: [], sensors: [] },
    });

    expect(rowsOf(picker)).toHaveLength(50);
    Array.from(root(picker).querySelectorAll('button'))
      .find((one) => one.textContent!.includes('Show 10 more'))!
      .click();
    await picker.updateComplete;

    expect(rowsOf(picker)).toHaveLength(60);
  });
});

describe('what is asked', () => {
  it('adds a device with « + », naming it', async () => {
    const picker = await mount();
    const added = heard(picker, 'zellige-ed-add');

    const plus = rowsOf(picker)[0]!.querySelector<HTMLButtonElement>('.plus')!;
    expect(plus.getAttribute('aria-label')).toBe('Add Bell');
    plus.click();

    expect(added).toEqual([{ entityId: 'button.bell' }]);
  });

  it('says that a device is already placed, on which page, and offers to show it', async () => {
    const picker = await mount({ pages: [[], [tile('light.desk', 2, 1, 'small')]] });
    const picked = heard(picker, 'zellige-ed-pick');
    const closed = heard(picker, 'zellige-ed-picker-close');
    const row = rowsOf(picker)[1]!;

    expect(words(row)).toContain('Already on Salon 2');
    expect(row.querySelector('.plus')).toBeNull();
    row.querySelector<HTMLButtonElement>('.show')!.click();

    expect(picked).toEqual([{ page: 1, index: 0 }]);
    expect(closed).toHaveLength(1);
  });

  it('closes by its button and by Escape', async () => {
    const picker = await mount();
    const closed = heard(picker, 'zellige-ed-picker-close');

    root(picker).querySelector<HTMLButtonElement>('.close')!.click();
    root(picker)
      .querySelector('[role="dialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(closed).toHaveLength(2);
  });

  it('is in French when Home Assistant speaks French', async () => {
    const picker = await mount({ localize: homeAssistantLocalize('fr') });

    expect(root(picker).querySelector('h2')!.textContent).toContain("Appareils d'autres pièces");
  });
});

describe('on an open screen', () => {
  const picker = (panel: Awaited<ReturnType<typeof open>>) =>
    view(panel).shadowRoot!.querySelector<ZelligeEdDevicePicker>('zellige-ed-device-picker');
  const button = (panel: Awaited<ReturnType<typeof open>>) =>
    inside<HTMLButtonElement>(parts(panel).devices, 'button[data-picker="device"]');

  it('opens from the list, by a button called « Devices from other rooms »', async () => {
    const panel = await open(salon(), HOUSE);
    expect(picker(panel)).toBeNull();
    expect(words(button(panel))).toBe('Devices from other rooms');

    await click(panel, button(panel));

    expect(picker(panel)).not.toBeNull();
  });

  it('puts a device of another room on the page that is open', async () => {
    const panel = await open(salon(), HOUSE);
    await click(panel, button(panel));

    picker(panel)!.shadowRoot!.querySelectorAll<HTMLButtonElement>('li .plus')[0]!.click();
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles.at(-1)).toMatchObject({
      kind: 'entity',
      entity_id: 'button.bell',
    });
    expect(words(picker(panel)!.shadowRoot!)).toContain('Already on Salon 1');
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('never places a device twice: it is shown instead', async () => {
    const screen = salon([
      [tile('light.desk', 0, 0, 'small')],
      [tile('light.kitchen', 0, 0, 'small')],
    ]);
    const panel = await open(screen, HOUSE);
    await click(panel, button(panel));
    const row = Array.from(picker(panel)!.shadowRoot!.querySelectorAll<HTMLElement>('li')).find(
      (one) => words(one).startsWith('Kitchen light'),
    )!;

    expect(words(row)).toContain('Already on Salon 2');
    expect(row.querySelector('.plus')).toBeNull();
    row.querySelector<HTMLButtonElement>('.show')!.click();
    await settle(panel);

    expect(picker(panel)).toBeNull();
    expect(server.writes).toEqual([]);
    const selected = parts(panel).tile;
    expect(words(selected)).toContain('Kitchen light');
  });

  it('serves as the list of a screen without a room, which lists nothing by itself', async () => {
    const garage = screenOf('garage', 'Garage', { pages: [{ tiles: [] }] });
    const panel = await open(garage, HOUSE);

    expect(parts(panel).devices.querySelectorAll('li')).toHaveLength(0);
    expect(words(parts(panel).devices)).toContain('This screen has no room');

    await click(panel, button(panel));
    expect(rowsIn(picker(panel)!)).toContain('Desk lamp');
    expect(rowsIn(picker(panel)!)).toContain('Kitchen light');
  });

  it('keeps the devices of the room of the screen in the list, and those of the others out', async () => {
    const panel = await open(salon(), HOUSE);

    const listed = Array.from(parts(panel).devices.querySelectorAll('li .name'), (one) =>
      one.textContent!.trim(),
    );

    expect(listed).not.toContain('Kitchen light');
    expect(words(parts(panel).devices)).not.toContain('This screen has no room');
  });
});

const rowsIn = (picker: ZelligeEdDevicePicker) =>
  Array.from(picker.shadowRoot!.querySelectorAll('li .name'), (one) => one.textContent!.trim());
