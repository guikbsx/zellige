// @vitest-environment happy-dom
// The row of actions of a screen, chosen in the editor (specs/006-home-screens, FR-001 to
// FR-005 and FR-041): touched in the preview, then the actions chosen and those proposed.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Rooms, RowAction, Screen } from '@zellige/shared/layout';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { composedOf, offerable } from '../src/screen/row-offers';
import { NO_ROOMS } from './fake-zellige';
import { BROKEN, said } from './said';
import {
  CATALOG,
  cleanScreenTests,
  click,
  entity,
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
  STATES_NAMED,
  tile,
  type,
  words,
} from './screen-fixtures';
import type { ZelligePanel } from '../src/zellige-panel';

const scene = (id: string, name: string) => state(id, name, 'unknown');

const STATES = {
  ...STATES_NAMED,
  'scene.movie': scene('scene.movie', 'Movie'),
  'scene.cooking': scene('scene.cooking', 'Cooking'),
  'script.bye': state('script.bye', 'Leaving', 'off'),
  'button.restart_box': {
    entity_id: 'button.restart_box',
    state: 'unknown',
    attributes: { friendly_name: 'Restart the box', device_class: 'restart' },
  },
  'lock.door': state('lock.door', 'Door', 'locked'),
  'cover.shutter': {
    entity_id: 'cover.shutter',
    state: 'open',
    attributes: { friendly_name: 'Shutter', device_class: 'shutter' },
  },
  'cover.garage': {
    entity_id: 'cover.garage',
    state: 'closed',
    attributes: { friendly_name: 'Garage', device_class: 'garage' },
  },
  'media_player.speaker': state('media_player.speaker', 'Speaker', 'playing'),
};

const ACTIONS_CATALOG = {
  ...CATALOG,
  entities: [
    ...CATALOG.entities,
    entity('scene.movie', 'Movie', 'living'),
    entity('scene.cooking', 'Cooking', 'kitchen'),
    entity('script.bye', 'Leaving', null),
    entity('button.restart_box', 'Restart the box', 'living'),
    entity('lock.door', 'Door', 'living'),
  ],
};

const ROOMS: Rooms = {
  ...NO_ROOMS,
  areas: CATALOG.areas,
  lights: [
    { entity_id: 'light.desk', area_id: 'living' },
    { entity_id: 'light.kitchen', area_id: 'kitchen' },
  ],
  covers: [
    { entity_id: 'cover.shutter', area_id: 'living' },
    { entity_id: 'cover.garage', area_id: 'living' },
  ],
  players: [{ entity_id: 'media_player.speaker', area_id: 'kitchen' }],
};

beforeEach(() => {
  resetScreenTests();
  server.rooms = ROOMS;
});
afterEach(cleanScreenTests);

const composed = (areas: string[], row: RowAction[] = []) =>
  composedOf({
    hass: hass({ states: STATES }),
    catalog: ACTIONS_CATALOG,
    rooms: ROOMS,
    areas,
    row,
  }).map(({ kind }) => kind);

const may = (id: string, row: RowAction[] = [], why: 'hidden' | 'config' | null = null) =>
  offerable(
    { hass: hass({ states: STATES }), row },
    { ...entity(id, id, 'living'), why, level: why ? 2 : 1 },
  );

describe('what a row is proposed', () => {
  it('composes what has something to act on in the rooms of the screen', () => {
    // The living room has a light and a shutter, but no music.
    expect(composed(['living'])).toEqual(['lights', 'covers_open', 'covers_close']);
    expect(composed([])).toEqual(['lights', 'covers_open', 'covers_close', 'media_pause']);
    expect(composed([], [{ kind: 'lights' }])).not.toContain('lights');
  });

  it('never lets a lock, a cover or a restart button be chosen, nor what is chosen already', () => {
    expect(may('scene.movie')).toBe(true);
    expect(may('script.bye')).toBe(true);
    expect(may('lock.door')).toBe(false);
    expect(may('cover.garage')).toBe(false);
    expect(may('cover.shutter')).toBe(false);
    expect(may('button.restart_box')).toBe(false);
    expect(may('switch.gone')).toBe(false);
    // Not there, hidden, or kept for the settings of a device.
    expect(may('scene.gone')).toBe(false);
    expect(may('scene.movie', [], 'hidden')).toBe(false);
    expect(may('scene.movie', [], 'config')).toBe(false);
    expect(may('scene.movie', [{ kind: 'entity', entity_id: 'scene.movie' }])).toBe(false);
  });
});

