// @vitest-environment happy-dom
// The window « New screen » (tasks.md, T071; FR-013; mockup ED-2): the two starting points,
// the rooms that have no screen, the mode, and what will be placed.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Mode } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { placedIn, roomChoices } from '../src/create/rooms';
import { ZelligeEdNewScreen } from '../src/create/new-screen';
import { entityOf, HOUSE, KITCHEN_SCREEN } from './fake-create';
import { FakeZellige, layoutOf, screenOf } from './fake-zellige';

const server = new FakeZellige();

const LAYOUT = layoutOf(KITCHEN_SCREEN);

interface Given {
  catalog?: Catalog | undefined;
  layout?: Layout;
  language?: 'en' | 'fr';
  connected?: boolean;
}

async function mount(given: Given = {}) {
  // « catalog: undefined » is a catalog still on its way, not an absent argument.
  const catalog = 'catalog' in given ? given.catalog : HOUSE;
  const { layout = LAYOUT, language = 'en', connected = true } = given;
  const window = document.createElement('zellige-ed-new-screen') as ZelligeEdNewScreen;
  window.hass = server.hass({ language, connected }) as Hass;
  window.localize = homeAssistantLocalize(language);
  window.catalog = catalog;
  window.layout = layout;
  document.body.append(window);
  await window.updateComplete;
  return window;
}

