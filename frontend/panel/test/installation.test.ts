// @vitest-environment happy-dom
// The settings of the installation: the colour of Citron and the style of the icons, for the
// whole wall (tasks.md, T127; FR-043 to FR-045, story 6). Driven through the page of the
// editor, so that what is tested is what the person opens from the list.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import { resetIcons } from '@zellige/shared/icons';
import type { Layout, Settings } from '@zellige/shared/layout';
import { accentOf, contrast, parseColor } from '@zellige/shared/theme/accent';
import { DEFAULT_COLOR } from '@zellige/shared/theme';
import { PALETTE } from '@zellige/shared/theme/palette';
import homeNames from '../../shared/icons/home-assistant.json';
import { homeAssistantLocalize } from '../../shared/test/localize';

import type { ZelligeEdInstallation } from '../src/installation/installation';
import { ZelligePanel } from '../src/zellige-panel';
import { FakeZellige, layoutOf, screenOf } from './fake-zellige';

const SALON = screenOf('salon', 'Salon');
const BULB = (homeNames as Record<string, string>)['light-bulb']!;
const HOME_PATH = 'M12 2A10 10 0 0 0 2 12 10 10 0 0 0 12 22';

async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

// The integration, for the one command this page writes with: the answer is the next version,
// and the new layout goes to those who follow before the answer does, as it does.
function serveSettings(server: FakeZellige) {
  const pending: Array<() => void> = [];
  const hold = { answers: false };
  server.callWS.mockImplementation((async (message: Record<string, unknown>) => {
    // The list reads the dashboards of Home Assistant: no write of the settings.
    if ((message.type as string).startsWith('lovelace/')) return server.lovelace.answer(message);
    server.writes.push(message);
    if (message.type === 'zellige/icons/get') {
      const names = message.names as string[];
      return {
        icons: Object.fromEntries(names.filter((n) => n === BULB).map((n) => [n, HOME_PATH])),
      };
    }
    if (message.type !== 'zellige/settings/save') throw { code: 'unknown_command' };
    const stored = server.layout.settings;
    if (stored.rev !== message.base_rev) throw { code: 'conflict' };
    const rev = (stored.rev ?? 1) + 1;
    server.setLayout({
      ...server.layout,
      settings: { ...(message.settings as Omit<Settings, 'rev'>), rev },
    });
    if (hold.answers) await new Promise<void>((resolve) => pending.push(resolve));
    return { rev };
  }) as never);
  return {
    /** From now on, an answer waits until `release`. */
    hold: () => {
      hold.answers = true;
    },
    release: () => {
      hold.answers = false;
      pending.splice(0).forEach((resolve) => resolve());
    },
  };
}

interface Opened {
  server: FakeZellige;
  panel: ZelligePanel;
  page: ZelligeEdInstallation;
  hass: (extra?: Partial<Hass>) => Hass;
  net: ReturnType<typeof serveSettings>;
}

async function open(
  layout: Layout = layoutOf(SALON),
  language: 'en' | 'fr' = 'en',
): Promise<Opened> {
  const server = new FakeZellige(layout);
  const net = serveSettings(server);
  const hass = (extra: Partial<Hass> = {}) =>
    server.hass({
      language,
      loadBackendTranslation: async () => homeAssistantLocalize(language),
      ...extra,
    });
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass();
  document.body.append(panel);
  await settle(panel);
  const list = panel.shadowRoot!.querySelector('zellige-ed-list')!;
  press(list.shadowRoot!, language === 'fr' ? 'Réglages' : 'Settings');
  await settle(panel);
  const page = panel.shadowRoot!.querySelector<ZelligeEdInstallation>('zellige-ed-installation')!;
  return { server, panel, page, hass, net };
}

function press(root: ParentNode, label: string) {
  const found = Array.from(root.querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  );
  if (!found) throw new Error(`no button « ${label} »`);
  found.click();
}

const root = (page: ZelligeEdInstallation) => page.shadowRoot!;
const words = (node: Node) => node.textContent!.replace(/\s+/g, ' ').trim();
const swatches = (page: ZelligeEdInstallation) =>
  Array.from(root(page).querySelectorAll<HTMLInputElement>('.swatch input'));
const checked = (page: ZelligeEdInstallation) => swatches(page).find((one) => one.checked);
const previews = (page: ZelligeEdInstallation) =>
  Array.from(root(page).querySelectorAll<HTMLElement>('zellige-ed-preview'));