const mount = async (screen: Screen = salon(), language = 'en') => {
  const panel = await open(screen, ACTIONS_CATALOG);
  panel.hass = hass({
    states: STATES,
    language,
    loadBackendTranslation: async () => homeAssistantLocalize(language as 'en' | 'fr'),
  });
  await settle(panel);
  return panel;
};

const stage = (panel: ZelligePanel) => parts(panel).stage.shadowRoot!;
const link = (panel: ZelligePanel) => parts(panel).root.querySelector<HTMLElement>('.row-link')!;
const row = (panel: ZelligePanel) =>
  parts(panel).root.querySelector<HTMLElement>('zellige-ed-row')?.shadowRoot ?? null;
const chosen = (panel: ZelligePanel) =>
  Array.from(row(panel)!.querySelectorAll('.chosen li'), (line) => [
    words(line.querySelector('.name')!),
    words(line.querySelector('.sub')!),
  ]);
const composedNames = (panel: ZelligePanel) =>
  Array.from(row(panel)!.querySelectorAll('.offers li .name'), (one) => words(one));
const searching = (panel: ZelligePanel) =>
  row(panel)!.querySelector('zellige-ed-search')!.shadowRoot!;
const found = (panel: ZelligePanel) =>
  Array.from(searching(panel).querySelectorAll('li .name'), (one) => words(one));
const add = (panel: ZelligePanel, name: string) => {
  const label = `button[aria-label="Add ${name}"]`;
  return click(panel, row(panel)!.querySelector(label) ?? searching(panel).querySelector(label));
};
const typed = (panel: ZelligePanel, text: string) =>
  type(panel, inside<HTMLInputElement>(searching(panel), 'input[type="search"]'), text);
const written = () => lastWrite().actions;

async function openRow(panel: ZelligePanel) {
  await click(panel, inside(stage(panel), '.row-hit'));
}

