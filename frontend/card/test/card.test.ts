// @vitest-environment happy-dom
// The card and the strategy of a dashboard (contracts/dashboards.md; B-39, B-40).
import '../../shared/test/setup';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';

import { ZelligeCard } from '../src/card';
import { loader, wallAddress } from '../src/load';
import { ZelligeStrategy, ZelligeStrategyEditor } from '../src/strategy';

class FakeWall extends HTMLElement {
  card?: string;
  hass?: Hass;
}

type Strategies = Array<Record<string, string>>;
const strategies = () => (window as unknown as { customStrategies: Strategies }).customStrategies;

beforeAll(async () => {
  customElements.define('zellige-wall', FakeWall);
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
  await import('../src/zellige-card');
});

let load: ReturnType<typeof spy>;
const spy = () => vi.spyOn(loader, 'wall').mockResolvedValue(undefined);

beforeEach(() => {
  load = spy();
});

afterEach(() => {
  document.body.replaceChildren();
  load.mockRestore();
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const hass = (language = 'en'): Hass => ({ language, connected: true });

async function card(screen = 'living', place?: string, box = { top: 0, width: 600 }) {
  const element = document.createElement('zellige-card') as ZelligeCard;
  element.getBoundingClientRect = () => box as DOMRect;
  element.setConfig({ screen });
  element.hass = hass();
  element.layout = place;
  document.body.append(element);
  await tick();
  const wall = element.shadowRoot!.querySelector<FakeWall>('zellige-wall')!;
  return { element, wall };
}

describe('the script loaded on every page', () => {
  it('defines its three elements under their permanent names', () => {
    expect(customElements.get('zellige-card')).toBe(ZelligeCard);
    expect(customElements.get('zellige-card-strategy-editor')).toBe(ZelligeStrategyEditor);
    expect(customElements.get('ll-strategy-dashboard-zellige')).toBe(ZelligeStrategy);
  });

  it('offers « Zellige » among the community dashboards, once', async () => {
    vi.resetModules();
    await import('../src/zellige-card');

    expect(strategies()).toEqual([
      {
        type: 'zellige',
        strategyType: 'dashboard',
        name: 'Zellige',
        description: 'Show a Zellige screen.',
      },
    ]);
  });

  it('finds the wall beside itself, with the fingerprint it was given', () => {
    expect(
      wallAddress('http://ha.test:8123/api/zellige/static/card/zellige-card.js?v=aa&wall=bb'),
    ).toBe('http://ha.test:8123/api/zellige/static/wall/zellige-wall.js?v=bb');
  });

  it('does not load the wall before a card is drawn', () => {
    document.createElement('zellige-card');

    expect(load).not.toHaveBeenCalled();
  });
});

describe('the card', () => {
  it('refuses a configuration without a screen, in the language of the browser', () => {
    const element = document.createElement('zellige-card') as ZelligeCard;

    expect(() => element.setConfig({})).toThrow('This Zellige card says no screen.');
    expect(() => element.setConfig(undefined)).toThrow('This Zellige card says no screen.');
    expect(() => element.setConfig({ screen: 3 })).toThrow();
  });

  it('hands the wall its screen and every `hass` as it is', async () => {
    const { element, wall } = await card();
    expect(wall.card).toBe('living');

    const next = hass('fr');
    element.hass = next;
    element.setConfig({ screen: 'kitchen' });

    expect(wall.hass).toBe(next);
    expect(wall.card).toBe('kitchen');
    expect(element.getCardSize()).toBe(8);
  });

  it('takes in a panel view the height left under the bar of Home Assistant', async () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);

    const { element } = await card('living', 'panel', { top: 56, width: 1200 });

    expect(element.style.height).toBe('744px');
  });

  it('takes elsewhere its width, in the shape the wall says', async () => {
    const { element, wall } = await card();
    expect(element.style.height).toBe('600px');

    wall.dispatchEvent(new CustomEvent('zellige-shape', { detail: { width: 480, height: 822 } }));

    expect(element.style.height).toBe('1027px');
  });

  it('holds one wall, however often it comes back on the page', async () => {
    const { element } = await card();

    element.remove();
    document.body.append(element);
    await tick();

    expect(element.shadowRoot!.querySelectorAll('zellige-wall')).toHaveLength(1);
  });
});

describe('the strategy', () => {
  it('asks for its screen before the dashboard is made', async () => {
    expect(ZelligeStrategy.configRequired).toBe(true);
    expect(ZelligeStrategy.registryDependencies).toEqual([]);
    expect(await ZelligeStrategy.getConfigElement()).toBeInstanceOf(ZelligeStrategyEditor);
    expect(ZelligeStrategy.getCreateSuggestions()).toEqual({
      title: 'Zellige',
      icon: 'mdi:view-grid',
    });
  });

  it('makes one panel view with the card of that screen', async () => {
    expect(await ZelligeStrategy.generate({ screen: 'living' })).toEqual({
      views: [{ type: 'panel', cards: [{ type: 'custom:zellige-card', screen: 'living' }] }],
    });
  });

  async function editor(language = 'en', screen?: string) {
    let feed: (event: unknown) => void = () => {};
    const stop = vi.fn();
    const element = document.createElement('zellige-card-strategy-editor') as ZelligeStrategyEditor;
    element.hass = {
      language,
      connected: true,
      connection: {
        subscribeMessage: async (callback, message) => {
          expect(message.type).toBe('zellige/layout/subscribe');
          feed = callback as (event: unknown) => void;
          return stop;
        },
      },
    };
    element.setConfig({ type: 'custom:zellige', ...(screen ? { screen } : {}) });
    document.body.append(element);
    await tick();
    feed({ layout: { screens: [{ id: 'living', name: 'Living room' }] }, wall: 'abc' });
    const select = () => element.shadowRoot!.querySelector('select')!;
    const names = () => Array.from(select().options, (option) => option.textContent);
    return { element, select, names, stop };
  }

  it('offers the screens and « Home », and says the one chosen', async () => {
    const { element, select, names } = await editor();
    const said = vi.fn();
    element.addEventListener('config-changed', (event) => said((event as CustomEvent).detail));
    expect(names()).toEqual(['Choose a screen', 'Living room', 'Home']);
    expect(select().value).toBe('');

    select().value = '_home';
    select().dispatchEvent(new Event('change'));

    expect(said).toHaveBeenCalledWith({ config: { type: 'custom:zellige', screen: '_home' } });
  });

  it('speaks the language of the person and shows the screen already chosen', async () => {
    const { select, names } = await editor('fr', 'living');

    expect(names()).toEqual(['Choisir un écran', 'Living room', 'Maison']);
    expect(select().value).toBe('living');
  });

  it('lets go of the screens when its window closes', async () => {
    const { element, stop } = await editor();

    element.remove();
    await tick();

    expect(stop).toHaveBeenCalled();
  });
});
