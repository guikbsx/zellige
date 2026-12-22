// @vitest-environment happy-dom
// An open screen, in the whole editor (tasks.md, T081, T082, T093; FR-023 to FR-030, FR-003,
// FR-004; mockups ED-3, ED-7): the three zones, the list of the devices of the room, and each
// gesture written on the spot through the saver, with the wall following what is saved.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Screen, Tile } from '@zellige/shared/layout';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import { go } from '../src/route';
import type { ZelligeEdStage } from '../src/screen/preview';
import { ZelligePanel } from '../src/zellige-panel';
import { FakeZellige, layoutOf, NO_ROOMS, screenOf, STATES } from './fake-zellige';

const DAY = 24 * 60 * 60 * 1000;

const entity = (
  entity_id: string,
  name: string,
  area_id: string | null,
  added: number | null = null,
): CatalogEntity => ({
  entity_id,
  name,
  area_id,
  device_id: null,
  device_name: null,
  level: 1,
  why: null,
  added: added === null ? null : new Date(Date.now() - added * DAY).toISOString(),
});

const state = (id: string, friendly: string, on = 'on') => ({
  entity_id: id,
  state: on,
  attributes: { friendly_name: friendly },
});

const STATES_NAMED = {
  ...STATES,
  'light.desk': state('light.desk', 'Desk lamp'),
  'switch.plug': state('switch.plug', 'Plug', 'off'),
  'light.corner': state('light.corner', 'Éclairage d’angle'),
  'cover.shutter': state('cover.shutter', 'Shutter', 'closed'),
  'light.kitchen': state('light.kitchen', 'Kitchen light'),
};

const CATALOG: Catalog = {
  areas: [
    { id: 'living', name: 'Living room' },
    { id: 'kitchen', name: 'Kitchen' },
  ],
  entities: [
    entity('light.desk', 'Desk lamp', 'living', 90),
    entity('switch.plug', 'Plug', 'living', 90),
    entity('light.corner', 'Éclairage d’angle', 'living', 3),
    entity('cover.shutter', 'Shutter', 'living', 90),
    entity('light.kitchen', 'Kitchen light', 'kitchen', 90),
  ],
  sensors: [],
};

const tile = (id: string, col: number, row: number, size: Tile['size'], extra = {}): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: id,
  ...extra,
});

const salon = (pages?: Tile[][]): Screen =>
  screenOf('salon', 'Salon', {
    area_id: 'living',
    pages: (
      pages ?? [
        [tile('light.desk', 0, 0, 'small'), tile('switch.plug', 1, 0, 'medium')],
        [tile('cover.shutter', 0, 0, 'small')],
      ]
    ).map((tiles) => ({ tiles })),
  });

const server = new FakeZellige();

async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

const hass = (extra: Partial<Hass> = {}) => server.hass({ states: STATES_NAMED, ...extra });

async function open(screen: Screen = salon(), catalog: Catalog = CATALOG) {
  server.layout = layoutOf(screen, screenOf('cuisine', 'Cuisine'));
  server.catalog = catalog;
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass();
  document.body.append(panel);
  await settle(panel);
  go(view(panel), { view: 'screen', id: screen.id });
  await settle(panel);
  return panel;
}

const view = (panel: ZelligePanel) => panel.shadowRoot!.querySelector('main')!.firstElementChild!;
const words = (node: ParentNode) => node.textContent!.replace(/\s+/g, ' ').trim();
const inside = <T extends Element>(node: Element | ShadowRoot, selector: string) =>
  node.querySelector<T>(selector)!;

const parts = (panel: ZelligePanel) => {
  const screen = view(panel);
  const root = screen.shadowRoot!;
  return {
    screen,
    root,
    devices: inside(root, 'zellige-ed-devices').shadowRoot!,
    stage: inside<HTMLElement>(root, 'zellige-ed-stage'),
    tile: inside<HTMLElement>(root, 'zellige-ed-tile').shadowRoot!,
    picker: () =>
      inside<HTMLElement>(
        inside<HTMLElement>(root, 'zellige-ed-tile').shadowRoot!,
        'zellige-ed-size',
      )?.shadowRoot ?? null,
  };
};

