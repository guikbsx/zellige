// @vitest-environment happy-dom
// The settings of a screen (tasks.md, T116, T149; FR-040 to FR-042, FR-047; mockup ED-5): the
// mode, the sleep, the reminder of the lights, the header, the name and the room. Each choice is
// written the moment it is made, as the whole screen, and nothing else of the screen moves.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Screen } from '@zellige/shared/layout';

import { go } from '../src/route';
import { FakeSettings, GARAGE, KITCHEN, SALON } from './fake-settings';
import {
  button,
  choose,
  clean,
  input,
  lastSaved,
  openSettings,
  page,
  prepare,
  press,
  saves,
  select,
  settle,
  typeIn,
  view,
  words,
} from './settings-fixtures';
import { panelOf } from './fake-zellige';

beforeEach(prepare);
afterEach(clean);

const options = (field: HTMLSelectElement) =>
  Array.from(field.options, (option) => [option.value, words(option)]);

describe('reaching the settings', () => {
  it('opens from the screen, and goes back to it', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);
    go(view(panel), { view: 'screen', id: 'salon' });
    await settle(panel);

    await press(panel, view(panel).shadowRoot!, 'Settings');

    expect(view(panel).localName).toBe('zellige-ed-screen-settings');
    expect(words(page(panel).querySelector('h1'))).toBe('Salon');
    expect(words(page(panel))).toContain('Screen settings');

    await press(panel, page(panel), 'Back');

    expect(view(panel).localName).toBe('zellige-ed-screen');
  });

  it('is the page of a screen that exists: otherwise the list is shown', async () => {
    const panel = await openSettings(new FakeSettings(), 'nowhere');

    expect(view(panel).localName).toBe('zellige-ed-list');
  });

  it('says in the bar that the write is saved, as the screen does', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    input(page(panel), 'input[name="mode"][value="dark"]').click();
    await settle(panel);

    expect(words(panel.shadowRoot!.querySelector('zellige-ed-status')!.shadowRoot)).toBe('Saved');
  });
});

describe('what the settings say of the screen', () => {
  it('shows the name, the rooms, the mode, the sleep, the reminder and the header as saved', async () => {
    const panel = await openSettings(new FakeSettings());
    const root = page(panel);

    expect(input(root, 'input[name="name"]').value).toBe('Salon');
    expect(
      Array.from(
        root.querySelectorAll<HTMLInputElement>('input[name="rooms"]:checked'),
        (one) => one.value,
      ),
    ).toEqual(['salon']);
    expect(input(root, 'input[name="mode"]:checked').value).toBe('auto');
    expect(input(root, 'input[name="sleep"]:checked').value).toBe('60');
    expect(input(root, 'input[name="remind"]').checked).toBe(true);
    expect(select(root, 'select[name="temperature"]').value).toBe('sensor.salon_temperature');
    expect(select(root, 'select[name="humidity"]').value).toBe('');
    expect(select(root, 'select[name="third"]').value).toBe('');
  });

  it('shows another screen as it is: the reminder off, no sleep, no room', async () => {
    const panel = await openSettings(new FakeSettings(), 'cuisine');
    const root = page(panel);

    expect(input(root, 'input[name="mode"]:checked').value).toBe('light');
    expect(input(root, 'input[name="sleep"]:checked').value).toBe('never');
    expect(input(root, 'input[name="remind"]').checked).toBe(false);
  });
});

describe('the groups of the page (FR-023)', () => {
  const groups = (panel: Parameters<typeof page>[0]) =>
    Array.from(page(panel).querySelectorAll('.group'), (group) => [
      words(group.querySelector('h2')),
      Array.from(group.querySelectorAll('.rows > details > summary > span:first-child'), words),
    ]);

  it('are « Screen », « Appearance » and the rest, folded, with « Delete » at the foot', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(groups(panel)).toEqual([
      ['Screen', ['Rooms']],
      ['Appearance', []],
      ['Home Assistant dashboard', []],
      ['Panel', []],
      ['More', ['Header', 'Sleep', 'Home Assistant device']],
    ]);
    expect(Array.from(page(panel).querySelectorAll('details'), (row) => row.open)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    const last = Array.from(page(panel).querySelectorAll('fieldset button')).at(-1);
    expect(words(last)).toBe('Delete the screen');
    // The one button in the colour makes a dashboard (specs/007, mockup).
    expect(Array.from(page(panel).querySelectorAll('.btn.primary'), words)).toEqual(['Create']);
  });

  it('say on each folded row what it holds', async () => {
    const panel = await openSettings(new FakeSettings());

    const values = Array.from(page(panel).querySelectorAll('summary .value'), (value) =>
      words(value),
    );

    expect(values).toEqual(['Salon', 'Temperature', '1 min', 'Screen Salon']);
  });

  it('explain nothing in paragraphs', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(page(panel).querySelectorAll('p')).toHaveLength(0);
  });
});