const frameOf = (preview: HTMLElement) => preview.shadowRoot!.querySelector<HTMLElement>('.frame')!;
const saves = (server: FakeZellige) =>
  server.writes.filter((write) => write.type === 'zellige/settings/save');
const lastSave = (server: FakeZellige) => saves(server).at(-1)?.settings as Settings;
const free = (page: ZelligeEdInstallation) => ({
  code: root(page).querySelector<HTMLInputElement>('input.code')!,
  picker: root(page).querySelector<HTMLInputElement>('input[type=color]')!,
});

async function choose(panel: ZelligePanel, input: HTMLInputElement) {
  input.click();
  await settle(panel);
}

async function type(panel: ZelligePanel, input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await settle(panel);
}

const withColor = (color: string, icons: Settings['icons'] = 'zellige'): Layout => ({
  ...layoutOf(SALON),
  settings: { rev: 1, color, icons },
});

beforeEach(() => {
  resetIcons();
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
  resetIcons();
});

describe('opening the settings of the installation', () => {
  it('is the page that « Settings » of the list opens, with the way back', async () => {
    const { page, panel } = await open();

    expect(root(page).querySelector('h1')!.textContent).toBe('Installation settings');
    // The groups say what each choice is for: no paragraph explains them.
    expect(Array.from(root(page).querySelectorAll('.group > h2'), (title) => words(title))).toEqual(
      ['Default colour', 'Icon style', 'Energy view'],
    );
    expect(root(page).querySelectorAll('p')).toHaveLength(0);
    expect(root(page).querySelector('.btn.primary')).toBeNull();

    press(root(page), 'Back');
    await settle(panel);

    expect(panel.shadowRoot!.querySelector('zellige-ed-list')).not.toBeNull();
    expect(panel.shadowRoot!.querySelector('zellige-ed-installation')).toBeNull();
  });

  it('says it saves by itself: the indicator of the header follows the gestures', async () => {
    const { panel, page, net } = await open();
    const status = () => words(panel.shadowRoot!.querySelector('zellige-ed-status')!.shadowRoot!);
    expect(status()).toBe('Saved');

    net.hold();
    await choose(panel, swatches(page)[2]!);
    expect(status()).toBe('Saving…');
    net.release();
    await settle(panel);

    expect(status()).toBe('Saved');
  });

  it('is in French when Home Assistant is', async () => {
    const { page } = await open(layoutOf(SALON), 'fr');

    expect(root(page).querySelector('h1')!.textContent).toBe("Réglages de l'installation");
    expect(words(root(page).querySelector('.group > h2')!)).toBe('Couleur par défaut');
  });
});

describe('the way to connect a panel', () => {
  it('is a row of its own', async () => {
    const { page, panel } = await open();

    press(root(page), 'Connect a panel');
    await settle(panel);

    expect(panel.shadowRoot!.querySelector('zellige-ed-panels')).not.toBeNull();
  });
});

describe('the list of colours', () => {
  it('offers about eight, the yellow first, and a last choice for any colour', async () => {
    const { page } = await open();

    const choices = Array.from(root(page).querySelectorAll('.swatch'));

    expect(choices).toHaveLength(PALETTE.length + 1);
    expect(choices.slice(0, -1).map((one) => one.querySelector('input')!.value)).toEqual(
      PALETTE.map(({ color }) => color),
    );
    expect(PALETTE[0]!.color).toBe('#FFE14D');
    expect(choices.slice(0, 3).map((one) => words(one))).toEqual(['Yellow', 'Amber', 'Coral']);
    expect(words(choices.at(-1)!)).toBe('Other colour');
  });

  it('names them in French', async () => {
    const { page } = await open(layoutOf(SALON), 'fr');

    expect(Array.from(root(page).querySelectorAll('.swatch')).map((one) => words(one))).toEqual([
      'Jaune',
      'Ambre',
      'Corail',
      'Rose',
      'Violet',
      'Bleu',
      'Turquoise',
      'Vert',
      'Autre couleur',
    ]);
  });

  it('shows the colour of the installation as chosen', async () => {
    const { page } = await open(withColor('#4C8DFF'));

    expect(checked(page)!.value).toBe('#4C8DFF');
    expect(root(page).querySelector('.free')).toBeNull();
  });

  it('writes the colour that is touched, against the version it read, and nothing else', async () => {
    const { page, panel, server } = await open();

    await choose(panel, swatches(page)[5]!);

    expect(saves(server)).toHaveLength(1);
    expect(saves(server)[0]).toEqual({
      type: 'zellige/settings/save',
      base_rev: 1,
      settings: { color: '#4C8DFF', icons: 'zellige' },
    });
    expect(checked(page)!.value).toBe('#4C8DFF');
  });

  it('draws the choice at once, before the server has answered', async () => {
    const { page, panel, net } = await open();
    net.hold();

    await choose(panel, swatches(page)[3]!);

    expect(previews(page).map((one) => frameOf(one).style.getPropertyValue('--accent'))).toEqual([
      '#F2557A',
      '#F2557A',
    ]);
    net.release();
  });

  it('is followed by the page of the editor itself once the server has it', async () => {
    const { page, panel } = await open();

    await choose(panel, swatches(page)[4]!);

    expect(
      panel.shadowRoot!.querySelector<HTMLElement>('.root')!.style.getPropertyValue('--ed-accent'),
    ).toBe('#9B6BFF');
  });
});

