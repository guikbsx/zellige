// @vitest-environment happy-dom
// The empty screen (tasks.md, T132; FR-013, FR-014; specs/006-home-screens, FR-010): a name, the
// rooms ticked or none, the format; the editor opens on one empty page; without a room, « Devices
// from other rooms » is the list.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { emptyScreen } from '../src/create/empty';
import { ZelligeEdNewScreen } from '../src/create/new-screen';
import { blankDraft } from '../src/store/draft';
import type { ZelligePanel } from '../src/zellige-panel';
import '../src/zellige-panel';
import { FakeCreating, HOUSE, KITCHEN_SCREEN } from './fake-create';
import { FakeZellige, layoutOf, screenOf } from './fake-zellige';

const server = new FakeZellige();

interface Given {
  catalog?: Catalog | undefined;
  layout?: Layout;
  language?: 'en' | 'fr';
  connected?: boolean;
  busy?: boolean;
  failure?: string;
}

async function mount(given: Given = {}) {
  const catalog = 'catalog' in given ? given.catalog : HOUSE;
  const { layout = layoutOf(KITCHEN_SCREEN), language = 'en', connected = true } = given;
  const window = document.createElement('zellige-ed-new-screen') as ZelligeEdNewScreen;
  Object.assign(window, {
    hass: server.hass({ language, connected }) as Hass,
    localize: homeAssistantLocalize(language),
    catalog,
    layout,
    busy: given.busy ?? false,
    failure: given.failure,
  });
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
const button = (window: ZelligeEdNewScreen, label: string) =>
  Array.from(root(window).querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  ) as HTMLButtonElement | undefined;
const nameField = (window: ZelligeEdNewScreen) =>
  root(window).querySelector<HTMLInputElement>('input[name="name"]')!;

async function choose(window: ZelligeEdNewScreen, name: string, value: string) {
  radio(window, name, value).click();
  await window.updateComplete;
}

async function write(window: ZelligeEdNewScreen, value: string) {
  nameField(window).value = value;
  nameField(window).dispatchEvent(new Event('input'));
  await window.updateComplete;
}

/** The window with no room ticked: what it creates is a screen of the whole house. */
async function empty(given: Given = {}) {
  const window = await mount(given);
  for (const one of radios(window, 'room').filter((room) => room.checked)) one.click();
  await window.updateComplete;
  return window;
}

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
  document.documentElement.removeAttribute('lang');
  vi.unstubAllGlobals();
});

describe('the screen that is written', () => {
  it('is one empty page, with the name as written, no room and the automatic mode', () => {
    expect(emptyScreen({ name: 'Garage', areaIds: [], format: 'square' })).toEqual({
      ...blankDraft().screen,
      name: 'Garage',
      mode: 'auto',
    });
  });

  it('keeps the rooms, and lets go of the spaces around the name', () => {
    const screen = emptyScreen({ name: '  Garage  ', areaIds: ['salon'], format: 'square' });

    expect(screen).toMatchObject({ name: 'Garage', area_ids: ['salon'], mode: 'auto' });
    expect(screen.pages).toEqual([{ tiles: [] }]);
  });
});

describe('the window, for a screen without a room', () => {
  it('asks for a name of at most 100 characters', async () => {
    const window = await empty();

    expect(nameField(window).maxLength).toBe(100);
    expect(words(nameField(window).closest('label'))).toContain('Name of the screen');
    expect(nameField(window).value).toBe('');
  });

  it('keeps « Create » out of reach until there is a name, spaces not counting', async () => {
    const window = await empty();
    expect(button(window, 'Create the screen')!.disabled).toBe(true);

    await write(window, '   ');
    expect(button(window, 'Create the screen')!.disabled).toBe(true);

    await write(window, 'Garage');
    expect(button(window, 'Create the screen')!.disabled).toBe(false);
  });

  it('says that the name is taken, whatever the capitals and the accents', async () => {
    const window = await empty({
      layout: layoutOf(screenOf('cuisine', 'Cuisine'), KITCHEN_SCREEN),
    });

    for (const name of [' CUISINE ', 'Cuisiné']) {
      await write(window, name);
      expect(words(root(window))).toContain('Another screen already has this name.');
      expect(button(window, 'Create the screen')!.disabled).toBe(true);
    }

    await write(window, 'Cuisine 2');
    expect(words(root(window))).not.toContain('Another screen already has this name.');
    expect(button(window, 'Create the screen')!.disabled).toBe(false);
  });

  it('tells what was written: the name without its spaces, no room and the format', async () => {
    const window = await empty();
    const asked = listen<unknown>(window, 'zellige-ed-new-empty');
    await write(window, '  Garage ');
    await choose(window, 'format', 'portrait');

    button(window, 'Create the screen')!.click();

    expect(asked).toEqual([{ name: 'Garage', areaIds: [], format: 'portrait' }]);
  });

  it('asks for nothing when « Create » is touched without a name', async () => {
    const window = await empty();
    const asked = listen<unknown>(window, 'zellige-ed-new-empty');

    button(window, 'Create the screen')!.click();

    expect(asked).toEqual([]);
  });

  it('waits while the screen is written, and shows why it was refused', async () => {
    const waiting = await empty({ busy: true });
    await write(waiting, 'Garage');
    expect(button(waiting, 'Create the screen')).toBeUndefined();
    expect(button(waiting, 'Creating')!.disabled).toBe(true);

    const refused = await empty({ failure: 'editor_error_name_taken' });
    expect(words(root(refused))).toContain('Another screen already has this name.');
  });

  it('does not ask for anything while the connection is down', async () => {
    const window = await empty({ connected: false });
    await write(window, 'Garage');

    expect(button(window, 'Create the screen')!.disabled).toBe(true);
  });

  it('speaks French when Home Assistant does', async () => {
    const window = await empty({ language: 'fr' });

    expect(words(nameField(window).closest('label'))).toContain("Nom de l'écran");
    expect(button(window, "Créer l'écran")).toBeDefined();
  });
});

