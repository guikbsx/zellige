// @vitest-environment happy-dom
// The shell of the editor: what it follows, where it is, what it says when something is wrong
// (tasks.md, T056, T060, T061, T066; FR-001, FR-003, FR-008, FR-055, FR-057).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Screen } from '@zellige/shared/layout';

import type { Saver } from '../src/saving';
import { ZelligePanel } from '../src/zellige-panel';
import { FakeZellige, layoutOf, screenOf } from './fake-zellige';

const FRENCH: Record<string, string> = {
  'component.zellige.config_panel.editor_list_title': 'Écrans',
  'component.zellige.config_panel.editor_common_menu': 'Ouvrir la barre latérale',
};

const french = (extra: Partial<Hass> = {}): Hass => ({
  language: 'fr',
  loadBackendTranslation: async () => (key) => FRENCH[key] ?? '',
  ...extra,
});

async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 4; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

async function mount(properties: Partial<ZelligePanel> = {}) {
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  Object.assign(panel, properties);
  document.body.append(panel);
  await settle(panel);
  return panel;
}

const content = (panel: ZelligePanel) => panel.shadowRoot!;
const menu = (panel: ZelligePanel) => content(panel).querySelector<HTMLElement>('.menu');
const saverOf = (panel: ZelligePanel) => (panel as unknown as { saver: Saver }).saver;
const view = (panel: ZelligePanel) => content(panel).querySelector('main')!.firstElementChild!;
const words = (node: Node) => node.textContent!.replace(/\s+/g, ' ').trim();
const banners = (panel: ZelligePanel) =>
  Array.from(content(panel).querySelectorAll('.banner')).map(words);

const lines = (panel: ZelligePanel) =>
  Array.from(content(panel).querySelectorAll('dl > div')).map((line) => [
    line.querySelector('dt')!.textContent,
    line.querySelector('dd')!.textContent,
  ]);

// The click of a button of a view, whatever the tree it stands in.
function press(root: ParentNode, label: string) {
  const found = Array.from(root.querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  );
  if (!found) throw new Error(`no button « ${label} »`);
  found.click();
}

/** Touches a card of the list, which opens its screen. */
const openCard = (panel: ZelligePanel, at = 0) =>
  view(panel).shadowRoot!.querySelectorAll<HTMLButtonElement>('.card .open')[at]!.click();

// happy-dom lays nothing out: stand in for the observer and the measures.
function fakeSizes() {
  const observed: { resize: () => void; connected: boolean }[] = [];
  let size = { width: 0, height: 0 };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly entry;
      constructor(resize: () => void) {
        this.entry = { resize, connected: false };
        observed.push(this.entry);
      }
      observe() {
        this.entry.connected = true;
      }
      disconnect() {
        this.entry.connected = false;
      }
    },
  );
  vi.spyOn(ZelligePanel.prototype, 'getBoundingClientRect').mockImplementation(
    () => size as DOMRect,
  );
  return {
    observed,
    async resize(panel: ZelligePanel, width: number, height: number) {
      size = { width, height };
      observed.forEach((observer) => observer.connected && observer.resize());
      await settle(panel);
    },
  };
}

const SALON = screenOf('salon', 'Salon');
const CUISINE = screenOf('cuisine', 'Cuisine');

/** A panel on a server that has two screens, opened on the list. */
async function opened(layout = layoutOf(SALON, CUISINE)) {
  const server = new FakeZellige(layout);
  const panel = await mount({ hass: server.hass() });
  return { server, panel };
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
  vi.restoreAllMocks();
});