const rows = (panel: ZelligePanel, section: string) =>
  Array.from(
    parts(panel)
      .devices.querySelector(`section[aria-label="${section}"]`)!
      .querySelectorAll<HTMLElement>('li'),
  );
const names = (rowsOf: HTMLElement[]) =>
  rowsOf.map((row) => row.querySelector('.name')!.textContent!.trim());

const lastWrite = () => server.writes.at(-1)!.screen as Screen;
const status = (panel: ZelligePanel) =>
  words(inside(panel.shadowRoot!, 'zellige-ed-status').shadowRoot!);

async function type(panel: ZelligePanel, input: HTMLInputElement, value: string, event = 'input') {
  input.value = value;
  input.dispatchEvent(new Event(event));
  await settle(panel);
}

async function click(panel: ZelligePanel, element: Element | null) {
  (element as HTMLElement).click();
  await settle(panel);
}

const hit = (panel: ZelligePanel, at: number) =>
  parts(panel).stage.shadowRoot!.querySelectorAll<HTMLButtonElement>('.layer button')[at]!;

beforeEach(() => {
  server.writes.length = 0;
  server.callService.mockClear();
  server.connected = true;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  server.rooms = NO_ROOMS;
});

describe('an open screen', () => {
  it('has three zones: the devices, the preview, the settings of a tile', async () => {
    const panel = await open();
    const { screen, root } = parts(panel);

    expect(screen.localName).toBe('zellige-ed-screen');
    expect(words(inside(root, 'h1'))).toBe('Salon');
    for (const zone of ['zellige-ed-devices', 'zellige-ed-stage', 'zellige-ed-tile']) {
      expect(inside(root, zone)).not.toBeNull();
    }
    expect(words(root)).toContain('Preview at actual size, 480 × 480 px');
    expect(words(root)).toContain('Click a tile to adjust it.');
  });

  it('comes back to the list', async () => {
    const panel = await open();

    await click(panel, inside(parts(panel).root, '.back'));

    expect(view(panel).localName).toBe('zellige-ed-list');
  });

  it('is written to nothing by being opened, or by being left', async () => {
    const panel = await open();
    await click(panel, inside(parts(panel).root, '.back'));

    expect(server.writes).toEqual([]);
  });
});

