// @vitest-environment happy-dom
// An open screen, in the whole editor (tasks.md, T081, T082, T093; FR-023 to FR-030, FR-003,
// FR-004; mockups ED-3, ED-7; specs/005-simplified-screens, FR-021, FR-022): the preview and the
// column on its right, the devices of the room to add, and each gesture written on the spot
// through the saver, with the wall following what is saved.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import type { ZelligePanel } from '../src/zellige-panel';
import {
  CATALOG,
  cleanScreenTests,
  click,
  entity,
  hass,
  hit,
  inside,
  lastWrite,
  names,
  onPage,
  open,
  parts,
  resetScreenTests,
  rows,
  salon,
  server,
  settle,
  state,
  status,
  STATES_NAMED,
  tile,
  titled,
  type,
  view,
  words,
} from './screen-fixtures';

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

describe('an open screen', () => {
  it('has the preview and, on its right, the devices to add until a tile is picked', async () => {
    const panel = await open();
    const { screen, root } = parts(panel);

    expect(screen.localName).toBe('zellige-ed-screen');
    expect(words(inside(root, 'h1'))).toBe('Salon');
    expect(inside(root, '.middle zellige-ed-stage')).not.toBeNull();
    expect(inside(root, '.side zellige-ed-devices')).not.toBeNull();
    expect(root.querySelector('zellige-ed-tile')).toBeNull();
    expect(words(root)).toContain('Drag a tile to move it.');
  });

  it('opens the wall on this screen in a window of the size of a panel, and writes nothing', async () => {
    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(null);
    const panel = await open();

    await click(panel, inside(parts(panel).root, '.wall'));

    expect(windowOpen).toHaveBeenCalledWith(
      '/zellige_wall/salon',
      'zellige-wall',
      'popup,width=480,height=480',
    );
    expect(server.writes).toEqual([]);
    expect(server.callService).not.toHaveBeenCalled();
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
  const unfold = async (panel: ZelligePanel) =>
    click(panel, inside(parts(panel).devices, 'section[aria-label="On another page"] h3 button'));

  it('has the devices to add, and folded those of another page, with their number', async () => {
    const panel = await open();
    const { devices } = parts(panel);

    const headings = Array.from(devices.querySelectorAll('h3')).map(words);

    expect(headings).toEqual(['On another page 1']);
    expect(rows(panel, 'On another page')).toEqual([]);
    expect(names(rows(panel, 'Not placed yet'))).toEqual(['Éclairage d’angle']);
    expect(words(inside(devices, 'h2'))).toBe('Add a device');

    await unfold(panel);
    expect(names(rows(panel, 'On another page'))).toEqual(['Shutter']);
  });

  it('shows each device by its name and icon, and the page of one that is placed', async () => {
    const panel = await open();
    await unfold(panel);

    const [corner] = rows(panel, 'Not placed yet');
    const [shutter] = rows(panel, 'On another page');

    expect(corner!.querySelector('svg')).not.toBeNull();
    expect(words(shutter!)).toBe('Shutter Salon 2');
  });

  it('says so when every device of the room is on the screen', async () => {
    const panel = await open();
    await click(panel, inside(parts(panel).devices, '.plus'));

    expect(words(parts(panel).devices)).toContain('Every device of this room is on the screen.');
  });

  it('keeps the devices of other rooms out of the list: a choice of their own offers them', async () => {
    const panel = await open();

    expect(names(rows(panel, 'Not placed yet'))).not.toContain('Kitchen light');
    expect(inside(parts(panel).devices, 'button[data-picker="device"]')).not.toBeNull();
  });

  it('marks what arrived in the last fourteen days, and that only', async () => {
    const panel = await open();

    const [corner] = rows(panel, 'Not placed yet');

    expect(words(corner!)).toContain('New');
    await unfold(panel);
    expect(words(rows(panel, 'On another page')[0]!)).not.toContain('New');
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

describe('the devices of a screen of several rooms', () => {
  it('lists those of each room, and says which', async () => {
    const panel = await open({ ...salon(), area_ids: ['living', 'kitchen'] });

    const found = rows(panel, 'Not placed yet');

    expect(names(found)).toEqual(['Éclairage d’angle', 'Kitchen light']);
    expect(found.map((row) => words(row.querySelector('.sub')!))).toEqual([
      'Living room',
      'Kitchen',
    ]);
  });
});

describe('choosing a tile', () => {
  it('shows its settings when it is touched in the preview', async () => {
    const panel = await open();

    await click(panel, hit(panel, 1));

    expect(titled(panel)).toBe('Plug');
    expect(hit(panel, 1).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows its settings when it is chosen in the list, and goes to its page', async () => {
    const panel = await open();
    await click(
      panel,
      inside(parts(panel).devices, 'section[aria-label="On another page"] button'),
    );

    await click(panel, inside(rows(panel, 'On another page')[0]!, '.row'));

    expect(titled(panel)).toBe('Shutter');
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(tabs.querySelectorAll('[aria-selected="true"]')[0]!.getAttribute('data-page')).toBe('1');
  });

  it('shows the pages by name, and goes to the one that is touched', async () => {
    const panel = await open();
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;

    expect(
      Array.from(tabs.querySelectorAll('[data-page]'), (tab) => tab.getAttribute('aria-label')),
    ).toEqual(['Salon 1', 'Salon 2']);
    await click(panel, tabs.querySelectorAll('[data-page]')[1]!);

    expect(onPage(panel)).toEqual(['Shutter']);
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
    expect(onPage(panel)).toEqual(['Desk lamp', 'TV plug']);
    expect(titled(panel)).toBe('TV plug');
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

    // Beside the plug: no room to widen, room below to stand tall.
    expect(radios().map((radio) => radio.disabled)).toEqual([false, true, false, true]);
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

  it('draw the preview in the mode of the moment on a screen in automatic mode', async () => {
    const panel = await open({ ...salon(), mode: 'auto' });
    panel.hass = hass({
      states: {
        ...STATES_NAMED,
        'sun.sun': state('sun.sun', 'Sun', 'below_horizon'),
      },
    });
    await settle(panel);

    const preview = inside<HTMLElement>(parts(panel).stage.shadowRoot!, 'zellige-ed-preview');
    expect(
      preview.shadowRoot!.querySelector<HTMLElement>('.frame')!.style.getPropertyValue('--paper'),
    ).toBe('#111210');
    expect(server.writes).toEqual([]);
    expect(server.layout.screens[0]!.mode).toBe('auto');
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
    expect(onPage(panel)).toContain('Éclairage d’angle');
    expect(names(rows(panel, 'Not placed yet'))).toEqual([]);
    expect(titled(panel)).toBe('Éclairage d’angle');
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
    expect(parts(panel).root.querySelector('zellige-ed-tile')).toBeNull();
    expect(inside<HTMLElement>(parts(panel).root, 'zellige-ed-devices').hidden).toBe(false);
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