const root = (window: ZelligeEdNewScreen) => window.shadowRoot!;
const words = (node: Node | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim();
const radios = (window: ZelligeEdNewScreen, name: string) =>
  Array.from(root(window).querySelectorAll<HTMLInputElement>(`input[name="${name}"]`));
const radio = (window: ZelligeEdNewScreen, name: string, value: string) =>
  radios(window, name).find((one) => one.value === value)!;
const labelOf = (input: HTMLInputElement) => words(input.closest('label'));
const button = (window: ZelligeEdNewScreen, label: string) =>
  Array.from(root(window).querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  )!;
const choose = async (window: ZelligeEdNewScreen, name: string, value: string) => {
  radio(window, name, value).click();
  await window.updateComplete;
};

function listen<Detail>(window: ZelligeEdNewScreen, type: string) {
  const heard: Detail[] = [];
  window.addEventListener(type, (event) => heard.push((event as CustomEvent<Detail>).detail));
  return heard;
}

beforeEach(() => {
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
});

describe('the rooms to start from', () => {
  it('keeps the rooms that have no screen, with the devices a screen would place', () => {
    expect(roomChoices(HOUSE, LAYOUT)).toEqual({
      free: [
        { id: 'bureau', name: 'Bureau', devices: 4 },
        { id: 'cave', name: 'Cave', devices: 0 },
        { id: 'entree', name: 'Entrée', devices: 2 },
        { id: 'salon', name: 'Salon', devices: 4 },
      ],
      taken: [{ id: 'cuisine', name: 'Cuisine', devices: 2 }],
    });
  });

  it('counts a device once, never a scene, an action or what is found by hand', () => {
    const catalog: Catalog = {
      areas: [{ id: 'loft', name: 'Loft' }],
      entities: [
        entityOf('light.one', 'loft'),
        entityOf('scene.one', 'loft'),
        entityOf('script.one', 'loft'),
        entityOf('switch.two', 'loft', { why: 'secondary', level: 2 }),
        entityOf('light.elsewhere', 'attic'),
        entityOf('light.nowhere', null),
      ],
      sensors: [],
    };

    expect(roomChoices(catalog, layoutOf()).free).toEqual([
      { id: 'loft', name: 'Loft', devices: 1 },
    ]);
  });

  it('says what will be placed: by domain, then the scenes and the actions', () => {
    expect(placedIn(HOUSE, 'salon')).toEqual({
      counts: [
        ['light', 2],
        ['switch', 1],
        ['climate', 1],
        ['scene', 1],
        ['script', 1],
      ],
      lightsOff: true,
    });
    expect(placedIn(HOUSE, 'entree').counts).toEqual([
      ['light', 1],
      ['lock', 1],
    ]);
  });

  it('offers « All lights off » only to a room that has a light the wall would count', () => {
    const catalog: Catalog = {
      areas: [{ id: 'loft', name: 'Loft' }],
      entities: [
        entityOf('light.set', 'loft', { why: 'config', level: 2 }),
        entityOf('switch.plug', 'loft'),
      ],
      sensors: [],
    };

    expect(placedIn(catalog, 'loft').lightsOff).toBe(false);
    expect(
      placedIn(
        {
          ...catalog,
          entities: [entityOf('light.second', 'loft', { why: 'secondary', level: 2 })],
        },
        'loft',
      ).lightsOff,
    ).toBe(true);
  });
});

describe('the window', () => {
  it('opens as a modal window with its title, and a way to close it', async () => {
    const window = await mount();

    const dialog = root(window).querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(words(root(window).querySelector('h2'))).toBe('New screen');
    expect(dialog.getAttribute('aria-labelledby')).toBe(root(window).querySelector('h2')!.id);
    expect(button(window, 'Cancel')).toBeDefined();
    expect(root(window).querySelector('button[aria-label="Close"]')).not.toBeNull();
  });

  it('offers two starting points, from a room first and chosen', async () => {
    const window = await mount();

    expect(radios(window, 'start').map((one) => one.value)).toEqual(['room', 'empty']);
    expect(labelOf(radio(window, 'start', 'room'))).toBe(
      'From a room Its devices are placed for you, then you adjust them.',
    );
    expect(radio(window, 'start', 'room').checked).toBe(true);
    expect(radio(window, 'start', 'empty').checked).toBe(false);
  });

  it('lets the empty screen be chosen, and says what it is', async () => {
    const window = await mount();

    const empty = radio(window, 'start', 'empty');
    expect(empty.disabled).toBe(false);
    expect(labelOf(empty)).toBe('Empty screen A blank page that you fill yourself.');
  });

  it('lists the rooms without a screen, each with its devices', async () => {
    const window = await mount();

    expect(radios(window, 'room').map(labelOf)).toEqual([
      'Bureau 4 devices',
      'Cave 0 devices',
      'Entrée 2 devices',
      'Salon 4 devices',
    ]);
  });

  it('writes one device, not one devices', async () => {
    const catalog: Catalog = {
      areas: [{ id: 'loft', name: 'Loft' }],
      entities: [entityOf('light.one', 'loft')],
      sensors: [],
    };

    expect(radios(await mount({ catalog, layout: layoutOf() }), 'room').map(labelOf)).toEqual([
      'Loft 1 device',
    ]);
  });

  it('names the rooms that have their screen already', async () => {
    const window = await mount();

    expect(words(root(window).querySelector('.taken'))).toBe('Cuisine already has its screen.');
  });

  it('names several rooms in one sentence', async () => {
    const layout = layoutOf(
      screenOf('salon', 'Salon', { area_id: 'salon' }),
      screenOf('bureau', 'Bureau', { area_id: 'bureau' }),
      screenOf('cuisine', 'Cuisine', { area_id: 'cuisine' }),
    );
    const window = await mount({ layout });

    expect(words(root(window).querySelector('.taken'))).toBe(
      'Bureau, Cuisine, and Salon already have their screens.',
    );
  });

  it('starts on the first room that has a device', async () => {
    const window = await mount();

    expect(
      radios(window, 'room')
        .filter((one) => one.checked)
        .map((one) => one.value),
    ).toEqual(['bureau']);
  });

  it('offers the three modes, auto first chosen, and says what auto does', async () => {
    const window = await mount();

    expect(radios(window, 'mode').map((one) => [one.value, labelOf(one), one.checked])).toEqual([
      ['light', 'Light', false],
      ['dark', 'Dark', false],
      ['auto', 'Auto', true],
    ]);
    expect(words(root(window).querySelector('.mode-hint'))).toBe(
      'Auto: dark from sunset to sunrise.',
    );

    await choose(window, 'mode', 'dark');

    expect(radio(window, 'mode', 'dark').checked).toBe(true);
    expect(root(window).querySelector('.mode-hint')).toBeNull();
  });

  it('announces what will be placed, in the words of each device', async () => {
    const window = await mount();

    expect(words(root(window).querySelector('.placed'))).toBe(
      'Will be placed: 1 light, 1 plug, 1 shutter, 1 heater, All lights off.',
    );

    await choose(window, 'room', 'salon');

    expect(words(root(window).querySelector('.placed'))).toBe(
      'Will be placed: 2 lights, 1 plug, 1 heater, 1 scene, 1 action, All lights off.',
    );
    expect(words(root(window).querySelector('.then'))).toBe(
      'After that, the screen no longer changes without you.',
    );
  });

  it('offers « All lights off » only to a room with a light', async () => {
    const window = await mount();
    await choose(window, 'room', 'entree');

    expect(words(root(window).querySelector('.placed'))).toBe(
      'Will be placed: 1 light, 1 lock, All lights off.',
    );

    const bare = await mount({
      catalog: {
        areas: [{ id: 'loft', name: 'Loft' }],
        entities: [entityOf('switch.one', 'loft')],
        sensors: [],
      },
      layout: layoutOf(),
    });

    expect(words(root(bare).querySelector('.placed'))).toBe('Will be placed: 1 plug.');
  });

  it('generates the room and the mode that were chosen', async () => {
    const window = await mount();
    const generated = listen<{ areaId: string; mode: Mode }>(window, 'zellige-ed-new-generate');

    await choose(window, 'room', 'salon');
    await choose(window, 'mode', 'light');
    button(window, 'Generate the screen').click();

    expect(generated).toEqual([{ areaId: 'salon', mode: 'light', format: 'square' }]);
  });

  it('asks for auto when the mode was not touched', async () => {
    const window = await mount();
    const generated = listen<{ areaId: string; mode: Mode }>(window, 'zellige-ed-new-generate');

    button(window, 'Generate the screen').click();

    expect(generated).toEqual([{ areaId: 'bureau', mode: 'auto', format: 'square' }]);
  });

  it('closes by « Cancel », by the cross, by Escape and by a touch on the backdrop', async () => {
    const window = await mount();
    const closed = listen<undefined>(window, 'zellige-ed-new-cancel');
    const dialog = root(window).querySelector('dialog')!;

    button(window, 'Cancel').click();
    root(window).querySelector<HTMLElement>('button[aria-label="Close"]')!.click();
    const escape = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escape);
    dialog.click();

    expect(closed).toHaveLength(4);
    // The window is not closed by the browser: the page decides what comes next.
    expect(escape.defaultPrevented).toBe(true);
  });

  it('does not close when what is inside the window is touched', async () => {
    const window = await mount();
    const closed = listen<undefined>(window, 'zellige-ed-new-cancel');

    root(window).querySelector<HTMLElement>('h2')!.click();
    radio(window, 'mode', 'dark').click();

    expect(closed).toEqual([]);
  });
});