describe('the mode', () => {
  it('offers light, dark and auto, and no theme', async () => {
    const panel = await openSettings(new FakeSettings());
    const root = page(panel);
    const modes = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="mode"]'));

    expect(modes.map((one) => one.value)).toEqual(['light', 'dark', 'auto']);
    expect(words(root).toLowerCase()).not.toContain('theme');
  });

  it('is written at once, and nothing else of the screen changes', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    input(page(panel), 'input[name="mode"][value="dark"]').click();
    await settle(panel);

    expect(saves(server)).toHaveLength(1);
    expect(lastSaved(server)).toEqual({ ...SALON, mode: 'dark' });
    expect(server.writes.at(-1)).toMatchObject({ base_rev: 4 });
    expect(server.callService).not.toHaveBeenCalled();
  });
});

describe('the sleep', () => {
  it('offers 30 s, 1 min, 5 min and never, and 1 minute is the one chosen by default', async () => {
    const panel = await openSettings(new FakeSettings());
    const choices = Array.from(
      page(panel).querySelectorAll<HTMLInputElement>('input[name="sleep"]'),
    );

    expect(choices.map((one) => one.value)).toEqual(['30', '60', '300', 'never']);
    expect(words(page(panel))).toContain('30 s');
    expect(words(page(panel))).toContain('1 min');
    expect(words(page(panel))).toContain('5 min');
    expect(words(page(panel))).toContain('Never');
    expect(choices.find((one) => one.checked)!.value).toBe('60');
  });

  it.each([
    ['30', 30],
    ['300', 300],
    ['never', null],
  ])('writes %s as %s seconds', async (value, seconds) => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    input(page(panel), `input[name="sleep"][value="${value}"]`).click();
    await settle(panel);

    expect(lastSaved(server)).toEqual({ ...SALON, sleep_after: seconds });
  });

  it('shows a delay that is none of the four as « Custom », and keeps it as it is', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server, 'garage');
    const root = page(panel);

    const custom = input(root, 'input[name="sleep"][value="custom"]');
    expect(custom.checked).toBe(true);
    expect(words(root)).toContain('Custom (90 s)');
    // Looking at it, and touching the other settings, leave it alone.
    input(root, 'input[name="remind"]').click();
    await settle(panel);
    expect(lastSaved(server)).toEqual({ ...GARAGE, remind_lights: false });
    expect(lastSaved(server).sleep_after).toBe(90);

    // Touching « Custom » itself changes nothing either.
    const before = saves(server).length;
    input(page(panel), 'input[name="sleep"][value="custom"]').click();
    await settle(panel);
    expect(saves(server)).toHaveLength(before);

    input(page(panel), 'input[name="sleep"][value="300"]').click();
    await settle(panel);
    expect(lastSaved(server).sleep_after).toBe(300);
    expect(input(page(panel), 'input[name="sleep"][value="custom"]')).toBeNull();
  });

  it('shows no « Custom » when the delay is one of the four', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(page(panel).querySelector('input[name="sleep"][value="custom"]')).toBeNull();
  });
});

describe('« Remind me of the lights left on »', () => {
  it('is written as soon as it is switched', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    input(page(panel), 'input[name="remind"]').click();
    await settle(panel);
    expect(lastSaved(server)).toEqual({ ...SALON, remind_lights: false });

    input(page(panel), 'input[name="remind"]').click();
    await settle(panel);
    expect(lastSaved(server)).toEqual({ ...SALON, remind_lights: true });
  });
});

