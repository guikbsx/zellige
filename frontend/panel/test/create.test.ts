// @vitest-environment happy-dom
// The window « New screen » (tasks.md, T071; FR-013; specs/006-home-screens, FR-010, FR-012 and
// FR-042): none, one or several rooms, the name they propose, the format, one button that says
// what the screen will have, and the link to start it empty. The mode is not asked.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { nameOfRooms } from '../src/create/names';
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
  it('lists every room, those that have a screen too, with the devices a screen would place', () => {
    expect(roomChoices(HOUSE, LAYOUT)).toEqual([
      { id: 'bureau', name: 'Bureau', devices: 4, taken: false },
      { id: 'cave', name: 'Cave', devices: 0, taken: false },
      { id: 'cuisine', name: 'Cuisine', devices: 2, taken: true },
      { id: 'entree', name: 'Entrée', devices: 2, taken: false },
      { id: 'salon', name: 'Salon', devices: 4, taken: false },
    ]);
  });

  it('counts a device once, never a scene, an action or what is found by hand', () => {
    const catalog: Catalog = {
      areas: [{ id: 'loft', name: 'Loft', floor_id: null }],
      entities: [
        entityOf('light.one', 'loft'),
        entityOf('scene.one', 'loft'),
        entityOf('script.one', 'loft'),
        entityOf('switch.two', 'loft', { why: 'secondary', level: 2 }),
        entityOf('light.elsewhere', 'attic'),
        entityOf('light.nowhere', null),
      ],
      floors: [],
      labels: [],
      integrations: [],
      sensors: [],
    };

    expect(roomChoices(catalog, layoutOf())).toEqual([
      { id: 'loft', name: 'Loft', devices: 1, taken: false },
    ]);
  });

  it('says what will be placed for all the rooms chosen: by domain, then scenes and actions', () => {
    expect(placedIn(HOUSE, ['salon'])).toEqual([
      ['light', 2],
      ['switch', 1],
      ['climate', 1],
      ['scene', 1],
      ['script', 1],
    ]);
    expect(placedIn(HOUSE, ['salon', 'entree'])).toEqual([
      ['light', 3],
      ['switch', 1],
      ['climate', 1],
      ['lock', 1],
      ['scene', 1],
      ['script', 1],
    ]);
  });

  it('writes the rooms as a sentence lists them, the next ones in small letters', () => {
    expect(nameOfRooms(['Salon', 'Salle à manger'], 'fr')).toBe('Salon et salle à manger');
    expect(nameOfRooms(['Living room', 'Kitchen', 'TV room'], 'en')).toBe(
      'Living room, kitchen, and TV room',
    );
  });
});