describe('the row of actions in the editor', () => {
  it('is touched in the preview, and takes the place of the devices to add', async () => {
    const panel = await mount();
    expect(words(link(panel))).toBe('Touch the row to choose its actions');
    expect(inside(stage(panel), '.row-hit').getAttribute('aria-label')).toBe(
      'Choose the actions at the top of the screen',
    );

    await openRow(panel);

    expect(inside(stage(panel), '.row-hit').getAttribute('aria-pressed')).toBe('true');
    expect(words(row(panel)!.querySelector('h2')!)).toBe('Actions at the top of the screen');
    expect(words(row(panel)!)).toContain('Three at most on a square screen.');
    // Never set: the row of its own accord, « Turn everything off ».
    expect(chosen(panel)).toEqual([['Turn everything off or on', 'Lights of the room']]);
    expect(composedNames(panel)).toEqual(['Open the shutters', 'Close the shutters']);
    // « Leaving » is of no room: it stays with those of the living room.
    expect(found(panel)).toEqual(['Movie', 'Leaving']);
    expect(inside<HTMLElement>(parts(panel).root, 'zellige-ed-search').hasAttribute('hidden')).toBe(
      true,
    );
    expect(server.writes).toEqual([]);
  });

  it('adds an action after those chosen, and writes the whole row', async () => {
    const panel = await mount();
    await openRow(panel);

    await add(panel, 'Movie');

    expect(written()).toEqual([{ kind: 'lights' }, { kind: 'entity', entity_id: 'scene.movie' }]);
    expect(chosen(panel).at(-1)).toEqual(['Movie', 'Scene']);
    expect(found(panel)).not.toContain('Movie');
    // Not a tile.
    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toEqual(
      salon().pages[0]!.tiles.map((one) => one.entity_id),
    );
  });

  it('chooses with the search of the editor, rooms and types included', async () => {
    const panel = await mount();
    await openRow(panel);
    const list = searching(panel);

    expect(list.querySelector('h2')).toBeNull();
    expect(Array.from(list.querySelectorAll('.chip'), (one) => words(one))).toEqual([
      'Living room',
      'No room',
    ]);
    expect(Array.from(list.querySelectorAll('.type'), (one) => words(one))).toEqual([
      'All 2',
      'Scenes 1',
      'Actions 1',
    ]);
    await typed(panel, 'cook');
    expect(found(panel)).toEqual(['Cooking']);
    await click(panel, list.querySelector('.filters'));
    const filters = list.querySelector('zellige-ed-filter-panel')!.shadowRoot!;
    expect(filters.querySelector('[data-field="places"]')).toBeNull();
    expect(filters.querySelector('[data-field="rooms"]')).not.toBeNull();
  });

  it('never finds what may not be in a row, whatever is typed or shown', async () => {
    const panel = await mount({ ...salon(), area_ids: [] });
    await openRow(panel);

    expect(found(panel).sort()).toEqual(['Cooking', 'Leaving', 'Movie']);
    for (const name of ['door', 'restart', 'shutter', 'garage', 'desk']) {
      await typed(panel, name);
      expect(found(panel)).toEqual([]);
    }
  });

  it('keeps an emptied row empty, and says the row takes no room', async () => {
    const panel = await mount();
    await openRow(panel);

    await click(
      panel,
      row(panel)!.querySelector('button[aria-label="Remove Turn everything off or on"]'),
    );

    expect(written()).toEqual([]);
    expect(words(row(panel)!)).toContain('No action: the row takes no room.');
    await click(panel, row(panel)!.querySelector('.close'));
    expect(row(panel)).toBeNull();
    expect(words(link(panel))).toBe('Add actions at the top of the screen');
  });

  it('changes the order with the arrows on the grip, and keeps the focus on it', async () => {
    const actions: RowAction[] = [{ kind: 'lights' }, { kind: 'entity', entity_id: 'scene.movie' }];
    const panel = await mount({ ...salon(), actions });
    await openRow(panel);
    const grip = row(panel)!.querySelector<HTMLElement>('button[aria-label="Move Movie"]')!;

    grip.focus();
    grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await settle(panel);

    expect(written()).toEqual([actions[1], actions[0]]);
    expect(row(panel)!.activeElement?.getAttribute('aria-label')).toBe('Move Movie');
    expect(words(row(panel)!.querySelector('[aria-live]')!)).toBe(
      'Movie is now at position 1 of 2.',
    );
  });

  it('calls and draws an action as the wall does', async () => {
    const actions: RowAction[] = [{ kind: 'entity', entity_id: 'scene.movie' }, { kind: 'lights' }];
    const panel = await mount({ ...salon(), actions });
    // The scene is named after the room of the screen: the wall does not say it again.
    const named = { ...STATES, 'scene.movie': scene('scene.movie', 'Living room movie') };
    panel.hass = hass({
      states: named,
      formatEntityName: (state, items) =>
        (items as Array<{ type: string }>)[0]!.type === 'area'
          ? 'Living room'
          : (state.attributes.friendly_name as string),
      loadBackendTranslation: async () => homeAssistantLocalize('en'),
    });
    await settle(panel);
    await openRow(panel);

    expect(chosen(panel).map(([name]) => name)).toEqual(['Movie', 'Turn everything off or on']);
    const drawn = (selector: string) =>
      Array.from(row(panel)!.querySelectorAll(selector), (line) => line.innerHTML);
    const capsules = parts(panel)
      .stage.shadowRoot!.querySelector('zellige-ed-preview')!
      .shadowRoot!.querySelectorAll('.capsule');
    expect(Array.from(capsules, (one) => words(one))).toEqual(['Movie', 'All lights off']);
    const icons = Array.from(capsules, (one) => one.querySelector('svg')!.innerHTML.trim());
    expect(drawn('.chosen li > svg').map((markup) => markup.trim())).toEqual(icons);
  });

  it('keeps the name a renamed action has', async () => {
    const actions: RowAction[] = [{ kind: 'lights', name: 'Bedtime' }];
    const panel = await mount({ ...salon(), actions });
    await openRow(panel);

    await add(panel, 'Movie');

    expect(written()![0]).toEqual({ kind: 'lights', name: 'Bedtime' });
    expect(chosen(panel)[0]).toEqual(['Bedtime', 'Lights of the room']);
  });

  it('says which actions a square screen does not show, and which have nothing to act on', async () => {
    const actions: RowAction[] = [
      { kind: 'lights' },
      { kind: 'entity', entity_id: 'scene.gone' },
      { kind: 'entity', entity_id: 'scene.movie' },
      { kind: 'covers_close' },
      { kind: 'entity', entity_id: 'script.bye' },
    ];
    const panel = await mount({ ...salon(), actions });
    await openRow(panel);

    const notes = Array.from(row(panel)!.querySelectorAll('.chosen li'), (line) =>
      line.querySelector('.note') ? words(line.querySelector('.note')!) : '',
    );

    // The one gone takes no place among the three shown.
    expect(notes).toEqual([
      '',
      'Nothing for it to act on: not shown',
      '',
      '',
      'Not shown on a square screen',
    ]);
  });

  it('shows eight of what may be chosen, then the next ones', async () => {
    const scripts = Array.from({ length: 20 }, (_, at) =>
      entity(`script.s${at}`, `Do ${at}`, null),
    );
    const states = Object.fromEntries(
      scripts.map((one) => [one.entity_id, state(one.entity_id, one.name, 'off')]),
    );
    server.rooms = NO_ROOMS;
    const panel = await open(salon(), { ...CATALOG, entities: [...CATALOG.entities, ...scripts] });
    panel.hass = hass({ states: { ...STATES, ...states } });
    await settle(panel);
    await openRow(panel);

    expect(found(panel)).toHaveLength(8);
    await click(panel, searching(panel).querySelector('.next'));
    expect(found(panel)).toHaveLength(16);
  });

  it('says « the next one » when one is left, and drops the note of a handle', async () => {
    const scripts = Array.from({ length: 9 }, (_, at) => entity(`script.s${at}`, `Do ${at}`, null));
    const states = Object.fromEntries(
      scripts.map((one) => [one.entity_id, state(one.entity_id, one.name, 'off')]),
    );
    server.rooms = NO_ROOMS;
    const panel = await open(salon(), { ...CATALOG, entities: scripts });
    panel.hass = hass({
      states: { ...STATES, ...states },
      language: 'fr',
      loadBackendTranslation: async () => homeAssistantLocalize('fr'),
    });
    await settle(panel);
    const view = parts(panel).screen as unknown as { note: string };
    view.note = 'taken';
    await openRow(panel);

    expect(view.note).toBe('');
    expect(words(searching(panel).querySelector('.next')!)).toBe('Afficher le suivant');
  });

  it('adds nothing more to a row of eight', async () => {
    const actions: RowAction[] = Array.from({ length: 8 }, (_, at) => ({
      kind: 'entity' as const,
      entity_id: `script.s${at}`,
    }));
    const panel = await mount({ ...salon(), actions });
    await openRow(panel);

    expect(words(row(panel)!)).toContain('Eight actions at most.');
    const buttons = [
      ...row(panel)!.querySelectorAll<HTMLButtonElement>('.offers button'),
      ...searching(panel).querySelectorAll<HTMLButtonElement>('li .plus'),
    ];
    expect(buttons.length).toBeGreaterThan(2);
    expect(buttons.every((button) => button.disabled)).toBe(true);
  });

  it('closes when a tile is picked, and with Escape', async () => {
    const panel = await mount();
    await openRow(panel);
    await click(panel, stage(panel).querySelector('.layer button'));
    expect(row(panel)).toBeNull();
    expect(parts(panel).root.querySelector('zellige-ed-tile')).not.toBeNull();

    await openRow(panel);
    expect(parts(panel).root.querySelector('zellige-ed-tile')).toBeNull();
    row(panel)!
      .querySelector('h2')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
      );
    await settle(panel);
    expect(row(panel)).toBeNull();
  });

  it('is chosen on an adaptive screen as well, from under its previews', async () => {
    const screen: Screen = {
      ...salon(),
      format: 'adaptive',
      pages: [{ tiles: [{ size: 'small', kind: 'entity', entity_id: 'light.desk' }] }],
    };
    const panel = await mount(screen);
    const order = () => inside<HTMLElement>(parts(panel).root, 'zellige-ed-order').shadowRoot!;

    expect(words(order().querySelector('.row-link')!)).toBe(
      'Choose the actions at the top of the screen',
    );
    await click(panel, order().querySelector('.row-link'));
    const editor = () => inside<HTMLElement>(order(), 'zellige-ed-row').shadowRoot!;
    expect(words(editor())).toContain('Eight at most, as many as the width shows.');
    const list = editor().querySelector('zellige-ed-search')!.shadowRoot!;
    await click(panel, list.querySelector('button[aria-label="Add Movie"]'));

    expect(written()).toEqual([{ kind: 'lights' }, { kind: 'entity', entity_id: 'scene.movie' }]);
  });

  it.each(['en', 'fr'] as const)('says whole sentences in %s', async (language) => {
    const panel = await mount(salon([[tile('light.desk', 0, 0, 'small')]]), language);
    await openRow(panel);

    const text = said(row(panel)!) + said(searching(panel));

    expect(text.length).toBeGreaterThan(100);
    expect(text.match(BROKEN)?.[0]).toBeUndefined();
  });
});
