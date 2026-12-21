// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';

import { ZelligePanel } from '../src/zellige-panel';

const FRENCH: Record<string, string> = {
  'component.zellige.config_panel.installed': "Zellige est installé. Aucun écran n'a été créé.",
  'component.zellige.config_panel.menu': 'Ouvrir la barre latérale',
};

const french = (extra: Hass = {}): Hass => ({
  language: 'fr',
  loadBackendTranslation: async () => (key) => FRENCH[key] ?? '',
  ...extra,
});

async function settle(panel: ZelligePanel) {
  await new Promise((resolve) => setTimeout(resolve));
  await panel.updateComplete;
}

async function mount(properties: Partial<ZelligePanel> = {}) {
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  Object.assign(panel, properties);
  document.body.append(panel);
  await settle(panel);
  return panel;
}

const content = (panel: ZelligePanel) => panel.shadowRoot!;
const sentence = (panel: ZelligePanel) => content(panel).querySelector('p')!.textContent;
const menu = (panel: ZelligePanel) => content(panel).querySelector('button');

const lines = (panel: ZelligePanel) =>
  Array.from(content(panel).querySelectorAll('dl > div')).map((line) => [
    line.querySelector('dt')!.textContent,
    line.querySelector('dd')!.textContent,
  ]);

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

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('lang');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('zellige-panel', () => {
  it('shows English, in light colours, before hass arrives', async () => {
    const panel = await mount();

    expect(content(panel).querySelector('h1')!.textContent).toBe('Zellige');
    expect(sentence(panel)).toBe('Zellige is installed. No screen has been created yet.');
    expect(panel.hasAttribute('dark')).toBe(false);
    expect(menu(panel)).toBeNull();
  });

  it('follows the language of hass and announces it', async () => {
    const panel = await mount();

    panel.hass = french();
    await settle(panel);

    expect(sentence(panel)).toBe("Zellige est installé. Aucun écran n'a été créé.");
    expect(document.documentElement.lang).toBe('fr');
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
    const panel = await mount({ hass: { language: 'fr', loadBackendTranslation: () => late } });

    panel.hass = { language: 'en', loadBackendTranslation: async () => () => 'new text' };
    await settle(panel);
    answerFrench();
    await settle(panel);

    expect(sentence(panel)).toBe('new text');
  });

  it.each([
    [{ themes: { darkMode: true } }, true],
    [{ themes: { darkMode: false } }, false],
    [{ themes: {} }, false],
    [{}, false],
  ])('picks the colours from hass %o', async (hass, dark) => {
    const panel = await mount({ hass });

    expect(panel.hasAttribute('dark')).toBe(dark);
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

  it('stops watching its size when it leaves the page', async () => {
    const sizes = fakeSizes();
    const panel = await mount();

    panel.remove();

    expect(sizes.observed.map((observer) => observer.connected)).toEqual([false]);
  });

  it('can be loaded twice on the same page', async () => {
    vi.resetModules();

    await expect(import('../src/zellige-panel')).resolves.toBeDefined();
  });
});