describe('the header', () => {
  it('offers the sensors of the room first, then the others, in each of the three places', async () => {
    const panel = await openSettings(new FakeSettings());
    const root = page(panel);

    const offered = options(select(root, 'select[name="temperature"]'));
    expect(offered[0]).toEqual(['', 'None']);
    expect(offered.slice(1, 5).map(([id]) => id)).toEqual([
      'sensor.salon_co2',
      'sensor.salon_humidity',
      'sensor.salon_power',
      'sensor.salon_temperature',
    ]);
    expect(offered.slice(5).every(([, name]) => name!.includes('('))).toBe(true);
    // Any measure goes in any place.
    expect(options(select(root, 'select[name="humidity"]'))).toEqual(offered);
    expect(options(select(root, 'select[name="third"]'))).toEqual(offered);
  });

  it('only offers what the catalog says may be in the header: never a battery or a signal', async () => {
    const panel = await openSettings(new FakeSettings());
    const offered = Array.from(page(panel).querySelectorAll('select option'), (one) =>
      words(one).toLowerCase(),
    );

    expect(offered.some((word) => /battery|signal|problem|energy/.test(word))).toBe(false);
  });

  it('puts every sensor in one list when the screen has no room', async () => {
    const panel = await openSettings(new FakeSettings(), 'garage');
    const offered = options(select(page(panel), 'select[name="humidity"]'));

    expect(offered).toContainEqual(['sensor.cave_humidity', 'Cave humidity (Cave)']);
    expect(offered).toContainEqual(['sensor.salon_temperature', 'Salon temperature (Salon)']);
  });

  it('says on its folded line what is chosen, not the places of the header', async () => {
    const panel = await openSettings(new FakeSettings());
    const said = () => words(page(panel).querySelectorAll('summary .value')[1]!);

    expect(said()).toBe('Temperature');
    await choose(panel, select(page(panel), 'select[name="third"]'), 'sensor.salon_co2');
    expect(said()).toBe('Temperature and CO₂');
  });

  it('writes the sensor chosen, and null for none', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await choose(panel, select(page(panel), 'select[name="humidity"]'), 'sensor.salon_humidity');
    expect(lastSaved(server)).toEqual({
      ...SALON,
      header: {
        temperature: 'sensor.salon_temperature',
        humidity: 'sensor.salon_humidity',
        third: null,
      },
    });

    await choose(panel, select(page(panel), 'select[name="third"]'), 'sensor.salon_co2');
    expect(lastSaved(server).header.third).toBe('sensor.salon_co2');

    await choose(panel, select(page(panel), 'select[name="temperature"]'), '');
    expect(lastSaved(server).header).toEqual({
      temperature: null,
      humidity: 'sensor.salon_humidity',
      third: 'sensor.salon_co2',
    });
  });

  it('keeps a sensor the catalog no longer knows, as it was chosen, until another is', async () => {
    const server = new FakeSettings();
    server.catalog = { ...server.catalog, sensors: [] };
    const panel = await openSettings(server);
    const field = select(page(panel), 'select[name="temperature"]');

    expect(field.value).toBe('sensor.salon_temperature');
    expect(options(field).map(([id]) => id)).toEqual(['', 'sensor.salon_temperature']);
    expect(saves(server)).toHaveLength(0);
  });
});

describe('the name', () => {
  it('is written when it is whole, as typed', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await typeIn(panel, input(page(panel), 'input[name="name"]'), 'Grand salon');

    expect(lastSaved(server)).toEqual({ ...SALON, name: 'Grand salon' });
    expect(words(page(panel).querySelector('h1'))).toBe('Grand salon');
  });

  it('holds at most a hundred characters', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(input(page(panel), 'input[name="name"]').maxLength).toBe(100);
  });

  it('is never written empty or made of spaces, and says so', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await typeIn(panel, input(page(panel), 'input[name="name"]'), '   ');

    expect(saves(server)).toHaveLength(0);
    expect(page(panel).querySelector('.invalid')).not.toBeNull();
    expect(words(page(panel))).toContain('1 to 100 characters');
  });

  it('is never written when another screen has it, whatever the capitals, accents and spaces', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await typeIn(panel, input(page(panel), 'input[name="name"]'), ' CUISINE ');

    expect(saves(server)).toHaveLength(0);
    expect(words(page(panel))).toContain('Another screen already has this name.');
  });

  it('may be its own name again, with other capitals', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await typeIn(panel, input(page(panel), 'input[name="name"]'), 'SALON');

    expect(lastSaved(server).name).toBe('SALON');
  });

  it('keeps what was typed, and why it is refused, until another name is typed', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await typeIn(panel, input(page(panel), 'input[name="name"]'), 'Cuisine');
    expect(input(page(panel), 'input[name="name"]').value).toBe('Cuisine');
    expect(words(page(panel).querySelector('h1'))).toBe('Salon');

    await typeIn(panel, input(page(panel), 'input[name="name"]'), 'Cuisine bis');
    expect(page(panel).querySelector('.invalid')).toBeNull();
    expect(lastSaved(server).name).toBe('Cuisine bis');
  });
});

describe('the rooms', () => {
  const rooms = (panel: Parameters<typeof page>[0]) =>
    Array.from(page(panel).querySelectorAll<HTMLInputElement>('input[name="rooms"]'));
  const room = (panel: Parameters<typeof page>[0], id: string) =>
    rooms(panel).find((one) => one.value === id)!;
  const tick = async (panel: Parameters<typeof page>[0], id: string) => {
    room(panel, id).click();
    await settle(panel);
  };
  const summary = (panel: Parameters<typeof page>[0]) =>
    words(page(panel).querySelector('.rooms-row summary .value'));

  it('lists those of the house, the ones of the screen ticked', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(rooms(panel).map((one) => [words(one.closest('label')), one.checked])).toEqual([
      ['Bureau', false],
      ['Cave', false],
      ['Cuisine', false],
      ['Entrée', false],
      ['Salon', true],
    ]);
    expect(summary(panel)).toBe('Salon');
  });

  it('takes several, without moving a single tile', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await tick(panel, 'bureau');

    expect(lastSaved(server)).toEqual({ ...SALON, area_ids: ['salon', 'bureau'] });
    expect(lastSaved(server).pages).toEqual(SALON.pages);
    expect(summary(panel)).toBe('Salon and Bureau');
    expect(() => button(page(panel), 'Regenerate from the rooms')).not.toThrow();
  });

  it('can all be taken off: the screen is of the whole house then', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await tick(panel, 'salon');

    expect(lastSaved(server).area_ids).toEqual([]);
    expect(summary(panel)).toBe('No room');
    expect(() => button(page(panel), 'Regenerate from the room')).toThrow();
  });
});

