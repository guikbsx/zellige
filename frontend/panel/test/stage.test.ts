// @vitest-environment happy-dom
// The preview of an open screen, with the layer that selects (tasks.md, T083, T084; FR-002,
// FR-024, SC-005, SC-009): the page the wall draws, in the mode asked for, and one button per
// tile above it that selects and commands nothing.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { geometryOf, rowArea, withRow } from '@zellige/shared/draw/geometry';
import type { PlacedTile, Screen } from '@zellige/shared/layout';

import { boxOf, cornersOf, percentOf, styleOfBox } from '../src/screen/grid';
import { ZelligeEdStage } from '../src/screen/preview';
import { FakeZellige, layoutOf, NO_ROOMS, screenOf } from './fake-zellige';

const server = new FakeZellige();

async function settle(element: ZelligeEdStage) {
  for (let turn = 0; turn < 3; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await element.updateComplete;
  }
}

const TILES: PlacedTile[] = [
  { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.desk' },
  { col: 1, row: 0, size: 'medium', kind: 'entity', entity_id: 'switch.plug' },
  { col: 0, row: 1, size: 'large', kind: 'entity', entity_id: 'light.lamp' },
];

async function mount(
  properties: Partial<ZelligeEdStage> = {},
  screen = screenOf('salon', 'Salon'),
) {
  const full: Screen = { ...screen, pages: [{ tiles: TILES }, { tiles: [] }] };
  const stage = document.createElement('zellige-ed-stage') as ZelligeEdStage;
  Object.assign(
    stage,
    {
      hass: server.hass(),
      rooms: NO_ROOMS,
      layout: layoutOf(full),
      screen: full,
      index: 0,
      names: ['Desk', 'Plug', 'Lamp'],
    },
    properties,
  );
  document.body.append(stage);
  await settle(stage);
  return stage;
}

const hits = (stage: ZelligeEdStage) =>
  Array.from(stage.shadowRoot!.querySelectorAll<HTMLButtonElement>('.layer button'));
const preview = (stage: ZelligeEdStage) => stage.shadowRoot!.querySelector('zellige-ed-preview')!;
const frame = (stage: ZelligeEdStage) =>
  preview(stage).shadowRoot!.querySelector<HTMLElement>('.frame')!;

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  server.callService.mockClear();
  server.callWS.mockClear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the preview of an open screen', () => {
  it('draws the page the wall draws, and one button above each tile', async () => {
    const stage = await mount();

    expect(preview(stage).shadowRoot!.querySelectorAll('zellige-tile')).toHaveLength(3);
    expect(hits(stage)).toHaveLength(3);
    expect(hits(stage).map((hit) => hit.getAttribute('aria-label'))).toEqual([
      'Adjust Desk',
      'Adjust Plug',
      'Adjust Lamp',
    ]);
  });

  it('lays each button on its tile, in percent of the page, for every size', async () => {
    const stage = await mount();

    TILES.forEach((tile, at) => {
      const box = boxOf(geometryOf('square'), tile, tile.size);
      expect(hits(stage)[at]!.getAttribute('style')).toBe(
        `${styleOfBox(box)};${cornersOf(geometryOf('square'), tile.size)}`,
      );
    });
  });

  it('lies on the grid that a row of actions moves down, as the page draws it', async () => {
    const lit = { ...NO_ROOMS, lights: [{ entity_id: 'light.desk', area_id: null }] };
    const stage = await mount({ rooms: lit });
    const box = withRow(geometryOf('square'));

    const page = preview(stage).shadowRoot!.querySelector('zellige-page')!;
    expect(page.classList.contains('rowed')).toBe(true);
    for (const [index, tile] of TILES.entries()) {
      expect(hits(stage)[index]!.getAttribute('style')).toContain(
        styleOfBox(boxOf(box, tile, tile.size)),
      );
    }
    expect(stage.shadowRoot!.querySelector('.row-hit')!.getAttribute('style')).toBe(
      styleOfBox(percentOf(box, rowArea(box))),
    );
  });

  it('keeps a way to set a row that holds nothing, above the grid', async () => {
    const stage = await mount();
    const box = geometryOf('square');

    const page = preview(stage).shadowRoot!.querySelector('zellige-page')!;
    expect(page.classList.contains('rowed')).toBe(false);
    expect(stage.shadowRoot!.querySelector('.row-hit')!.getAttribute('style')).toBe(
      styleOfBox(percentOf(box, { ...rowArea(box), height: box.top - rowArea(box).top })),
    );
  });

  it('rounds each button as the wall rounds its tile, 22 px on the page', () => {
    // A small tile is 104 px, a medium one 218 px wide: the same corner in pixels.
    expect(cornersOf(geometryOf('square'), 'small')).toBe(
      `border-radius:${(22 / 104) * 100}% / ${(22 / 104) * 100}%`,
    );
    expect(cornersOf(geometryOf('square'), 'medium')).toBe(
      `border-radius:${(22 / 218) * 100}% / ${(22 / 104) * 100}%`,
    );
  });

  it('draws the page it is asked for', async () => {
    const stage = await mount({ index: 1 });

    expect(hits(stage)).toHaveLength(0);
  });

  it('marks the tile that is selected, and that one only', async () => {
    const stage = await mount({ selected: 1 });

    expect(hits(stage).map((hit) => hit.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ]);
  });

  it('says which tile was touched, and what page it is on', async () => {
    const stage = await mount({ index: 0 });
    const picked: unknown[] = [];
    stage.addEventListener('zellige-ed-pick', (event) =>
      picked.push((event as CustomEvent).detail),
    );

    hits(stage)[2]!.click();

    expect(picked).toEqual([{ page: 0, index: 2 }]);
  });

  it('never commands a device: a touch on a gauge or on a round icon only selects', async () => {
    const stage = await mount();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const gesture = (target: Element, type: string) => {
      const event = new Event(type, { bubbles: true, composed: true });
      Object.assign(event, { clientX: 40, clientY: 40, pointerId: 1, button: 0, isPrimary: true });
      target.dispatchEvent(event);
    };

    for (const hit of hits(stage)) {
      gesture(hit, 'pointerdown');
      vi.advanceTimersByTime(700);
      gesture(hit, 'pointerup');
      hit.click();
    }

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.callWS).not.toHaveBeenCalled();
  });

  it('shows the mode of the screen', async () => {
    const stage = await mount({}, screenOf('salon', 'Salon', { mode: 'dark' }));

    expect(frame(stage).style.getPropertyValue('--paper')).toBe('#111210');
  });

  it('starts, in automatic mode, on the mode of the moment', async () => {
    const night = server.hass({
      states: {
        ...server.hass().states,
        'sun.sun': { entity_id: 'sun.sun', state: 'below_horizon', attributes: {} },
      },
    });

    const stage = await mount({ hass: night }, screenOf('salon', 'Salon', { mode: 'auto' }));

    expect(frame(stage).style.getPropertyValue('--paper')).toBe('#111210');
  });

  it('greys a device that does not answer, and draws the real state of the others', async () => {
    const states = {
      ...server.hass().states,
      'light.desk': { entity_id: 'light.desk', state: 'unavailable', attributes: {} },
    };
    const stage = await mount({ hass: server.hass({ states }) });

    const tiles = Array.from(
      preview(stage).shadowRoot!.querySelectorAll('zellige-tile'),
    ) as HTMLElement[];

    expect(tiles[0]!.shadowRoot!.querySelector('.unavailable')).not.toBeNull();
    expect(tiles[1]!.shadowRoot!.querySelector('.unavailable')).toBeNull();
  });

  it('draws the dots of the pages when there are several', async () => {
    const stage = await mount();

    const dots = preview(stage).shadowRoot!.querySelectorAll('.dots .dot');

    expect(dots).toHaveLength(2);
    expect(dots[0]!.classList.contains('on')).toBe(true);
  });

  it('draws no dots for a screen of one page', async () => {
    const screen = screenOf('salon', 'Salon');
    const stage = await mount({ screen, layout: layoutOf(screen) });

    expect(preview(stage).shadowRoot!.querySelector('.dots')).toBeNull();
  });
});