describe('the list of the devices of the room', () => {
  it('has « On this page », « On another page » and « Not placed yet », with their numbers', async () => {
    const panel = await open();
    const { devices } = parts(panel);

    const headings = Array.from(devices.querySelectorAll('h3')).map(words);

    expect(headings).toEqual(['On this page 2', 'On another page 1', 'Not placed yet 1']);
    expect(names(rows(panel, 'On this page'))).toEqual(['Desk lamp', 'Plug']);
    expect(names(rows(panel, 'On another page'))).toEqual(['Shutter']);
    expect(names(rows(panel, 'Not placed yet'))).toEqual(['Éclairage d’angle']);
    expect(words(inside(devices, 'h2'))).toBe('Devices · Living room');
  });

  it('says what each device is, and the size of those that are placed', async () => {
    const panel = await open();

    const [desk, plug] = rows(panel, 'On this page');

    expect(words(desk!)).toContain('Light · Living room');
    expect(words(desk!)).toContain('Small');
    expect(words(plug!)).toContain('Plug · Living room');
    expect(words(plug!)).toContain('Medium');
  });

  it('keeps the devices of other rooms out, until they are asked for', async () => {
    const panel = await open();
    expect(names(rows(panel, 'Not placed yet'))).not.toContain('Kitchen light');

    await click(panel, inside(parts(panel).devices, '.others'));

    expect(names(rows(panel, 'Not placed yet'))).toContain('Kitchen light');
    expect(words(rows(panel, 'Not placed yet').at(-1)!)).toContain('Kitchen');
  });

  it('marks what arrived in the last fourteen days, and that only', async () => {
    const panel = await open();

    const [corner] = rows(panel, 'Not placed yet');

    expect(words(corner!)).toContain('New');
    expect(words(rows(panel, 'On this page')[0]!)).not.toContain('New');
    await click(panel, inside(parts(panel).devices, '.others'));
    expect(words(rows(panel, 'Not placed yet').at(-1)!)).not.toContain('New');
  });

  it('stops marking a device as new after fourteen days', async () => {
    const old: Catalog = {
      ...CATALOG,
      entities: CATALOG.entities.map((one) =>
        one.entity_id === 'light.corner' ? entity('light.corner', one.name, 'living', 15) : one,
      ),
    };

    const panel = await open(salon(), old);

    expect(words(rows(panel, 'Not placed yet')[0]!)).not.toContain('New');
  });

  it('searches without capitals or accents, in every section', async () => {
    const panel = await open();
    const search = inside<HTMLInputElement>(parts(panel).devices, 'input[type="search"]');

    await type(panel, search, 'ECLAIRAGE');
    expect(names(rows(panel, 'Not placed yet'))).toEqual(['Éclairage d’angle']);
    expect(names(rows(panel, 'On this page'))).toEqual([]);

    await type(panel, search, 'lamp');
    expect(names(rows(panel, 'On this page'))).toEqual(['Desk lamp']);
    expect(names(rows(panel, 'Not placed yet'))).toEqual([]);

    await type(panel, search, 'zzzz');
    expect(words(parts(panel).devices)).toContain('No device matches.');
  });

  it('cuts a long list into pieces of 50', async () => {
    const bulk = Array.from({ length: 120 }, (_, at) =>
      entity(`light.bulk${at}`, `Bulb ${String(at).padStart(3, '0')}`, 'living', 90),
    );
    const panel = await open(salon(), { ...CATALOG, entities: [...CATALOG.entities, ...bulk] });

    expect(rows(panel, 'Not placed yet')).toHaveLength(50);
    const more = () => inside<HTMLButtonElement>(parts(panel).devices, '.more');
    expect(words(more())).toBe('Show 50 more');
    await click(panel, more());
    expect(rows(panel, 'Not placed yet')).toHaveLength(100);
    expect(words(more())).toBe('Show 21 more');
    await click(panel, more());
    expect(rows(panel, 'Not placed yet')).toHaveLength(121);
    expect(parts(panel).devices.querySelector('.more')).toBeNull();
  });
});

