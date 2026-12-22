// @vitest-environment happy-dom
// The window « New screen » (tasks.md, T071; FR-013; specs/005-simplified-screens, FR-024):
// the rooms that have no screen, the format, one button that says how many devices the screen
// will have, and the link to start from nothing. The mode is not asked.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout } from '@zellige/shared/layout';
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
  const create = (window: ZelligeEdNewScreen) =>
    root(window).querySelector<HTMLButtonElement>('.create')!;

  it('opens as a modal window with its title, and a way to close it', async () => {
    const window = await mount();

    const dialog = root(window).querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(words(root(window).querySelector('h2'))).toBe('New screen');
    expect(dialog.getAttribute('aria-labelledby')).toBe(root(window).querySelector('h2')!.id);
    expect(root(window).querySelector('button[aria-label="Close"]')).not.toBeNull();
  });

  it('asks the room, then the format, with one button, and a link to start empty', async () => {
    const window = await mount();

    expect(Array.from(root(window).querySelectorAll('legend'), words)).toEqual([
      'Which room?',
      'Which format?',
    ]);
    expect(root(window).querySelectorAll('.btn.primary')).toHaveLength(1);
    expect(words(root(window).querySelector('.other'))).toBe('Or start from an empty screen');
    expect(radios(window, 'start')).toEqual([]);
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
    const window = await mount({ catalog, layout: layoutOf() });

    expect(radios(window, 'room').map(labelOf)).toEqual(['Loft 1 device']);
    expect(words(create(window))).toBe('Create the screen with 1 device');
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

  it('asks no mode: a new screen follows the sun', async () => {
    const window = await mount();

    expect(radios(window, 'mode')).toEqual([]);
  });

  it('says on the button how many devices the screen will have', async () => {
    const window = await mount();
    expect(words(create(window))).toBe('Create the screen with 4 devices');

    await choose(window, 'room', 'entree');

    expect(words(create(window))).toBe('Create the screen with 2 devices');
  });

  it('asks for the room and the format that were chosen', async () => {
    const window = await mount();
    const generated = listen<{ areaId: string }>(window, 'zellige-ed-new-generate');

    await choose(window, 'room', 'salon');
    await choose(window, 'format', 'portrait');
    create(window).click();

    expect(generated).toEqual([{ areaId: 'salon', format: 'portrait' }]);
  });

  it('closes by the cross, by Escape and by a touch on the backdrop', async () => {
    const window = await mount();
    const closed = listen<undefined>(window, 'zellige-ed-new-cancel');
    const dialog = root(window).querySelector('dialog')!;

    root(window).querySelector<HTMLElement>('button[aria-label="Close"]')!.click();
    const escape = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escape);
    dialog.click();

    expect(closed).toHaveLength(3);
    // The window is not closed by the browser: the page decides what comes next.
    expect(escape.defaultPrevented).toBe(true);
  });

  it('does not close when what is inside the window is touched', async () => {
    const window = await mount();
    const closed = listen<undefined>(window, 'zellige-ed-new-cancel');

    root(window).querySelector<HTMLElement>('h2')!.click();
    radio(window, 'format', 'portrait').click();

    expect(closed).toEqual([]);
  });
});

describe('what cannot be generated', () => {
  const create = (window: ZelligeEdNewScreen) =>
    root(window).querySelector<HTMLButtonElement>('.create')!;

  it('greys the button for a room without a device, and says why', async () => {
    const window = await mount();
    await choose(window, 'room', 'cave');

    expect(radio(window, 'room', 'cave').checked).toBe(true);
    expect(create(window).disabled).toBe(true);
    expect(words(create(window))).toBe('Create the screen');
    expect(words(root(window).querySelector('.placed'))).toBe('This room has no device to place.');
  });

  it('says why when the only free room has no device', async () => {
    const window = await mount({
      catalog: { areas: [{ id: 'cave', name: 'Cave' }], entities: [], sensors: [] },
      layout: layoutOf(),
    });

    expect(create(window).disabled).toBe(true);
    expect(words(root(window).querySelector('.placed'))).toBe('This room has no device to place.');
  });

  it('asks for nothing when the button is touched without a room', async () => {
    const window = await mount({
      catalog: { ...HOUSE, entities: HOUSE.entities.filter((one) => one.area_id !== 'bureau') },
    });
    await choose(window, 'room', 'cave');
    const generated = listen<unknown>(window, 'zellige-ed-new-generate');

    create(window).click();

    expect(generated).toEqual([]);
  });

  it('starts on the empty screen, and says why, when Home Assistant has no room', async () => {
    const window = await mount({ catalog: { areas: [], entities: [], sensors: [] } });

    expect(words(root(window).querySelector('.stuck'))).toBe('Home Assistant has no room yet.');
    expect(radios(window, 'room')).toEqual([]);
    expect(root(window).querySelector('input[name="name"]')).not.toBeNull();
    // There is nothing to go back to.
    expect(root(window).querySelector('.other')).toBeNull();
  });

  it('says that every room has its screen, and starts on the empty one', async () => {
    const layout = layoutOf(
      ...HOUSE.areas.map((area) => screenOf(area.id, area.name, { area_id: area.id })),
    );
    const window = await mount({ layout });

    expect(words(root(window).querySelector('.stuck'))).toBe('Every room already has its screen.');
    expect(radios(window, 'room')).toEqual([]);
    // The sentence above says it for all of them: no list to repeat.
    expect(root(window).querySelector('.taken')).toBeNull();
    expect(root(window).querySelector('input[name="name"]')).not.toBeNull();
  });

  it('waits for the catalog without saying there is no room', async () => {
    const window = await mount({ catalog: undefined });

    expect(words(root(window))).toContain('Loading…');
    expect(words(root(window))).not.toContain('no room');
    expect(create(window).disabled).toBe(true);
  });

  it('does not ask for anything while the connection is down', async () => {
    const window = await mount({ connected: false });

    expect(create(window).disabled).toBe(true);
  });
});

describe('in French', () => {
  it('says everything in French, with the words of the mockup', async () => {
    const window = await mount({ language: 'fr' });

    expect(words(root(window).querySelector('h2'))).toBe('Nouvel écran');
    expect(Array.from(root(window).querySelectorAll('legend'), words)).toEqual([
      'Quelle pièce ?',
      'Quel format ?',
    ]);
    expect(radios(window, 'room').map(labelOf)).toEqual([
      'Bureau 4 appareils',
      'Cave 0 appareil',
      'Entrée 2 appareils',
      'Salon 4 appareils',
    ]);
    expect(words(root(window).querySelector('.taken'))).toBe('Cuisine a déjà son écran.');
    expect(words(root(window).querySelector('.create'))).toBe("Créer l'écran avec 4 appareils");
    expect(words(root(window).querySelector('.other'))).toBe("Ou partir d'un écran vide");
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
