// @vitest-environment happy-dom
// The risky way (FR-011): from the tile, a tap or a circle only ever does the
// safe thing; the other one goes through a full screen and a gauge pushed to the
// top.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Tile } from '@zellige/shared/layout';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

const LOCK = entity('lock.front', 'locked', { friendly_name: 'Front door' });
const GARAGE = entity('cover.garage', 'closed', {
  friendly_name: 'Garage',
  device_class: 'garage',
  supported_features: 15,
  current_position: 0,
});
const SHUTTER = entity('cover.shutter', 'closed', {
  friendly_name: 'Shutter',
  device_class: 'shutter',
  supported_features: 15,
  current_position: 0,
});
const SIREN = entity('siren.hall', 'off', { friendly_name: 'Siren', supported_features: 3 });
const GARDEN = entity('valve.garden', 'closed', {
  friendly_name: 'Garden',
  supported_features: 15,
  current_position: 0,
});
const RESTART = entity('button.box', 'unknown', { friendly_name: 'Box', device_class: 'restart' });
const EMPTY = entity('button.bin', 'unknown', { friendly_name: 'Bin' });
const MOVIE = entity('scene.movie', 'unknown', { friendly_name: 'Movie' });

const DEVICES = [LOCK, GARAGE, SHUTTER, SIREN, GARDEN, RESTART, EMPTY, MOVIE];

const TILES: Tile[] = [
  tile('lock.front', { col: 0 }),
  tile('cover.garage', { col: 1 }),
  tile('cover.shutter', { col: 2 }),
  tile('siren.hall', { col: 3 }),
  tile('valve.garden', { col: 0, row: 1 }),
  tile('button.box', { col: 1, row: 1 }),
  tile('button.bin', { col: 2, row: 1 }),
  tile('scene.movie', { col: 3, row: 1 }),
  tile('cover.garage', { col: 0, row: 2, size: 'medium' }),
];

const [LOCK_AT, GARAGE_AT, SHUTTER_AT, SIREN_AT, GARDEN_AT, RESTART_AT, EMPTY_AT, MOVIE_AT] = [
  0, 1, 2, 3, 4, 5, 6, 7,
];

async function mount(tiles: Tile[] = TILES, devices = DEVICES) {
  const wall = await mountWall(devices, tiles);
  const tap = async (index: number, selector = '.main') => {
    const element = await wall.part(index, selector);
    pointer(element, 'pointerdown');
    pointer(element, 'pointerup');
    await wall.settle();
  };
  const dragTile = async (index: number, climbed: number) => {
    const main = await wall.part(index, '.main');
    main.getBoundingClientRect = () => ({ top: 0, height: 218 }) as DOMRect;
    pointer(main, 'pointerdown', 50, 400);
    pointer(main, 'pointermove', 50, 400 - climbed);
    pointer(main, 'pointerup', 50, 400 - climbed);
    await wall.settle();
  };
  const slide = () =>
    wall
      .sheet()!
      .shadowRoot!.querySelector('zellige-push')!
      .shadowRoot!.querySelector<HTMLElement>('.slide')!;
  const push = async (climbed: number) => {
    const found = slide();
    found.getBoundingClientRect = () => ({ top: 0, height: 386 }) as DOMRect;
    pointer(found, 'pointerdown', 50, 400);
    pointer(found, 'pointermove', 50, 400 - climbed);
    pointer(found, 'pointerup', 50, 400 - climbed);
    await wall.settle();
  };
  return { ...wall, tap, dragTile, push, slide };
}