describe('the window', () => {
  const create = (window: ZelligeEdNewScreen) =>
    root(window).querySelector<HTMLButtonElement>('.create')!;
  const checked = (window: ZelligeEdNewScreen) =>
    radios(window, 'room')
      .filter((one) => one.checked)
      .map((one) => one.value);
  const name = (window: ZelligeEdNewScreen) =>
    root(window).querySelector<HTMLInputElement>('input[name="name"]')!;

  it('opens as a modal window with its title, and a way to close it', async () => {
    const window = await mount();

    const dialog = root(window).querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(words(root(window).querySelector('h2'))).toBe('New screen');
    expect(dialog.getAttribute('aria-labelledby')).toBe(root(window).querySelector('h2')!.id);
    expect(root(window).querySelector('button[aria-label="Close"]')).not.toBeNull();
  });

  it('asks the rooms, the name and the format, with one button and a link to start empty', async () => {
    const window = await mount();

    expect(Array.from(root(window).querySelectorAll('legend'), words)).toEqual([
      'Which rooms?',
      'Which format?',
    ]);
    expect(radios(window, 'room').every((one) => one.type === 'checkbox')).toBe(true);
    expect(root(window).querySelectorAll('.btn.primary')).toHaveLength(1);
    expect(words(root(window).querySelector('.other'))).toBe('Or start from an empty screen');
    expect(words(root(window))).toContain(
      'No room ticked: a screen of your own, for the whole house.',
    );
  });

  it('lists every room with something to place, one that has a screen too', async () => {
    const window = await mount();

    expect(radios(window, 'room').map(labelOf)).toEqual([
      'Bureau 4 devices',
      'Cuisine 2 devices',
      'Entrée 2 devices',
      'Salon 4 devices',
    ]);
  });

  it('writes one device, not one devices', async () => {
    const catalog: Catalog = {
      areas: [{ id: 'loft', name: 'Loft', floor_id: null }],
      entities: [entityOf('light.one', 'loft')],
      floors: [],
      labels: [],
      integrations: [],
      sensors: [],
    };
    const window = await mount({ catalog, layout: layoutOf() });

    expect(radios(window, 'room').map(labelOf)).toEqual(['Loft 1 device']);
    expect(words(create(window))).toBe('See the proposal with 1 device');
  });

  it('starts on the first room without a screen, and names the screen after it', async () => {
    const window = await mount();

    expect(checked(window)).toEqual(['bureau']);
    expect(name(window).value).toBe('Bureau');
    expect(words(create(window))).toBe('See the proposal with 4 devices');
  });

  it('takes several rooms, in the order they were ticked, and says how many', async () => {
    const window = await mount();

    await choose(window, 'room', 'salon');

    expect(checked(window)).toEqual(['bureau', 'salon']);
    expect(name(window).value).toBe('Bureau and salon');
    expect(words(create(window))).toBe('See the proposal: 2 rooms, 8 devices');
  });

  it('proposes a name that no screen has, and keeps the one the person writes', async () => {
    const window = await mount();
    await choose(window, 'room', 'bureau');
    await choose(window, 'room', 'cuisine');
    // The kitchen has its screen: a second one takes a number.
    expect(name(window).value).toBe('Cuisine 2');

    name(window).value = 'My kitchen';
    name(window).dispatchEvent(new Event('input'));
    await choose(window, 'room', 'entree');

    expect(name(window).value).toBe('My kitchen');
  });

  it('asks no mode: a new screen follows the sun', async () => {
    const window = await mount();

    expect(radios(window, 'mode')).toEqual([]);
  });

  it('asks for the rooms, the name and the format that were chosen', async () => {
    const window = await mount();
    const generated = listen<unknown>(window, 'zellige-ed-new-generate');

    await choose(window, 'room', 'salon');
    await choose(window, 'format', 'portrait');
    create(window).click();

    expect(generated).toEqual([
      { areaIds: ['bureau', 'salon'], name: 'Bureau and salon', format: 'portrait' },
    ]);
  });

  it('makes a screen of the whole house without a room, once it has a name', async () => {
    const window = await mount();
    const empty = listen<unknown>(window, 'zellige-ed-new-empty');
    await choose(window, 'room', 'bureau');

    expect(words(create(window))).toBe('Create the screen');
    expect(create(window).disabled).toBe(true);
    expect(root(window).querySelector('.other')).toBeNull();
    name(window).value = 'Hall';
    name(window).dispatchEvent(new Event('input'));
    await window.updateComplete;
    create(window).click();

    expect(empty).toEqual([{ name: 'Hall', areaIds: [], format: 'square' }]);
  });

  it('starts empty with the rooms ticked, by the link', async () => {
    const window = await mount();
    const empty = listen<unknown>(window, 'zellige-ed-new-empty');

    root(window).querySelector<HTMLButtonElement>('.other')!.click();

    expect(empty).toEqual([{ name: 'Bureau', areaIds: ['bureau'], format: 'square' }]);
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

  it('says why when no room has a device, and still creates an empty screen', async () => {
    const window = await mount({
      catalog: {
        areas: [{ id: 'cave', name: 'Cave', floor_id: null }],
        entities: [],
        floors: [],
        labels: [],
        integrations: [],
        sensors: [],
      },
      layout: layoutOf(),
    });

    expect(words(root(window).querySelector('.stuck'))).toBe('No room has a device to place.');
    expect(radios(window, 'room')).toEqual([]);
    expect(words(create(window))).toBe('Create the screen');
  });

  it('says why when Home Assistant has no room', async () => {
    const window = await mount({
      catalog: { areas: [], entities: [], floors: [], labels: [], integrations: [], sensors: [] },
    });

    expect(words(root(window).querySelector('.stuck'))).toBe('Home Assistant has no room yet.');
    expect(radios(window, 'room')).toEqual([]);
    expect(root(window).querySelector('input[name="name"]')).not.toBeNull();
    expect(root(window).querySelector('.other')).toBeNull();
  });

  it('starts with no room ticked when every room has its screen', async () => {
    const layout = layoutOf(
      ...HOUSE.areas.map((area) => screenOf(area.id, area.name, { area_ids: [area.id] })),
    );
    const window = await mount({ layout });

    expect(radios(window, 'room').some((one) => one.checked)).toBe(false);
    expect(radios(window, 'room')).not.toEqual([]);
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
    await choose(window, 'room', 'salon');

    expect(words(root(window).querySelector('h2'))).toBe('Nouvel écran');
    expect(Array.from(root(window).querySelectorAll('legend'), words)).toEqual([
      'Quelles pièces ?',
      'Quel format ?',
    ]);
    expect(radios(window, 'room').map(labelOf)).toEqual([
      'Bureau 4 appareils',
      'Cuisine 2 appareils',
      'Entrée 2 appareils',
      'Salon 4 appareils',
    ]);
    expect(words(root(window).querySelector('.create'))).toBe(
      'Voir la proposition : 2 pièces, 8 appareils',
    );
    expect(words(root(window))).toContain("Nom de l'écran");
    expect(words(root(window).querySelector('.other'))).toBe("Ou partir d'un écran vide");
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