describe('zellige-panel', () => {
  it('shows English, in light colours, before hass arrives', async () => {
    const panel = await mount();

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(words(view(panel).shadowRoot!)).toBe('Loading…');
    expect(panel.hasAttribute('dark')).toBe(false);
    expect(menu(panel)).toBeNull();
  });

  it('follows the language of hass and announces it', async () => {
    const panel = await mount();

    panel.hass = french();
    await settle(panel);

    expect(menu(panel)).toBeNull();
    expect(document.documentElement.lang).toBe('fr');
  });

  it('reads English, and says so, for any language it has no texts in', async () => {
    const loadBackendTranslation = vi.fn(async () => () => '');
    const panel = await mount({ hass: { language: 'de', loadBackendTranslation } });

    expect(words(view(panel).shadowRoot!)).toBe('Loading…');
    expect(document.documentElement.lang).toBe('en');
  });

  it('takes the words of Home Assistant for the texts of the editor', async () => {
    const server = new FakeZellige(layoutOf(SALON));
    const panel = await mount({ hass: server.hass(french()) });

    expect(
      content(panel).querySelector('zellige-ed-list')!.shadowRoot!.querySelector('h1')!.textContent,
    ).toBe('Écrans');
  });

  it('asks for the texts once per language', async () => {
    const loadBackendTranslation = vi.fn(async () => () => '');
    const panel = await mount({ hass: { language: 'fr', loadBackendTranslation } });

    panel.hass = { language: 'fr', loadBackendTranslation };
    await settle(panel);
    panel.hass = { language: 'de', loadBackendTranslation };
    await settle(panel);

    expect(loadBackendTranslation).toHaveBeenCalledTimes(2);
  });

  it('keeps the newest language when an older answer arrives late', async () => {
    let answerFrench!: () => void;
    const late = new Promise<(key: string) => string>((resolve) => {
      answerFrench = () => resolve(() => 'vieux texte');
    });
    const panel = await mount({
      narrow: true,
      hass: { language: 'fr', loadBackendTranslation: () => late },
    });

    panel.hass = { language: 'en', loadBackendTranslation: async () => () => 'new text' };
    await settle(panel);
    answerFrench();
    await settle(panel);

    expect(menu(panel)!.getAttribute('aria-label')).toBe('new text');
  });

  it.each([
    [{ themes: { darkMode: true } }, true, '#111210'],
    [{ themes: { darkMode: false } }, false, '#f1f2ee'],
    [{ themes: {} }, false, '#f1f2ee'],
    [{}, false, '#f1f2ee'],
  ])('picks the colours from hass %o', async (hass, dark, paper) => {
    const panel = await mount({ hass });

    expect(panel.hasAttribute('dark')).toBe(dark);
    expect(
      content(panel).querySelector<HTMLElement>('.root')!.style.getPropertyValue('--ed-bg'),
    ).toBe(paper);
  });

  it('takes the colour of the installation for its own', async () => {
    const layout = layoutOf(SALON);
    layout.settings.color = '#1B2A6B';
    const { panel } = await opened(layout);

    expect(
      content(panel).querySelector<HTMLElement>('.root')!.style.getPropertyValue('--ed-accent'),
    ).toBe('#1B2A6B');
  });

  it('leaves dark when Home Assistant switches back to light', async () => {
    const panel = await mount({ hass: { themes: { darkMode: true } } });

    panel.hass = { themes: { darkMode: false } };
    await settle(panel);

    expect(panel.hasAttribute('dark')).toBe(false);
  });

  it('offers to open the sidebar on a narrow screen', async () => {
    const panel = await mount({ narrow: true, hass: french() });
    const opened = vi.fn();
    panel.addEventListener('hass-toggle-menu', opened);

    menu(panel)!.click();

    expect(menu(panel)!.getAttribute('aria-label')).toBe('Ouvrir la barre latérale');
    expect(opened).toHaveBeenCalledOnce();
  });

  // Chrome 67, the oldest browser targeted, has no toggleAttribute: a `?attr`
  // binding or a direct call would leave the panel blank there.
  it('renders without toggleAttribute', async () => {
    const original = Element.prototype.toggleAttribute;
    delete (Element.prototype as Partial<Element>).toggleAttribute;

    try {
      const panel = await mount({ narrow: true, hass: { themes: { darkMode: true } } });

      expect(menu(panel)).not.toBeNull();
      expect(panel.hasAttribute('dark')).toBe(true);
    } finally {
      Element.prototype.toggleAttribute = original;
    }
  });

  it('shows the version, the browser and the size of its area', async () => {
    const sizes = fakeSizes();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 Firefox/134.0');
    const panel = await mount({ panel: { config: { version: '1.2.0' } } });

    await sizes.resize(panel, 480.4, 479.6);

    expect(lines(panel)).toEqual([
      ['Version', '1.2.0'],
      ['Browser', 'Firefox 134.0'],
      ['Display area', '480 × 480 px'],
    ]);
  });

  it('follows a change of size', async () => {
    const sizes = fakeSizes();
    const panel = await mount();
    await sizes.resize(panel, 1280, 800);

    await sizes.resize(panel, 800, 1280);

    expect(lines(panel)[2]).toEqual(['Display area', '800 × 1280 px']);
  });

  it('shows a dash for a value it does not have', async () => {
    fakeSizes();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('');

    const panel = await mount({ panel: {} });

    expect(lines(panel).map(([, value]) => value)).toEqual(['—', '—', '—']);
  });

  it('can be loaded twice on the same page', async () => {
    vi.resetModules();

    await expect(import('../src/zellige-panel')).resolves.toBeDefined();
  });
});

