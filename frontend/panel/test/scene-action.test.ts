// @vitest-environment happy-dom
// The choice « Scene or action » (tasks.md, T134; FR-033, FR-035; mockup ED-12): two tabs, a
// search, the name and the room of each one, « + », what is already on the screen marked and
// not to be placed again, and « All lights off » only where it means something.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Tile } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import { homeAssistantLocalize } from '../../shared/test/localize';

import type { ZelligeEdSceneAction } from '../src/pickers/scene-action';
import '../src/pickers/scene-action';
import { screenOf } from './fake-zellige';
import {
  CATALOG,
  cleanScreenTests,
  click,
  entity,
  inside,
  lastWrite,
  names,
  open,
  parts,
  rows,
  resetScreenTests,
  salon,
  server,
  settle,
  tile,
  view,
  words,
} from './screen-fixtures';

const HOUSE: Catalog = {
  areas: CATALOG.areas,
  entities: [
    ...CATALOG.entities,
    entity('scene.evening', 'Evening', 'living'),
    entity('scene.movie', 'Movie night', 'living'),
    entity('scene.morning', 'Morning', 'kitchen'),
    entity('scene.eclat', 'Éclat', null),
    entity('script.tidy', 'Tidy up', 'kitchen'),
    entity('script.bedtime', 'Bedtime', 'living'),
  ],
  sensors: [],
};

async function mount(given: Partial<ZelligeEdSceneAction> = {}) {
  const picker = document.createElement('zellige-ed-scene-action') as ZelligeEdSceneAction;
  Object.assign(picker, {
    hass: server.hass({ states: {} }),
    localize: homeAssistantLocalize('en'),
    catalog: HOUSE,
    pages: [[], []] as Tile[][],
    labels: ['Salon 1', 'Salon 2'],
    lightsOff: true,
    ...given,
  });
  document.body.append(picker);
  await picker.updateComplete;
  return picker;
}

const root = (picker: ZelligeEdSceneAction) => picker.shadowRoot!;
const tabs = (picker: ZelligeEdSceneAction) =>
  Array.from(root(picker).querySelectorAll<HTMLButtonElement>('[role="tab"]'));
const rowsOf = (picker: ZelligeEdSceneAction) =>
  Array.from(root(picker).querySelectorAll<HTMLElement>('li'));
const namesOf = (picker: ZelligeEdSceneAction) =>
  rowsOf(picker).map((row) => row.querySelector('.name')!.textContent!.trim());

async function choose(picker: ZelligeEdSceneAction, label: string) {
  tabs(picker)
    .find((one) => one.textContent!.trim() === label)!
    .click();
  await picker.updateComplete;
}

async function search(picker: ZelligeEdSceneAction, query: string) {
  const field = root(picker).querySelector<HTMLInputElement>('input[type="search"]')!;
  field.value = query;
  field.dispatchEvent(new Event('input'));
  await picker.updateComplete;
}

function heard(picker: ZelligeEdSceneAction, type: string) {
  const details: unknown[] = [];
  picker.addEventListener(type, (event) => details.push((event as CustomEvent).detail));
  return details;
}

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