describe('what cannot be generated', () => {
  it('greys « Generate » for a room without a device, and says why', async () => {
    const window = await mount();
    await choose(window, 'room', 'cave');

    expect(radio(window, 'room', 'cave').checked).toBe(true);
    expect((button(window, 'Generate the screen') as HTMLButtonElement).disabled).toBe(true);
    expect(words(root(window).querySelector('.placed'))).toBe('This room has no device to place.');
    expect(root(window).querySelector('.then')).toBeNull();
  });

  it('does not generate when « Generate » is touched without a room', async () => {
    const window = await mount({
      catalog: { ...HOUSE, entities: HOUSE.entities.filter((one) => one.area_id !== 'bureau') },
    });
    await choose(window, 'room', 'cave');
    const generated = listen<unknown>(window, 'zellige-ed-new-generate');

    button(window, 'Generate the screen').click();

    expect(generated).toEqual([]);
  });

  it('greys « From a room » and says why when Home Assistant has no room', async () => {
    const window = await mount({ catalog: { areas: [], entities: [], sensors: [] } });

    const room = radio(window, 'start', 'room');
    expect(room.disabled).toBe(true);
    expect(labelOf(room)).toContain('Home Assistant has no room yet.');
    expect(radios(window, 'room')).toEqual([]);
    // Nothing to generate from: the empty screen is the start that is offered.
    expect(radio(window, 'start', 'empty').checked).toBe(true);
    expect(button(window, 'Generate the screen')).toBeUndefined();
  });

  it('says that every room has its screen, and greys « From a room »', async () => {
    const layout = layoutOf(
      ...HOUSE.areas.map((area) => screenOf(area.id, area.name, { area_id: area.id })),
    );
    const window = await mount({ layout });

    expect(radio(window, 'start', 'room').disabled).toBe(true);
    expect(labelOf(radio(window, 'start', 'room'))).toContain('Every room already has its screen.');
    expect(radios(window, 'room')).toEqual([]);
    // The sentence above says it for all of them: no list to repeat.
    expect(root(window).querySelector('.taken')).toBeNull();
    expect(radio(window, 'start', 'empty').checked).toBe(true);
    expect(button(window, 'Generate the screen')).toBeUndefined();
  });

  it('waits for the catalog without saying there is no room', async () => {
    const window = await mount({ catalog: undefined });

    expect(words(root(window))).toContain('Loading…');
    expect(words(root(window))).not.toContain('no room');
    expect(radio(window, 'start', 'room').disabled).toBe(false);
    expect((button(window, 'Generate the screen') as HTMLButtonElement).disabled).toBe(true);
  });

  it('does not ask for anything while the connection is down', async () => {
    const window = await mount({ connected: false });

    expect((button(window, 'Generate the screen') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('in French', () => {
  it('says everything in French, with the words of the mockup', async () => {
    const window = await mount({ language: 'fr' });

    expect(words(root(window).querySelector('h2'))).toBe('Nouvel écran');
    expect(radios(window, 'room').map(labelOf)).toEqual([
      'Bureau 4 appareils',
      'Cave 0 appareil',
      'Entrée 2 appareils',
      'Salon 4 appareils',
    ]);
    expect(words(root(window).querySelector('.taken'))).toBe('Cuisine a déjà son écran.');
    expect(radios(window, 'mode').map(labelOf)).toEqual(['Clair', 'Sombre', 'Auto']);
    expect(words(root(window).querySelector('.mode-hint'))).toBe(
      'Auto : sombre du coucher au lever du soleil.',
    );
    expect(words(root(window).querySelector('.placed'))).toBe(
      'Seront placés : 1 lumière, 1 prise, 1 volet, 1 chauffage, Tout éteindre.',
    );
    expect(words(root(window).querySelector('.then'))).toBe(
      "Ensuite, l'écran ne change plus sans toi.",
    );
    expect(button(window, 'Annuler')).toBeDefined();
    expect(button(window, "Générer l'écran")).toBeDefined();
  });

  it('puts every room of the house in the language of the list', async () => {
    const layout = layoutOf(
      screenOf('salon', 'Salon', { area_id: 'salon' }),
      screenOf('bureau', 'Bureau', { area_id: 'bureau' }),
      screenOf('cuisine', 'Cuisine', { area_id: 'cuisine' }),
    );
    const window = await mount({ language: 'fr', layout });

    expect(words(root(window).querySelector('.taken'))).toBe(
      'Bureau, Cuisine et Salon ont déjà leur écran.',
    );
  });
});

describe('what the window never does', () => {
  it('commands no device and writes nothing', async () => {
    const window = await mount();

    for (const one of Array.from(root(window).querySelectorAll('button'))) one.click();
    for (const one of radios(window, 'room')) one.click();

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.callWS).not.toHaveBeenCalled();
  });
});