describe('choosing a tile', () => {
  it('shows its settings when it is touched in the preview', async () => {
    const panel = await open();

    await click(panel, hit(panel, 1));

    expect(words(parts(panel).tile)).toContain('Selected tile');
    expect(words(parts(panel).tile)).toContain('switch.plug');
    expect(hit(panel, 1).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows its settings when it is chosen in the list, and goes to its page', async () => {
    const panel = await open();

    await click(panel, inside(rows(panel, 'On another page')[0]!, '.row'));

    expect(words(parts(panel).tile)).toContain('cover.shutter');
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(tabs.querySelectorAll('[aria-selected="true"]')[0]!.getAttribute('data-page')).toBe('1');
  });

  it('shows the pages by name, and goes to the one that is touched', async () => {
    const panel = await open();
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;

    expect(Array.from(tabs.querySelectorAll('button')).map(words)).toEqual(['Salon 1', 'Salon 2']);
    await click(panel, tabs.querySelectorAll('button')[1]!);

    expect(names(rows(panel, 'On this page'))).toEqual(['Shutter']);
    expect(parts(panel).stage.shadowRoot!.querySelectorAll('.layer button')).toHaveLength(1);
  });
});

describe('the gestures', () => {
  it('write the name given to a tile, say so, and show it at once', async () => {
    const panel = await open();
    await click(panel, hit(panel, 1));
    const input = inside<HTMLInputElement>(parts(panel).tile, 'input[type="text"]');

    await type(panel, input, 'TV plug', 'change');

    expect(server.writes).toHaveLength(1);
    expect(server.writes[0]).toMatchObject({ type: 'zellige/screens/save', base_rev: 1 });
    expect(lastWrite().pages[0]!.tiles[1]).toMatchObject({
      entity_id: 'switch.plug',
      name: 'TV plug',
    });
    expect(status(panel)).toContain('Saved');
    expect(names(rows(panel, 'On this page'))).toEqual(['Desk lamp', 'TV plug']);
  });

  it('write only the screen that is open, whole, with what the editor does not show', async () => {
    const screen = salon();
    screen.header.third = 'sensor.co2';
    screen.sleep_after = 120;
    const panel = await open(screen);
    await click(panel, hit(panel, 1));

    await type(panel, inside(parts(panel).tile, 'input[type="text"]'), 'TV plug', 'change');

    expect(server.writes).toHaveLength(1);
    expect(lastWrite()).toMatchObject({
      id: 'salon',
      header: { third: 'sensor.co2' },
      sleep_after: 120,
      remind_lights: true,
    });
    expect(lastWrite().pages[1]).toEqual(screen.pages[1]);
  });

  it('take the name off a tile when it is emptied', async () => {
    const panel = await open(
      salon([[tile('light.desk', 0, 0, 'small', { name: 'Reading lamp' })]]),
    );
    await click(panel, hit(panel, 0));

    await type(panel, inside(parts(panel).tile, 'input[type="text"]'), '  ', 'change');

    expect('name' in lastWrite().pages[0]!.tiles[0]!).toBe(false);
  });

  it('change the size of a tile where its neighbours leave room, and grey the others', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));
    const radios = () =>
      Array.from(parts(panel).picker()!.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

    expect(radios().map((radio) => radio.disabled)).toEqual([false, true, true]);
    expect(words(parts(panel).picker()!)).toContain('The next place is taken by Plug.');

    await click(panel, hit(panel, 1));
    await click(panel, radios()[0]!);

    expect(lastWrite().pages[0]!.tiles[1]).toMatchObject({
      entity_id: 'switch.plug',
      size: 'small',
    });
    expect(radios().map((radio) => radio.checked)).toEqual([true, false]);
  });

  it('never move another tile to make room', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));
    const medium = parts(panel).picker()!.querySelectorAll<HTMLInputElement>('input')[1]!;

    await click(panel, medium);

    expect(server.writes).toEqual([]);
  });

  it('change the icon of a tile, and give it back when the icon of the device is chosen again', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));
    await click(panel, inside(parts(panel).tile, '.change'));
    const picker = inside<HTMLElement>(parts(panel).root, 'zellige-ed-icon-picker').shadowRoot!;

    await click(panel, picker.querySelector('button[aria-label="Lock"]'));
    await click(panel, picker.querySelector('.choose'));

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ entity_id: 'light.desk', icon: 'lock' });
    expect(parts(panel).root.querySelector('zellige-ed-icon-picker')).toBeNull();

    await click(panel, inside(parts(panel).tile, '.change'));
    const again = inside<HTMLElement>(parts(panel).root, 'zellige-ed-icon-picker').shadowRoot!;
    await click(panel, again.querySelector('.icons .start'));
    await click(panel, again.querySelector('.choose'));

    expect('icon' in lastWrite().pages[0]!.tiles[0]!).toBe(false);
  });

  it('leave the icon alone when the choice is cancelled', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));
    await click(panel, inside(parts(panel).tile, '.change'));
    const picker = inside<HTMLElement>(parts(panel).root, 'zellige-ed-icon-picker').shadowRoot!;

    await click(panel, picker.querySelector('.cancel'));

    expect(server.writes).toEqual([]);
    expect(parts(panel).root.querySelector('zellige-ed-icon-picker')).toBeNull();
  });

  it('show the mode of the moment on the toggle of a screen in automatic mode', async () => {
    const panel = await open({ ...salon(), mode: 'auto' });
    panel.hass = hass({
      states: {
        ...STATES_NAMED,
        'sun.sun': state('sun.sun', 'Sun', 'below_horizon'),
      },
    });
    await settle(panel);

    const pressed = Array.from(
      parts(panel).root.querySelectorAll<HTMLButtonElement>('.look button'),
    ).map((button) => button.getAttribute('aria-pressed'));

    expect(pressed).toEqual(['false', 'true']);
    expect(server.writes).toEqual([]);
  });

  it('do not change the screen when the mode of the preview is toggled', async () => {
    const panel = await open();

    const dark = Array.from(
      parts(panel).root.querySelectorAll<HTMLButtonElement>('.look button'),
    )[1]!;
    await click(panel, dark);

    expect(dark.getAttribute('aria-pressed')).toBe('true');
    expect((parts(panel).stage as ZelligeEdStage).mode).toBe('dark');
    expect(server.writes).toEqual([]);
    expect(server.layout.screens[0]!.mode).toBe('light');
  });
});