describe('any other colour', () => {
  it('opens a code and a picker, with the colour that is there, and writes nothing yet', async () => {
    const { page, panel, server } = await open();

    await choose(panel, swatches(page).at(-1)!);

    expect(checked(page)!.value).toBe('other');
    expect(free(page).code.value).toBe('#FFE14D');
    expect(free(page).picker.value.toLowerCase()).toBe('#ffe14d');
    expect(saves(server)).toHaveLength(0);
  });

  it('is open from the start for a colour that is not in the list', async () => {
    const { page } = await open(withColor('#12AB9F'));

    expect(checked(page)!.value).toBe('other');
    expect(free(page).code.value).toBe('#12AB9F');
  });

  it.each([
    ['#12ab9f', '#12AB9F'],
    ['12ab9f', '#12AB9F'],
    ['  #12AB9F ', '#12AB9F'],
  ])('writes %s as %s', async (typed, written) => {
    const { page, panel, server } = await open(withColor('#12AB9F'));
    await type(panel, free(page).code, '#000000');

    await type(panel, free(page).code, typed);

    expect(lastSave(server).color).toBe(written);
  });

  it('waits for a whole colour before it writes, and says what is wrong when it is left', async () => {
    const { page, panel, server } = await open(withColor('#12AB9F'));

    await type(panel, free(page).code, '#12AB');
    expect(saves(server)).toHaveLength(0);
    expect(root(page).querySelector('.invalid')).toBeNull();

    free(page).code.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(panel);

    expect(saves(server)).toHaveLength(0);
    expect(words(root(page).querySelector('.invalid')!)).toBe(
      'Write a colour as six digits, like #FFE14D.',
    );
    // Nothing the page draws has moved.
    expect(frameOf(previews(page)[0]!).style.getPropertyValue('--accent')).toBe('#12AB9F');

    await type(panel, free(page).code, '#12AB9E');
    expect(lastSave(server).color).toBe('#12AB9E');
    expect(root(page).querySelector('.invalid')).toBeNull();
  });

  it.each(['red', '#GGGGGG', '#12AB9F0', '#123'])('does not take %s', async (typed) => {
    const { page, panel, server } = await open(withColor('#12AB9F'));

    await type(panel, free(page).code, typed);

    expect(saves(server)).toHaveLength(0);
  });

  it('is written by the picker too, as the document keeps it', async () => {
    const { page, panel, server } = await open(withColor('#12AB9F'));

    await type(panel, free(page).picker, '#c0ffee');

    expect(lastSave(server)).toEqual({ color: '#C0FFEE', icons: 'zellige' });
    expect(free(page).code.value).toBe('#C0FFEE');
  });

  it('is left for the list when a colour of it is touched, and comes back with the colour', async () => {
    const { page, panel, server } = await open(withColor('#12AB9F'));

    await choose(panel, swatches(page)[1]!);
    expect(lastSave(server).color).toBe('#FFB020');
    expect(root(page).querySelector('.free')).toBeNull();

    await choose(panel, swatches(page).at(-1)!);
    expect(free(page).code.value).toBe('#FFB020');
  });
});

