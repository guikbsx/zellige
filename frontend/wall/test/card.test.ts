// @vitest-environment happy-dom
// The wall inside a card of a Home Assistant dashboard (specs/007, FR-034 to FR-036): the screen
// its card names, on a page that is Home Assistant's. It never sleeps nor loads the page again,
// is no panel, keeps nothing and writes nothing on the page.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';
import { reloadPage } from '@zellige/shared/parent';

import type { ZelligeSheet } from '../src/sheets/sheet';
import type { ZelligePage } from '@zellige/shared/draw/page';
import type { ZelligeTile } from '@zellige/shared/draw/tile';
import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';
import { layout } from './mount';

vi.mock('@zellige/shared/parent', () => ({
  reloadPage: vi.fn(),
  // The address of Home Assistant's page names a screen: a card must not hear it.
  screenInAddress: () => 'bedroom',
}));

const lamp = entity('light.lamp', 'off', { friendly_name: 'Lamp' });

const two = (): Layout => {
  const document = layout([tile('light.lamp')]);
  const living = document.screens[0]!;
  const bedroom: Screen = {
    ...living,
    id: 'bedroom',
    name: 'Bedroom',
    format: 'portrait',
    pages: [{ tiles: [] }],
  };
  return { ...document, screens: [living, bedroom] };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-04T10:04:00Z'));
  localStorage.clear();
  vi.mocked(reloadPage).mockClear();
  document.documentElement.lang = 'de';
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function mountCard(screen: string, extra: Hass = {}) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const callWS = vi.fn(async () => null) as unknown as NonNullable<Hass['callWS']>;
  const { hass } = fakeHass(states(lamp), {
    language: 'en',
    callWS,
    formatEntityName: (state) => state.attributes.friendly_name as string,
    ...extra,
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  const shapes: Array<{ width: number; height: number }> = [];
  const wall = new ZelligeWall();
  wall.card = screen;
  wall.hass = hass;
  wall.addEventListener('zellige-shape', (event) => {
    shapes.push((event as CustomEvent<{ width: number; height: number }>).detail);
  });
  document.body.append(wall);
  const sheet = () => wall.shadowRoot!.querySelector<ZelligeSheet>('zellige-sheet');
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
    await sheet()?.updateComplete;
  };
  const send = async (next: Layout, script = 'abc') => {
    feeds['zellige/layout/subscribe']!({ layout: next, wall: script });
    await settle();
  };
  await settle();
  await send(two());
  const page = () => wall.shadowRoot!.querySelector<ZelligePage>('zellige-page');
  const title = async () => {
    await page()!.updateComplete;
    return page()!.querySelector('header .title')!.textContent!.trim();
  };
  const hold = async () => {
    const element = page()!.querySelector<ZelligeTile>('zellige-tile')!;
    await element.updateComplete;
    const main = element.shadowRoot!.querySelector('.main')!;
    pointer(main, 'pointerdown');
    await vi.advanceTimersByTimeAsync(450);
    pointer(main, 'pointerup');
    await settle();
  };
  return { wall, hass, feeds, callWS, shapes, send, settle, sheet, page, title, hold };
}

describe('the wall in a card', () => {
  it('shows the screen of its card, not the one of the address or of a panel', async () => {
    localStorage.setItem('zellige.wall.screen', 'bedroom');

    const card = await mountCard('living');

    expect(await card.title()).toBe('Living room');
    expect(card.wall.hasAttribute('card')).toBe(true);
  });

  it('takes another screen when its card is given one', async () => {
    const card = await mountCard('living');

    card.wall.card = 'bedroom';
    await card.settle();

    expect(await card.title()).toBe('Bedroom');
  });

  it('never goes to sleep, and never loads the page of Home Assistant again', async () => {
    const card = await mountCard('living');

    await vi.advanceTimersByTimeAsync(600_000);
    await card.send(two(), 'another');
    await vi.advanceTimersByTimeAsync(600_000);
    await card.settle();

    expect(card.wall.shadowRoot!.querySelector('.sleep')).toBeNull();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('is no panel: it says nothing, follows nothing and keeps nothing', async () => {
    const card = await mountCard('living');

    await vi.advanceTimersByTimeAsync(120_000);

    expect(card.callWS).not.toHaveBeenCalled();
    expect(Object.keys(card.feeds).sort()).toEqual([
      'zellige/home/subscribe',
      'zellige/layout/subscribe',
      'zellige/rooms/subscribe',
    ]);
    expect(localStorage.length).toBe(0);
  });

  it('leaves the language of the page to Home Assistant', async () => {
    await mountCard('living', { language: 'fr' });

    expect(document.documentElement.lang).toBe('de');
  });

  it('takes the texts that reach the page after it asked for them', async () => {
    // Home Assistant answers the second card of a page before the texts are there.
    const early = () => '';
    const card = await mountCard('gone', {
      localize: early,
      loadBackendTranslation: async () => early,
    });
    expect(card.wall.shadowRoot!.textContent).toContain('This screen no longer exists');

    card.wall.hass = { ...card.wall.hass!, localize: () => 'Arrived' };
    await card.settle();

    expect(card.wall.shadowRoot!.textContent).toContain('Arrived');
  });

  it('says that its screen is gone, without offering another one', async () => {
    const card = await mountCard('gone');

    const root = card.wall.shadowRoot!;
    expect(root.textContent).toContain('This screen no longer exists');
    expect(root.querySelectorAll('button')).toHaveLength(0);
  });

  it('keeps its screen on a long press on the name', async () => {
    const card = await mountCard('living');
    await card.page()!.updateComplete;
    const name = card.page()!.querySelector('header .title')!;

    pointer(name, 'pointerdown');
    await vi.advanceTimersByTimeAsync(1500);
    await card.settle();

    expect(card.wall.shadowRoot!.querySelector('.list')).toBeNull();
  });

  it('shows « Home » like a screen', async () => {
    const card = await mountCard('_home');
    card.feeds['zellige/home/subscribe']!({ rooms: [] });
    await card.settle();

    expect(card.wall.shadowRoot!.textContent).not.toContain('no longer exists');
  });

  it('listens to Escape on itself and not on the window of Home Assistant', async () => {
    const card = await mountCard('living');
    await card.hold();
    const escape = () => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    expect(card.sheet()).not.toBeNull();

    window.dispatchEvent(escape());
    await vi.advanceTimersByTimeAsync(2000);
    await card.settle();
    expect(card.sheet()).not.toBeNull();

    card.wall.dispatchEvent(escape());
    await vi.advanceTimersByTimeAsync(2000);
    await card.settle();
    expect(card.sheet()).toBeNull();
  });

  it('takes the keyboard into the full screen it opens, so that Escape is heard', async () => {
    const card = await mountCard('living');

    await card.hold();

    expect(card.wall.shadowRoot!.activeElement).toBe(card.sheet());
  });

  it('says the shape of its screen, for the card to take it', async () => {
    const card = await mountCard('living');
    expect(card.shapes[card.shapes.length - 1]).toEqual({ width: 480, height: 480 });

    card.wall.card = 'bedroom';
    await card.settle();
    expect(card.shapes[card.shapes.length - 1]).toEqual({ width: 480, height: 822 });

    const adaptive = two();
    adaptive.screens[1] = { ...adaptive.screens[1]!, format: 'adaptive' };
    await card.send(adaptive);
    expect(card.shapes[card.shapes.length - 1]).toEqual({ width: 1024, height: 768 });
  });
});