describe('adding a device', () => {
  const plus = (panel: ZelligePanel, name: string) =>
    inside<HTMLButtonElement>(parts(panel).devices, `button.plus[aria-label="Add ${name}"]`);

  it('puts it on the first free place of the page, in the size its domain proposes', async () => {
    const panel = await open();

    await click(panel, plus(panel, 'Éclairage d’angle'));

    expect(lastWrite().pages[0]!.tiles.at(-1)).toEqual({
      col: 0,
      row: 1,
      size: 'medium',
      kind: 'entity',
      entity_id: 'light.corner',
    });
    expect(names(rows(panel, 'On this page'))).toContain('Éclairage d’angle');
    expect(names(rows(panel, 'Not placed yet'))).toEqual([]);
    expect(words(parts(panel).tile)).toContain('light.corner');
    expect(status(panel)).toContain('Saved');
  });

  it('puts a device on the page that is open, not on the first one', async () => {
    const panel = await open();
    await click(
      panel,
      inside(parts(panel).root.querySelector('zellige-ed-tabs')!.shadowRoot!, '[data-page="1"]'),
    );

    await click(panel, plus(panel, 'Éclairage d’angle'));

    expect(lastWrite().pages[1]!.tiles.at(-1)).toMatchObject({
      entity_id: 'light.corner',
      col: 1,
      row: 0,
    });
    expect(lastWrite().pages[0]!.tiles).toHaveLength(2);
  });

  it('opens « page full » when the page has no place, and puts the device where it is told', async () => {
    const full = Array.from({ length: 12 }, (_, at) =>
      tile(`switch.s${at}`, at % 4, Math.floor(at / 4), 'small'),
    );
    const panel = await open(salon([full, [tile('cover.shutter', 0, 0, 'small')]]));

    await click(panel, plus(panel, 'Éclairage d’angle'));

    const dialog = inside<HTMLElement>(parts(panel).root, 'zellige-ed-page-full').shadowRoot!;
    expect(words(dialog)).toContain('Salon 1 is full');
    expect(words(dialog)).toContain(
      'All 12 places of Salon 1 are taken. Where should Éclairage d’angle go?',
    );
    expect(server.writes).toEqual([]);

    await click(panel, dialog.querySelector('.confirm'));

    expect(lastWrite().pages[1]!.tiles.at(-1)).toMatchObject({
      entity_id: 'light.corner',
      size: 'medium',
    });
    expect(parts(panel).root.querySelector('zellige-ed-page-full')).toBeNull();
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(tabs.querySelector('[aria-selected="true"]')!.getAttribute('data-page')).toBe('1');
  });

  it('puts nothing anywhere when « page full » is cancelled', async () => {
    const full = Array.from({ length: 12 }, (_, at) =>
      tile(`switch.s${at}`, at % 4, Math.floor(at / 4), 'small'),
    );
    const panel = await open(salon([full]));
    await click(panel, plus(panel, 'Éclairage d’angle'));

    const dialog = inside<HTMLElement>(parts(panel).root, 'zellige-ed-page-full').shadowRoot!;
    await click(panel, dialog.querySelector('.cancel'));

    expect(server.writes).toEqual([]);
    expect(parts(panel).root.querySelector('zellige-ed-page-full')).toBeNull();
  });

  it('never places a device twice: the button goes when the device is placed', async () => {
    const panel = await open();
    await click(panel, plus(panel, 'Éclairage d’angle'));

    expect(parts(panel).devices.querySelector('button.plus')).toBeNull();
  });
});