async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

const view = (panel: ZelligePanel) => panel.shadowRoot!.querySelector('main')!.firstElementChild!;
const inside = (panel: ZelligePanel, name: string) =>
  view(panel).shadowRoot!.querySelector(name) as HTMLElement | null;
const windowOf = (panel: ZelligePanel) => inside(panel, 'zellige-ed-new-screen')!.shadowRoot!;

function press(node: ParentNode, label: string) {
  const found = Array.from(node.querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  );
  if (!found) throw new Error(`no button « ${label} »`);
  found.click();
}

async function typed(panel: ZelligePanel, name: string) {
  const field = windowOf(panel).querySelector<HTMLInputElement>('input[name="name"]')!;
  field.value = name;
  field.dispatchEvent(new Event('input'));
  await settle(panel);
}

/** The panel on the window « New screen », on « Empty screen ». */
async function emptyWindow(fake = new FakeCreating()) {
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = fake.hass();
  document.body.append(panel);
  await settle(panel);
  press(view(panel).shadowRoot!, 'New screen');
  await settle(panel);
  windowOf(panel)
    .querySelectorAll<HTMLInputElement>('input[name="room"]:checked')
    .forEach((room) => room.click());
  await settle(panel);
  return { fake, panel };
}

describe('creating the empty screen', () => {
  it('writes it, and opens the editor on its one empty page', async () => {
    const { fake, panel } = await emptyWindow();
    await typed(panel, 'Garage');

    press(windowOf(panel), 'Create the screen');
    await settle(panel);

    expect(fake.commands).toEqual(['zellige/screens/create']);
    expect(fake.writes[0]).toEqual({
      type: 'zellige/screens/create',
      screen: { ...blankDraft().screen, name: 'Garage' },
    });
    expect(view(panel).localName).toBe('zellige-ed-screen');
    expect(view(panel).shadowRoot!.querySelector('h1')!.textContent).toBe('Garage');
  });

  it('keeps the window open and says why when the name is taken at the server', async () => {
    const { fake, panel } = await emptyWindow();
    fake.refuseCreate = 'name_taken';
    await typed(panel, 'Garage');

    press(windowOf(panel), 'Create the screen');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-create');
    expect(words(windowOf(panel))).toContain('Another screen already has this name.');
    expect(words(windowOf(panel).querySelector('footer'))).toContain('Create the screen');
  });

  it('serves « Devices from other rooms » as the list of a screen without a room', async () => {
    const { panel } = await emptyWindow();
    await typed(panel, 'Garage');
    press(windowOf(panel), 'Create the screen');
    await settle(panel);

    const list = inside(panel, 'zellige-ed-devices')!.shadowRoot!;

    // Nothing of the house is listed by default: no room says which devices are its own.
    expect(list.querySelectorAll('li')).toHaveLength(0);
    expect(words(list)).toContain('This screen has no room');
    expect(list.querySelector('button[data-picker="device"]')).not.toBeNull();
  });

  it('then takes a device from the choice onto the empty page, and writes the page', async () => {
    const { fake, panel } = await emptyWindow();
    await typed(panel, 'Garage');
    press(windowOf(panel), 'Create the screen');
    await settle(panel);

    press(inside(panel, 'zellige-ed-devices')!.shadowRoot!, 'Devices from other rooms');
    await settle(panel);
    const choice = view(panel).shadowRoot!.querySelector('zellige-ed-device-picker')!;
    const plus = choice.shadowRoot!.querySelector<HTMLButtonElement>('li .plus')!;
    plus.click();
    await settle(panel);

    const save = fake.writes.at(-1) as { type: string; screen: Screen };
    expect(save.type).toBe('zellige/screens/save');
    expect(save.screen.name).toBe('Garage');
    expect(save.screen.pages[0]!.tiles).toHaveLength(1);
    expect(save.screen.pages[0]!.tiles[0]).toMatchObject({ col: 0, row: 0, kind: 'entity' });
    expect(fake.callService).not.toHaveBeenCalled();
  });
});