describe('the panels that show the screen', () => {
  const withPanels = (...ids: Array<[string, number]>) => {
    const server = new FakeSettings();
    server.panels = {
      now: '2026-12-22T09:40:12+00:00',
      panels: ids.map(([id, number]) =>
        panelOf(id, number, { screen_id: 'salon', seen_at: '2026-12-22T09:40:00+00:00' }),
      ),
    };
    return server;
  };
  const group = (panel: Parameters<typeof page>[0]) =>
    page(panel).querySelector<HTMLElement>('.panels-group')!;
  const actions = (panel: Parameters<typeof page>[0]) =>
    Array.from(group(panel).querySelectorAll('zellige-ed-panel-action'), (one) =>
      words(one.shadowRoot!.querySelector('button')),
    );

  it('says which one is there and whether it is online, with its ways out', async () => {
    const panel = await openSettings(withPanels(['k3m9x2q7v1b8n4c6', 1]));

    expect(words(group(panel).querySelector('strong'))).toBe('Panel 1');
    expect(words(group(panel).querySelector('zellige-ed-presence')!.shadowRoot)).toBe('Online');
    expect(actions(panel)).toEqual(['Delete', 'Unlink the panel']);
    expect(button(group(panel), 'Connect a panel')).toBeDefined();
  });

  it('gives each of several panels its own ways out', async () => {
    const panel = await openSettings(withPanels(['k3m9x2q7v1b8n4c6', 1], ['b7d2f9a4c1e8m5q3', 2]));

    expect(actions(panel)).toEqual(['Unlink the panel', 'Delete', 'Unlink the panel', 'Delete']);
  });

  it('unlinks the panel of the screen, which then has none', async () => {
    const server = withPanels(['k3m9x2q7v1b8n4c6', 1]);
    const panel = await openSettings(server);

    group(panel)
      .querySelectorAll('zellige-ed-panel-action')[1]!
      .shadowRoot!.querySelector('button')!
      .click();
    await settle(panel);

    expect(server.writes).toContainEqual({
      type: 'zellige/panels/dissociate',
      panel_id: 'k3m9x2q7v1b8n4c6',
    });
    expect(words(group(panel).querySelector('zellige-ed-presence')!.shadowRoot)).toBe('No panel');
  });

  it('says « No panel » for a screen that nobody shows, and leads to the guide', async () => {
    const panel = await openSettings(new FakeSettings(), 'cuisine');

    expect(words(group(panel).querySelector('zellige-ed-presence')!.shadowRoot)).toBe('No panel');
    expect(actions(panel)).toEqual([]);
    await press(panel, page(panel), 'Connect a panel');
    expect(view(panel).localName).toBe('zellige-ed-panels');
  });
});

describe('when nothing can be written', () => {
  it('greys every choice while the connection is down, and writes nothing', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);
    server.connected = false;
    panel.hass = server.hass({ connected: false });
    await settle(panel);

    expect(page(panel).querySelector('fieldset')!.disabled).toBe(true);
    expect(button(page(panel), 'Delete the screen').closest('fieldset')!.disabled).toBe(true);
    expect(saves(server)).toHaveLength(0);
  });

  it('greys every choice once the screen changed elsewhere', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    const changed: Screen = { ...KITCHEN, id: 'salon', name: 'Salon', rev: 9 };
    server.setLayout({ ...server.layout, screens: [changed, ...server.layout.screens.slice(1)] });
    await settle(panel);

    expect(page(panel).querySelector('fieldset')!.disabled).toBe(true);
  });
});

describe('the editor and the devices', () => {
  it('only ever writes screens: no command reaches a device, whatever is changed', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    input(page(panel), 'input[name="mode"][value="light"]').click();
    input(page(panel), 'input[name="remind"]').click();
    page(panel).querySelector<HTMLInputElement>('input[name="rooms"][value="cave"]')!.click();
    await settle(panel);

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.writes.every((write) => write.type === 'zellige/screens/save')).toBe(true);
  });
});