describe('the preview', () => {
  it('shows an example screen in light and in dark, with the colour that is chosen', async () => {
    const { page } = await open(withColor('#2BB5A0'));

    const frames = previews(page).map(frameOf);

    expect(frames.map((frame) => frame.style.getPropertyValue('--paper'))).toEqual([
      '#f1f2ee',
      '#111210',
    ]);
    expect(frames.map((frame) => frame.style.getPropertyValue('--accent'))).toEqual([
      '#2BB5A0',
      '#2BB5A0',
    ]);
    expect(
      Array.from(root(page).querySelectorAll('figcaption')).map((caption) => words(caption)),
    ).toEqual(['Light mode', 'Dark mode']);
  });

  it("is a page the wall would draw, with devices that are not the house's, and never a command", async () => {
    const { page, panel, server } = await open();
    const tiles = previews(page).flatMap((preview) =>
      Array.from(preview.shadowRoot!.querySelectorAll('zellige-tile')),
    );

    expect(tiles.length).toBeGreaterThanOrEqual(8);
    for (const tile of tiles)
      expect((tile as unknown as { readonly: boolean }).readonly).toBe(true);
    const header = previews(page)[0]!.shadowRoot!.querySelector('zellige-page header h1')!;
    expect(header.textContent).toBe('Living room');
    // None of the devices is one of the house.
    const hass = (previews(page)[0] as unknown as { hass: Hass }).hass;
    expect(Object.keys(hass.states!)).not.toContain('light.desk');
    expect(hass.callService).toBeUndefined();
    expect(hass.callWS).toBeUndefined();

    for (const tile of tiles) {
      for (const target of [tile, ...Array.from(tile.shadowRoot!.querySelectorAll('*'))]) {
        for (const type of ['pointerdown', 'pointerup', 'click']) {
          const event = new Event(type, { bubbles: true, composed: true });
          Object.assign(event, {
            clientX: 50,
            clientY: 50,
            pointerId: 1,
            button: 0,
            isPrimary: true,
          });
          target.dispatchEvent(event);
        }
      }
    }
    await settle(panel);

    expect(server.callService).not.toHaveBeenCalled();
  });

  it('writes its example in the language of the person', async () => {
    const { page } = await open(layoutOf(SALON), 'fr');

    const header = previews(page)[0]!.shadowRoot!.querySelector('zellige-page header h1')!;

    expect(header.textContent).toBe('Salon');
    expect(words(root(page).querySelector('.previews')!)).toContain('Mode clair');
  });

  // The text on the colour is black or white, and reads at 4.5 to 1 whichever colour it is
  // (FR-044), in both modes: the preview shows what the wall shows.
  it.each([
    ...PALETTE.map(({ color }) => color),
    '#FFFFFF',
    '#000000',
    '#F7F7F0',
    '#1B2A6B',
    '#808080',
    '#0B1020',
  ])('puts a text that reads on %s, in light and in dark', async (color) => {
    const { page } = await open(withColor(color));

    for (const preview of previews(page)) {
      const frame = frameOf(preview);
      const ink = frame.style.getPropertyValue('--on-accent');
      expect(['#111210', '#FFFFFF', '#000000']).toContain(ink);
      expect(
        contrast(parseColor(ink)!, parseColor(frame.style.getPropertyValue('--accent'))!),
      ).toBeGreaterThanOrEqual(4.5);
      expect(frame.style.getPropertyValue('--on-accent')).toBe(accentOf(color).ink);
    }
  });
});

describe('a colour that is hard to tell from the background', () => {
  const warnings = (page: ZelligeEdInstallation) =>
    Array.from(root(page).querySelectorAll<HTMLElement>('.warning')).map((one) => [
      one.dataset.mode,
      words(one),
    ]);

  it('says nothing for the colours of the list, in either mode', async () => {
    for (const { color } of PALETTE) {
      const { page } = await open(withColor(color));
      expect(warnings(page), color).toEqual([]);
      document.body.replaceChildren();
    }
  });

  it('is warned of when it is almost white, and kept, with both modes to look at', async () => {
    const { page, panel, server } = await open();

    await choose(panel, swatches(page).at(-1)!);
    await type(panel, free(page).code, '#FAFAF5');

    expect(lastSave(server).color).toBe('#FAFAF5');
    expect(warnings(page)).toEqual([
      [
        'light',
        'This colour is hard to tell from the background in light mode. It stays allowed: look at the preview.',
      ],
    ]);
    expect(previews(page)).toHaveLength(2);
  });

  it('is warned of when it is almost black', async () => {
    const { page, panel, server } = await open();

    await choose(panel, swatches(page).at(-1)!);
    await type(panel, free(page).code, '#0A0B09');

    expect(lastSave(server).color).toBe('#0A0B09');
    expect(warnings(page).map(([mode]) => mode)).toEqual(['dark']);
  });

  it('goes when the colour changes', async () => {
    const { page, panel } = await open(withColor('#FAFAF5'));
    expect(warnings(page)).toHaveLength(1);

    await choose(panel, swatches(page)[0]!);

    expect(warnings(page)).toEqual([]);
  });

  it('is said in French too', async () => {
    const { page } = await open(withColor('#FAFAF5'), 'fr');

    expect(warnings(page)).toEqual([
      [
        'light',
        "Cette couleur se distingue mal du fond en mode clair. Elle reste permise : regarde l'aperçu.",
      ],
    ]);
  });
});