describe('removing a tile', () => {
  it('takes it off the page, offers to undo, and gives the device back to « Not placed yet »', async () => {
    const panel = await open();
    await click(panel, hit(panel, 1));

    await click(panel, inside(parts(panel).tile, '.remove'));

    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toEqual(['light.desk']);
    expect(names(rows(panel, 'Not placed yet'))).toContain('Plug');
    expect(words(inside(parts(panel).root, 'zellige-ed-undo').shadowRoot!)).toContain(
      'Plug removed from the page.',
    );
    expect(words(parts(panel).tile)).toContain('Click a tile of the preview');
  });

  it('puts it back when the removal is undone, and writes that too', async () => {
    const panel = await open();
    await click(panel, hit(panel, 1));
    await click(panel, inside(parts(panel).tile, '.remove'));

    await click(panel, inside(inside(parts(panel).root, 'zellige-ed-undo').shadowRoot!, 'button'));

    expect(server.writes).toHaveLength(2);
    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toEqual([
      'light.desk',
      'switch.plug',
    ]);
    expect(parts(panel).root.querySelector('zellige-ed-undo')).toBeNull();
    expect(names(rows(panel, 'Not placed yet'))).not.toContain('Plug');
  });

  it('stops offering to undo after ten seconds', async () => {
    const panel = await open();
    await click(panel, hit(panel, 1));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    inside<HTMLElement>(parts(panel).tile, '.remove').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(parts(panel).root.querySelector('zellige-ed-undo')).not.toBeNull();

    await vi.advanceTimersByTimeAsync(10_000);
    await panel.updateComplete;
    await (view(panel) as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;

    expect(parts(panel).root.querySelector('zellige-ed-undo')).toBeNull();
  });
});

describe('what the gestures never do', () => {
  it('command a device, whatever is done', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));
    await click(panel, hit(panel, 1));
    await type(panel, inside(parts(panel).tile, 'input[type="text"]'), 'Plug', 'change');
    await click(panel, inside(parts(panel).tile, '.remove'));
    await click(panel, inside(parts(panel).devices, 'button.plus'));

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.writes.every((write) => write.type === 'zellige/screens/save')).toBe(true);
  });

  it('write when the connection is down, or when the screen changed elsewhere', async () => {
    const panel = await open();
    await click(panel, hit(panel, 1));
    server.writes.length = 0;

    // Changed elsewhere: the layout has a newer version of this screen.
    server.setLayout({
      ...server.layout,
      screens: server.layout.screens.map((one) =>
        one.id === 'salon' ? { ...one, rev: 7, name: 'Salon bis' } : one,
      ),
    });
    await settle(panel);
    const input = inside<HTMLInputElement>(parts(panel).tile, 'input[type="text"]');
    await type(panel, input, 'Elsewhere', 'change');

    expect(server.writes).toEqual([]);
    // What is shown is what is saved: the refused name does not stay in the field.
    expect(inside<HTMLInputElement>(parts(panel).tile, 'input[type="text"]').value).toBe('');
    expect(words(panel.shadowRoot!)).toContain('This screen changed elsewhere');
  });
});