// A finger climbing this far, in pixels, reaches the top of a gauge pushed in a
// full screen, or stops short of it.
const TOP = 340;
const HALF = 150;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a lock', () => {
  it('only opens its full screen when it is locked: a tap, and its circle', async () => {
    const wall = await mount();

    await wall.tap(LOCK_AT);
    expect(wall.sheet()).not.toBeNull();
    await wall.press('Close');
    await wall.tap(LOCK_AT, '.hit');

    expect(wall.sheet()).not.toBeNull();
    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('is unlocked only by a push to the top, in its full screen', async () => {
    const wall = await mount();
    await wall.tap(LOCK_AT);

    await wall.push(HALF);
    expect(wall.callService).not.toHaveBeenCalled();
    await wall.push(TOP);

    expect(wall.callService).toHaveBeenCalledTimes(1);
    expect(wall.callService).toHaveBeenCalledWith(
      'lock',
      'unlock',
      { entity_id: 'lock.front' },
      undefined,
      false,
    );
  });

  it('is locked by a tap when it is unlocked', async () => {
    const wall = await mount();
    await wall.change(entity('lock.front', 'unlocked', { friendly_name: 'Front door' }));

    await wall.tap(LOCK_AT);

    expect(wall.callService).toHaveBeenCalledWith(
      'lock',
      'lock',
      { entity_id: 'lock.front' },
      undefined,
      false,
    );
    expect(wall.sheet()).toBeNull();
  });

  it('is locked by the big button of its full screen once it is unlocked', async () => {
    const wall = await mount();
    await wall.change(entity('lock.front', 'unlocked', { friendly_name: 'Front door' }));
    await wall.hold(LOCK_AT);

    await wall.press('Front door: Lock');

    expect(wall.callService).toHaveBeenCalledWith(
      'lock',
      'lock',
      { entity_id: 'lock.front' },
      undefined,
      false,
    );
  });
});

describe('a siren', () => {
  it('is sounded by a push, and stopped by a tap', async () => {
    const wall = await mount();
    await wall.tap(SIREN_AT);
    expect(wall.callService).not.toHaveBeenCalled();

    await wall.push(TOP);
    expect(wall.callService).toHaveBeenCalledWith(
      'siren',
      'turn_on',
      { entity_id: 'siren.hall' },
      undefined,
      false,
    );

    await wall.press('Close');
    await wall.change(
      entity('siren.hall', 'on', { friendly_name: 'Siren', supported_features: 3 }),
    );
    wall.callService.mockClear();
    await wall.tap(SIREN_AT);

    expect(wall.callService).toHaveBeenCalledWith(
      'siren',
      'turn_off',
      { entity_id: 'siren.hall' },
      undefined,
      false,
    );
  });
});