describe('back to the original', () => {
  it('puts back the yellow and the icons of Zellige, in one write', async () => {
    const { page, panel, server } = await open(withColor('#12AB9F', 'home_assistant'));

    press(root(page), 'Back to the original');
    await settle(panel);

    expect(saves(server)).toHaveLength(1);
    expect(lastSave(server)).toEqual({ color: DEFAULT_COLOR, icons: 'zellige' });
    expect(checked(page)!.value).toBe(DEFAULT_COLOR);
  });

  it('is not offered when everything is as it started', async () => {
    const { page } = await open();

    const button = Array.from(root(page).querySelectorAll('button')).find((one) =>
      one.textContent!.includes('Back to the original'),
    )!;

    expect(button.disabled).toBe(true);
  });

  it('is offered as soon as one of the two is not', async () => {
    for (const layout of [withColor('#4C8DFF'), withColor(DEFAULT_COLOR, 'home_assistant')]) {
      const { page } = await open(layout);
      const button = Array.from(root(page).querySelectorAll('button')).find((one) =>
        one.textContent!.includes('Back to the original'),
      )!;
      expect(button.disabled).toBe(false);
      document.body.replaceChildren();
    }
  });
});

describe('the view of the energy (FR-024)', () => {
  it('is view A until another is touched, and is written with the other settings', async () => {
    const { page, panel, server } = await open(withColor('#4C8DFF'));
    const views = () =>
      Array.from(root(page).querySelectorAll<HTMLInputElement>('.energy .choice input'));

    expect(views().map((one) => [one.value, one.checked])).toEqual([
      ['a', true],
      ['b', false],
      ['c', false],
    ]);
    await choose(panel, views()[2]!);

    expect(lastSave(server)).toEqual({ color: '#4C8DFF', icons: 'zellige', energy_view: 'c' });
    expect(views()[2]!.checked).toBe(true);
  });
});

describe('the style of the icons', () => {
  const styles = (page: ZelligeEdInstallation) =>
    Array.from(root(page).querySelectorAll<HTMLInputElement>('.icons .choice input'));

  it('offers two, « Zellige » chosen from the start, each with icons to look at', async () => {
    const { page } = await open();

    const choices = Array.from(root(page).querySelectorAll('.icons .choice'));

    expect(choices.map((one) => one.querySelector('.title')!.textContent)).toEqual([
      'Zellige',
      'Home Assistant',
    ]);
    expect(styles(page).map((one) => [one.value, one.checked])).toEqual([
      ['zellige', true],
      ['home_assistant', false],
    ]);
    for (const choice of choices) {
      expect(choice.querySelectorAll('.examples svg').length).toBeGreaterThanOrEqual(5);
    }
  });

  it('writes the style that is touched, and the colour as it is', async () => {
    const { page, panel, server } = await open(withColor('#4C8DFF'));

    await choose(panel, styles(page)[1]!);

    expect(saves(server)).toHaveLength(1);
    expect(lastSave(server)).toEqual({ color: '#4C8DFF', icons: 'home_assistant' });
    expect(styles(page)[1]!.checked).toBe(true);
  });

  it('shows both styles at once, whichever is chosen: the example of Home Assistant is its own', async () => {
    const { page, panel } = await open();
    await settle(panel);

    const [mine, theirs] = Array.from(root(page).querySelectorAll('.choice')).map((choice) =>
      Array.from(choice.querySelectorAll('.examples svg')).map((svg) => svg.innerHTML),
    );

    // The bulb of Home Assistant arrived; the other icons have no answer and stay as Zellige's.
    expect(theirs![0]).toContain(`d="${HOME_PATH}"`);
    expect(mine![0]).not.toContain(HOME_PATH);
    // An icon Home Assistant does not give keeps the drawing of Zellige.
    expect(theirs![1]).toBe(mine![1]);
    expect(mine!.every((drawing) => drawing.includes('<path') || drawing.includes('<rect'))).toBe(
      true,
    );
  });

  it('asks Home Assistant only for the icons it shows', async () => {
    const { server, page, panel } = await open();
    await settle(panel);

    const asked = server.writes.filter((write) => write.type === 'zellige/icons/get');

    expect(asked).toHaveLength(1);
    expect((asked[0]!.names as string[]).length).toBe(
      root(page).querySelectorAll('.choice')[1]!.querySelectorAll('.examples svg').length,
    );
  });

  it('is said in French', async () => {
    const { page } = await open(layoutOf(SALON), 'fr');

    expect(words(root(page).querySelector('.icons h2')!)).toBe("Style d'icônes");
    expect(words(root(page).querySelectorAll('.choice')[1]!)).toBe('Home Assistant');
  });
});