describe('what the editor follows (FR-008, B-19)', () => {
  it('asks for the screens, the rooms, the devices, the panels, the suggestions and « Maison »', async () => {
    const { server, panel } = await opened();

    expect(server.asked.slice().sort()).toEqual([
      'zellige/catalog/subscribe',
      'zellige/home/subscribe',
      'zellige/layout/subscribe',
      'zellige/panels/subscribe',
      'zellige/rooms/subscribe',
      'zellige/suggestions/subscribe',
    ]);
    const list = view(panel);
    expect(list.shadowRoot!.querySelectorAll('.card')).toHaveLength(2);
  });

  it('lets go of all six when it leaves the page', async () => {
    const { server, panel } = await opened();

    panel.remove();
    await settle(panel);

    expect(server.unsubscribed).toHaveBeenCalledTimes(6);
  });

  it('says that the connection is lost, greys what it holds, and comes back by itself', async () => {
    const { server, panel } = await opened();

    server.connected = false;
    panel.hass = server.hass();
    await settle(panel);

    expect(banners(panel)).toEqual([
      'Connection lost Nothing is saved while the connection is down. The editor comes back by itself.',
    ]);
    expect(content(panel).querySelector('main')!.className).toBe('offline');
    expect(view(panel).shadowRoot!.querySelectorAll('.card')).toHaveLength(2);

    server.connected = true;
    server.asked.length = 0;
    server.setLayout(layoutOf(SALON, CUISINE, screenOf('chambre', 'Chambre')));
    panel.hass = server.hass();
    await settle(panel);

    expect(banners(panel)).toEqual([]);
    expect(content(panel).querySelector('main')!.className).toBe('');
    expect(server.asked).toHaveLength(6);
    expect(view(panel).shadowRoot!.querySelectorAll('.card')).toHaveLength(3);
  });

  it('is in French when the connection is lost, with the words of the mockups', async () => {
    const server = new FakeZellige(layoutOf(SALON));
    server.connected = false;
    const hass = server.hass({
      language: 'fr',
      loadBackendTranslation: async () => (key) =>
        key.endsWith('editor_common_offline') ? 'Connexion perdue' : '',
    });
    const panel = await mount({ hass });

    expect(banners(panel)[0]).toContain('Connexion perdue');
  });
});

describe('the routes', () => {
  // Home Assistant sets `route` ({ prefix, path }) on the element of a custom panel, with `hass`,
  // `narrow` and `panel`: the place the editor is at must not be a property of that name, or the
  // views have nothing to be drawn from and the page stays blank in a real Home Assistant.
  it('keeps its place when Home Assistant sets its own route on the element', async () => {
    const { panel } = await opened();
    Object.assign(panel, { route: { prefix: '/zellige', path: '' }, narrow: false });
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');

    press(view(panel).shadowRoot!, 'Connect a panel');
    await settle(panel);
    Object.assign(panel, { route: { prefix: '/zellige', path: '' } });
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-panels');
  });

  it('opens the guide of the panels for « Connect a panel », and comes back with « Later »', async () => {
    const { panel } = await opened();

    press(view(panel).shadowRoot!, 'Connect a panel');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-panels');
    expect(view(panel).shadowRoot!.querySelector('h1')!.textContent).toBe('Connect a panel');

    press(view(panel).shadowRoot!, 'Later');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
  });

  it('opens a screen, keeps it open while it is shown, and lets go of it on the way back', async () => {
    const { panel } = await opened();

    openCard(panel);
    await settle(panel);

    expect(saverOf(panel).edit<Screen>({ kind: 'screen', id: 'salon' }, (screen) => screen)).toBe(
      true,
    );

    press(view(panel).shadowRoot!, 'Back');
    await settle(panel);

    expect(saverOf(panel).edit<Screen>({ kind: 'screen', id: 'salon' }, (screen) => screen)).toBe(
      false,
    );
  });

  it('goes back to the list when the screen asked for is not there', async () => {
    const { server, panel } = await opened();
    server.setLayout(layoutOf(CUISINE));
    await settle(panel);

    view(panel).dispatchEvent(
      new CustomEvent('zellige-ed-go', {
        detail: { view: 'screen', id: 'salon' },
        bubbles: true,
        composed: true,
      }),
    );
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
  });
});