describe('an opening', () => {
  it('a garage that is closed opens only from the push of its full screen', async () => {
    const wall = await mount();

    await wall.tap(GARAGE_AT);
    expect(wall.callService).not.toHaveBeenCalled();
    await wall.push(HALF);
    expect(wall.callService).not.toHaveBeenCalled();
    await wall.push(TOP);

    expect(wall.callService).toHaveBeenCalledWith(
      'cover',
      'open_cover',
      { entity_id: 'cover.garage' },
      undefined,
      false,
    );
  });

  it('a large tile of a closed garage opens only when it is pushed to the top', async () => {
    const wall = await mount([tile('cover.garage', { size: 'large' })]);

    await wall.dragTile(0, 120);
    expect(wall.callService).not.toHaveBeenCalled();
    await wall.dragTile(0, 400);

    expect(wall.callService).toHaveBeenCalledTimes(1);
    expect(wall.callService).toHaveBeenCalledWith(
      'cover',
      'open_cover',
      { entity_id: 'cover.garage' },
      undefined,
      false,
    );
  });

  it.each(['.main', '.hit'])('closes at the first touch of %s once it is open', async (where) => {
    const wall = await mount();
    await wall.change({
      ...GARAGE,
      state: 'open',
      attributes: { ...GARAGE.attributes, current_position: 100 },
    });

    await wall.tap(GARAGE_AT, where);

    expect(wall.callService).toHaveBeenCalledTimes(1);
    expect(wall.callService).toHaveBeenCalledWith(
      'cover',
      'close_cover',
      { entity_id: 'cover.garage' },
      undefined,
      false,
    );
  });

  it('stops at a tap while it moves', async () => {
    const wall = await mount();
    await wall.change({ ...GARAGE, state: 'opening' });

    await wall.tap(GARAGE_AT);

    expect(wall.callService).toHaveBeenCalledWith(
      'cover',
      'stop_cover',
      { entity_id: 'cover.garage' },
      undefined,
      false,
    );
  });

  it('a shutter opens at a tap, and keeps the whole sheet of positions', async () => {
    const wall = await mount();

    await wall.tap(SHUTTER_AT);
    expect(wall.callService).toHaveBeenCalledWith(
      'cover',
      'open_cover',
      { entity_id: 'cover.shutter' },
      undefined,
      false,
    );

    await wall.change({
      ...SHUTTER,
      state: 'open',
      attributes: { ...SHUTTER.attributes, current_position: 40 },
    });
    await wall.hold(SHUTTER_AT);

    expect(wall.read('h1')).toBe('Shutter');
    // The positions repeat the gauge: one tap further, and « Stop » stays where it is.
    await wall.press('Positions');
    expect(wall.button('Half way')).toBeDefined();
    expect(wall.button('Stop')).toBeDefined();
  });

  it('a valve follows the garage: closed, a push opens it', async () => {
    const wall = await mount();

    await wall.tap(GARDEN_AT);
    expect(wall.callService).not.toHaveBeenCalled();
    await wall.push(TOP);

    expect(wall.callService).toHaveBeenCalledWith(
      'valve',
      'open_valve',
      { entity_id: 'valve.garden' },
      undefined,
      false,
    );
  });

  it('a garage that can only be set to a position opens by that position', async () => {
    const wall = await mount(
      [tile('cover.garage')],
      [{ ...GARAGE, attributes: { ...GARAGE.attributes, supported_features: 4 } }],
    );

    await wall.tap(0);
    await wall.push(TOP);

    expect(wall.callService).toHaveBeenCalledWith(
      'cover',
      'set_cover_position',
      { entity_id: 'cover.garage', position: 100 },
      undefined,
      false,
    );
  });
});

describe('the actions', () => {
  it('a scene runs at a tap, and says nothing more', async () => {
    const wall = await mount();

    await wall.tap(MOVIE_AT);

    expect(wall.callService).toHaveBeenCalledWith(
      'scene',
      'turn_on',
      { entity_id: 'scene.movie' },
      undefined,
      false,
    );
    expect(wall.sheet()).toBeNull();
  });

  it('a button presses at a tap, with no full screen even on a long press', async () => {
    const wall = await mount();

    await wall.hold(EMPTY_AT);

    expect(wall.sheet()).toBeNull();
    expect(wall.callService).toHaveBeenCalledWith(
      'button',
      'press',
      { entity_id: 'button.bin' },
      undefined,
      false,
    );
  });

  it('a button that restarts something is pressed only by a push', async () => {
    const wall = await mount();

    await wall.tap(RESTART_AT);
    expect(wall.callService).not.toHaveBeenCalled();
    await wall.push(TOP);

    expect(wall.callService).toHaveBeenCalledWith(
      'button',
      'press',
      { entity_id: 'button.box' },
      undefined,
      false,
    );
  });

  it('keeps the state of a button out of a small tile, unless it is being sent', async () => {
    const wall = await mount();
    const word = async () => (await wall.part(EMPTY_AT, '.tile')).classList.contains('plain');

    expect(await word()).toBe(true);
    await wall.tap(EMPTY_AT);

    expect(await word()).toBe(false);
  });
});

describe('a gesture that goes wrong', () => {
  it('a push that lets go short of the top springs back and sends nothing', async () => {
    const wall = await mount();
    await wall.tap(LOCK_AT);

    await wall.push(TOP - 60);
    await wall.push(10);
    pointer(wall.slide(), 'pointerdown', 50, 400);
    pointer(wall.slide(), 'pointerup', 50, 400);

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('a push is not made by the keys, one press at a time', async () => {
    const wall = await mount();
    await wall.tap(LOCK_AT);

    const key = (name: string) => {
      wall.slide().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    };
    key('Enter');
    key(' ');
    key('ArrowUp');

    expect(wall.callService).not.toHaveBeenCalled();
  });
});