describe('when nothing can be written', () => {
  it('leaves the controls shut while the connection is down, and writes nothing', async () => {
    const { page, panel, server, hass } = await open();

    panel.hass = hass({ connected: false });
    await settle(panel);
    swatches(page)[2]!.click();
    await settle(panel);

    expect(root(page).querySelector('fieldset[disabled]')).not.toBeNull();
    expect(saves(server)).toHaveLength(0);
    expect(panel.shadowRoot!.textContent).toContain('Connection lost');
  });

  it('says that the settings changed elsewhere, in its own words, and loads them again', async () => {
    const { page, panel, server } = await open();

    server.setLayout({
      ...server.layout,
      settings: { rev: 2, color: '#4C8DFF', icons: 'zellige' },
    });
    await settle(panel);

    const banner = panel.shadowRoot!.querySelector('.banner')!;
    expect(words(banner)).toContain('The installation settings changed elsewhere');
    expect(words(banner)).not.toContain('This screen');
    expect(root(page).querySelector('fieldset[disabled]')).not.toBeNull();

    press(banner, 'Reload');
    await settle(panel);

    expect(panel.shadowRoot!.querySelector('.banner')).toBeNull();
    expect(checked(page)!.value).toBe('#4C8DFF');
    expect(saves(server)).toHaveLength(0);
  });

  it('says it in French', async () => {
    const { panel, server } = await open(layoutOf(SALON), 'fr');

    server.setLayout({
      ...server.layout,
      settings: { rev: 2, color: '#4C8DFF', icons: 'zellige' },
    });
    await settle(panel);

    expect(words(panel.shadowRoot!.querySelector('.banner')!)).toContain(
      "Les réglages de l'installation ont changé ailleurs",
    );
  });

  it('says what went wrong when the write is refused, and offers to try again', async () => {
    const { page, panel, server } = await open();
    server.callWS.mockImplementationOnce(async () => {
      throw { code: 'invalid_settings' };
    });

    await choose(panel, swatches(page)[1]!);

    const status = panel.shadowRoot!.querySelector('zellige-ed-status')!;
    expect(words(status.shadowRoot!)).toContain('Not saved');
    expect(words(status.shadowRoot!)).toContain('This change cannot be saved as it is.');
    // What was touched stays on the screen.
    expect(checked(page)!.value).toBe('#FFB020');

    press(status.shadowRoot!, 'Try again');
    await settle(panel);

    expect(lastSave(server).color).toBe('#FFB020');
  });
});

describe('what the editor asks of a device', () => {
  it('is nothing, whatever is touched on this page', async () => {
    const { page, panel, server } = await open();

    await choose(panel, swatches(page)[1]!);
    await choose(panel, swatches(page).at(-1)!);
    await type(panel, free(page).code, '#ABCDEF');
    await choose(
      panel,
      Array.from(root(page).querySelectorAll<HTMLInputElement>('.icons .choice input'))[1]!,
    );
    press(root(page), 'Back to the original');
    await settle(panel);

    expect(server.callService).not.toHaveBeenCalled();
    const kinds = new Set(server.writes.map((write) => write.type));
    expect(Array.from(kinds).sort()).toEqual(['zellige/icons/get', 'zellige/settings/save']);
  });
});