describe('what is said of a screen while it is open', () => {
  async function inSalon(layout = layoutOf(SALON, CUISINE)) {
    const t = await opened(layout);
    openCard(t.panel);
    await settle(t.panel);
    return t;
  }

  it('says how the last gesture went, as it goes', async () => {
    const { panel } = await inSalon();
    const status = () =>
      content(panel).querySelector('zellige-ed-status')!.shadowRoot!.textContent!.trim();

    saverOf(panel).edit<Screen>({ kind: 'screen', id: 'salon' }, (screen) => ({
      ...screen,
      name: 'Séjour',
    }));
    await settle(panel);
    expect(status()).toBe('Saved');

    saverOf(panel).edit<Screen>({ kind: 'screen', id: 'salon' }, (screen) => ({
      ...screen,
      name: 'Terrasse',
    }));
    expect(status()).toBe('Saved');
  });

  it('says « Not saved » with the reason and a way to try again', async () => {
    const { server, panel } = await inSalon();
    server.callWS.mockRejectedValueOnce({ code: 'name_taken' });

    saverOf(panel).edit<Screen>({ kind: 'screen', id: 'salon' }, (screen) => ({
      ...screen,
      name: 'Cuisine',
    }));
    await settle(panel);

    const status = content(panel).querySelector('zellige-ed-status')!.shadowRoot!;
    expect(status.textContent).toContain('Not saved');
    expect(status.textContent).toContain('Another screen already has this name.');

    status.querySelector('button')!.click();
    await settle(panel);

    // The dashboards are read beside the writes (specs/007).
    const writes = server.callWS.mock.calls.filter(([message]) =>
      (message.type as string).startsWith('zellige/'),
    );
    expect(writes).toHaveLength(2);
    expect(writes[1]).toEqual(writes[0]);
  });

  it('says it changed elsewhere, and reloads it on request', async () => {
    const { server, panel } = await inSalon();
    const renamed = screenOf('salon', 'Séjour', { rev: 2 });

    server.setLayout(layoutOf(renamed, CUISINE));
    await settle(panel);

    expect(banners(panel)[0]).toContain('This screen changed elsewhere');
    expect(saverOf(panel).edit<Screen>({ kind: 'screen', id: 'salon' }, (screen) => screen)).toBe(
      false,
    );

    press(content(panel), 'Reload');
    await settle(panel);

    expect(banners(panel)).toEqual([]);
    expect(saverOf(panel).current<Screen>({ kind: 'screen', id: 'salon' })!.name).toBe('Séjour');
  });

  it('goes back to the list when the screen was deleted elsewhere and is reloaded', async () => {
    const { server, panel } = await inSalon();

    server.setLayout(layoutOf(CUISINE));
    await settle(panel);
    expect(banners(panel)[0]).toContain('This screen changed elsewhere');

    press(content(panel), 'Reload');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(banners(panel)).toEqual([]);
  });

  it('says once that tiles could not be read, and again each time the screen is opened', async () => {
    const { server, panel } = await opened();
    server.setLayout(layoutOf(SALON, CUISINE), { screens: { salon: 2, cuisine: 1 }, home: 0 });
    await settle(panel);
    expect(banners(panel)).toEqual([]);

    openCard(panel);
    await settle(panel);

    expect(banners(panel)).toEqual([
      '2 tiles could not be read. They will be removed the next time this screen is saved. Got it',
    ]);

    press(content(panel), 'Got it');
    await settle(panel);
    expect(banners(panel)).toEqual([]);

    // Not asked again while the screen stays open, whatever the server sends.
    server.setLayout(layoutOf(SALON, CUISINE), { screens: { salon: 2, cuisine: 1 }, home: 0 });
    await settle(panel);
    expect(banners(panel)).toEqual([]);

    press(view(panel).shadowRoot!, 'Back');
    await settle(panel);
    openCard(panel, 1);
    await settle(panel);

    expect(banners(panel)).toEqual([
      '1 tile could not be read. It will be removed the next time this screen is saved. Got it',
    ]);
  });

  it('says nothing when no tile was lost', async () => {
    const { panel } = await inSalon();

    expect(banners(panel)).toEqual([]);
  });
});

describe('what the editor never does', () => {
  it('commands no device and writes nothing, whatever is pressed in the shell, the list and the settings', async () => {
    const { server, panel } = await opened();

    for (const one of Array.from(view(panel).shadowRoot!.querySelectorAll('button'))) {
      one.click();
      await settle(panel);
      const back = view(panel).shadowRoot!.querySelector('button');
      if (view(panel).localName !== 'zellige-ed-list') back?.click();
      await settle(panel);
    }

    expect(server.callService).not.toHaveBeenCalled();
    // The settings of the installation read the drawings of Home Assistant's icons, to show
    // them: that is the one question, and it changes nothing.
    // And the list reads the dashboards of Home Assistant, which changes nothing either.
    const asked = new Set(server.callWS.mock.calls.map(([message]) => message.type));
    const reading = ['zellige/icons/get', 'lovelace/dashboards/list', 'lovelace/config'];
    expect([...asked].filter((type) => !reading.includes(type as string))).toEqual([]);
    expect(server.lovelace.writes).toEqual([]);
  });
});