describe('the two tabs', () => {
  it('are « Scenes » and « Actions », the scenes first and chosen', async () => {
    const picker = await mount();

    expect(tabs(picker).map((one) => one.textContent!.trim())).toEqual(['Scenes', 'Actions']);
    expect(tabs(picker).map((one) => one.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    expect(root(picker).querySelector('h2')!.textContent).toContain('Scene or action');
  });

  it('list the scenes, sorted by name without caring for accents, each with its room', async () => {
    const picker = await mount();

    expect(namesOf(picker)).toEqual(['Éclat', 'Evening', 'Morning', 'Movie night']);
    expect(words(rowsOf(picker)[1]!)).toContain('Scene · Living room');
    expect(words(rowsOf(picker)[2]!)).toContain('Scene · Kitchen');
    // A scene that has no room says nothing of one.
    expect(words(rowsOf(picker)[0]!)).not.toContain('·');
  });

  it('list the actions in the second tab: the scripts, then « All lights off »', async () => {
    const picker = await mount();

    await choose(picker, 'Actions');

    expect(namesOf(picker)).toEqual(['All lights off', 'Bedtime', 'Tidy up']);
    expect(words(rowsOf(picker)[1]!)).toContain('Action · Living room');
  });

  it('name a scene as Home Assistant does when it knows its state', async () => {
    const picker = await mount({
      hass: server.hass({
        states: {
          'scene.evening': {
            entity_id: 'scene.evening',
            state: 'unknown',
            attributes: { friendly_name: 'Soirée' },
          },
        },
      }),
    });

    expect(namesOf(picker)).toContain('Soirée');
  });

  it('never list a device', async () => {
    const picker = await mount();
    const every = [...namesOf(picker)];
    await choose(picker, 'Actions');
    every.push(...namesOf(picker));

    expect(every).not.toContain('Desk lamp');
    expect(every).not.toContain('Plug');
  });
});

describe('the search', () => {
  it('finds by name or by room, without capitals and without accents', async () => {
    const picker = await mount();

    await search(picker, 'ECLAT');
    expect(namesOf(picker)).toEqual(['Éclat']);
    await search(picker, 'kitchen');
    expect(namesOf(picker)).toEqual(['Morning']);
    await search(picker, 'mov nig');
    expect(namesOf(picker)).toEqual(['Movie night']);
  });

  it('says so when nothing matches, and keeps its words from one tab to the other', async () => {
    const picker = await mount();

    await search(picker, 'zzzz');
    expect(namesOf(picker)).toEqual([]);
    expect(words(root(picker))).toContain('No scene or action matches.');

    await search(picker, 'tidy');
    await choose(picker, 'Actions');
    expect(namesOf(picker)).toEqual(['Tidy up']);
  });

  it('says that Home Assistant has none, when it has none', async () => {
    const picker = await mount({
      catalog: { areas: [], entities: [], sensors: [] },
      lightsOff: false,
    });

    expect(words(root(picker))).toContain('Home Assistant has no scene.');
    await choose(picker, 'Actions');
    expect(words(root(picker))).toContain('Home Assistant has no script.');
  });

  it('cuts a long list in pieces of fifty', async () => {
    const many = Array.from({ length: 60 }, (_, at) =>
      entity(`scene.s${String(at).padStart(2, '0')}`, `Scene ${String(at).padStart(2, '0')}`, null),
    );
    const picker = await mount({ catalog: { areas: [], entities: many, sensors: [] } });

    expect(rowsOf(picker)).toHaveLength(50);
    const more = Array.from(root(picker).querySelectorAll('button')).find((one) =>
      one.textContent!.includes('Show 10 more'),
    )!;
    more.click();
    await picker.updateComplete;

    expect(rowsOf(picker)).toHaveLength(60);
  });
});

describe('« All lights off »', () => {
  it('is offered with a room, or on the page « Home »', async () => {
    const picker = await mount({ lightsOff: true });
    await choose(picker, 'Actions');

    expect(namesOf(picker)).toContain('All lights off');
  });

  it('is not offered on a screen without a room', async () => {
    const picker = await mount({ lightsOff: false });
    await choose(picker, 'Actions');

    expect(namesOf(picker)).not.toContain('All lights off');
    expect(namesOf(picker)).toEqual(['Bedtime', 'Tidy up']);
  });
});

describe('what is asked', () => {
  it('adds a scene with « + », naming the scene, and stays open for the next one', async () => {
    const picker = await mount();
    const added = heard(picker, 'zellige-ed-add');
    const closed = heard(picker, 'zellige-ed-picker-close');

    const plus = rowsOf(picker)[1]!.querySelector<HTMLButtonElement>('.plus')!;
    expect(plus.getAttribute('aria-label')).toBe('Add Evening');
    plus.click();

    expect(added).toEqual([{ entityId: 'scene.evening' }]);
    expect(closed).toEqual([]);
  });

  it('adds « All lights off » as a tile that has no device', async () => {
    const picker = await mount();
    const added = heard(picker, 'zellige-ed-add');
    await choose(picker, 'Actions');

    rowsOf(picker)[0]!.querySelector<HTMLButtonElement>('.plus')!.click();

    expect(added).toEqual([{ entityId: 'lights_off' }]);
  });

  it('marks what is on the screen, with the page, and offers to show it instead of « + »', async () => {
    const picker = await mount({
      pages: [[], [tile('scene.movie', 0, 0, 'small')]],
    });
    const row = rowsOf(picker)[3]!;

    expect(words(row)).toContain('Already on Salon 2');
    expect(row.querySelector('.plus')).toBeNull();
    expect(rowsOf(picker)[1]!.querySelector('.plus')).not.toBeNull();
  });

  it('marks « All lights off » as well, so that it is not placed twice', async () => {
    const picker = await mount({
      pages: [[{ col: 0, row: 0, size: 'small', kind: 'lights_off' }], []],
    });
    await choose(picker, 'Actions');

    expect(words(rowsOf(picker)[0]!)).toContain('Already on Salon 1');
    expect(rowsOf(picker)[0]!.querySelector('.plus')).toBeNull();
  });

  it('shows the tile that is already there, and closes', async () => {
    const picker = await mount({ pages: [[], [tile('scene.movie', 2, 1, 'small')]] });
    const picked = heard(picker, 'zellige-ed-pick');
    const closed = heard(picker, 'zellige-ed-picker-close');

    rowsOf(picker)[3]!.querySelector<HTMLButtonElement>('.show')!.click();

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
});

describe('on an open screen', () => {
  const picker = (panel: Awaited<ReturnType<typeof open>>) =>
    view(panel).shadowRoot!.querySelector<ZelligeEdSceneAction>('zellige-ed-scene-action');

  async function opened(screen = salon()) {
    const panel = await open(screen, HOUSE);
    await click(panel, inside(parts(panel).devices, 'button[data-picker="scene"]'));
    return panel;
  }

  it('opens from the list, and is not there until then', async () => {
    const panel = await open(salon(), HOUSE);
    expect(picker(panel)).toBeNull();

    await click(panel, inside(parts(panel).devices, 'button[data-picker="scene"]'));

    expect(picker(panel)).not.toBeNull();
  });

  it('puts a scene on the page that is open, where there is room, and says where it is', async () => {
    const panel = await opened();
    const scenes = picker(panel)!;

    scenes.shadowRoot!.querySelectorAll<HTMLButtonElement>('li .plus')[1]!.click();
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles.at(-1)).toMatchObject({
      kind: 'entity',
      entity_id: 'scene.evening',
      size: 'small',
    });
    expect(words(picker(panel)!.shadowRoot!)).toContain('Already on Salon 1');
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('puts « All lights off » as a small tile with no device', async () => {
    const panel = await opened();
    const scenes = picker(panel)!;
    scenes.shadowRoot!.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]!.click();
    await settle(panel);

    scenes.shadowRoot!.querySelector<HTMLButtonElement>('li .plus')!.click();
    await settle(panel);

    const added = lastWrite().pages[0]!.tiles.at(-1)!;
    expect(added).toMatchObject({ kind: 'lights_off', size: 'small' });
    expect(added.entity_id).toBeUndefined();
    expect(names(rows(panel, 'On this page'))).toContain('All lights off');
    expect(words(scenes.shadowRoot!)).toContain('Already on Salon 1');
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('does not offer « All lights off » on a screen without a room', async () => {
    const panel = await opened(screenOf('garage', 'Garage', { pages: [{ tiles: [] }] }));
    const scenes = picker(panel)!;
    scenes.shadowRoot!.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]!.click();
    await settle(panel);

    expect(words(scenes.shadowRoot!)).not.toContain('All lights off');
  });

  it('shows a scene that is already on another page, and shows the page', async () => {
    const screen = salon([
      [tile('light.desk', 0, 0, 'small')],
      [tile('scene.evening', 0, 0, 'small')],
    ]);
    const panel = await opened(screen);

    const row = picker(panel)!.shadowRoot!.querySelectorAll<HTMLElement>('li')[1]!;
    expect(words(row)).toContain('Already on Salon 2');
    row.querySelector<HTMLButtonElement>('.show')!.click();
    await settle(panel);

    expect(picker(panel)).toBeNull();
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(words(inside(tabs, '[aria-selected="true"]'))).toBe('Salon 2');
  });

  it('closes, and leaves the screen as it was', async () => {
    const panel = await opened();

    picker(panel)!.shadowRoot!.querySelector<HTMLButtonElement>('.close')!.click();
    await settle(panel);

    expect(picker(panel)).toBeNull();
    expect(server.writes).toEqual([]);
  });
});
