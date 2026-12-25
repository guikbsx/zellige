// @vitest-environment happy-dom
// The devices whose full screen asks Home Assistant for more than a state, and
// the tile that counts time: the wall, from the tap to what is sent.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Rooms, Tile } from '@zellige/shared/layout';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-04T10:00:00Z'));
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(wall: Awaited<ReturnType<typeof mountWall>>, index = 0) {
  const main = await wall.part(index, '.main');
  pointer(main, 'pointerdown');
  pointer(main, 'pointerup');
  await wall.settle();
  await vi.advanceTimersByTimeAsync(0);
  await wall.settle();
}

const rows = (wall: Awaited<ReturnType<typeof mountWall>>) =>
  Array.from(wall.sheet()!.shadowRoot!.querySelectorAll<HTMLElement>('.row')).map((row) =>
    row.textContent!.replace(/\s+/g, ' ').trim(),
  );

describe('a to-do list', () => {
  const SHOPPING = entity('todo.shopping', '2', {
    friendly_name: 'Shopping',
    supported_features: 4,
  });
  const items = [
    { uid: 'a', summary: 'Bread', status: 'needs_action' },
    { uid: 'b', summary: 'Milk', status: 'completed' },
  ];

  it('asks for its items when its full screen opens, and ticks one with a touch', async () => {
    const callWS = vi.fn(async () => ({ items }));
    const wall = await mountWall([SHOPPING], [tile('todo.shopping')], { callWS: callWS as never });

    await open(wall);

    expect(callWS).toHaveBeenCalledWith({ type: 'todo/item/list', entity_id: 'todo.shopping' });
    expect(rows(wall)).toEqual(['Bread', 'Milk']);
    await wall.press('Bread');
    expect(wall.callService).toHaveBeenCalledWith(
      'todo',
      'update_item',
      { entity_id: 'todo.shopping', item: 'a', status: 'completed' },
      undefined,
      false,
    );
  });

  it('asks again when the count changes, and not before', async () => {
    const callWS = vi.fn<(message: { type: string }) => Promise<unknown>>(async () => ({ items }));
    const wall = await mountWall([SHOPPING], [tile('todo.shopping')], { callWS: callWS as never });
    await open(wall);

    // The signal of the panel goes through the same door: only the list is counted.
    const lists = () =>
      callWS.mock.calls.filter((call) => call[0].type === 'todo/item/list').length;

    await wall.change(entity('light.other', 'on'));
    expect(lists()).toBe(1);

    callWS.mockResolvedValue({ items: [items[0]!] });
    await wall.change({ ...SHOPPING, state: '1' });
    expect(lists()).toBe(2);
    expect(rows(wall)).toEqual(['Bread']);
  });

  it('says it could not load when Home Assistant does not answer', async () => {
    const callWS = vi.fn(async () => {
      throw new Error('no');
    });
    const wall = await mountWall([SHOPPING], [tile('todo.shopping')], { callWS: callWS as never });

    await open(wall);

    expect(wall.read('.empty')).toBe('Could not load');
  });
});

describe('a calendar and the weather', () => {
  it('asks for the events of the day, and writes them', async () => {
    const callService = vi.fn(async () => ({
      response: {
        'calendar.family': {
          events: [
            {
              start: '2027-01-04T14:00:00+01:00',
              end: '2027-01-04T15:00:00+01:00',
              summary: 'Dentist',
            },
          ],
        },
      },
    }));
    const wall = await mountWall(
      [entity('calendar.family', 'off', { friendly_name: 'Family' })],
      [tile('calendar.family')],
    );
    wall.callService.mockImplementation(callService as never);

    await open(wall);

    const [domain, service, data, target, notify, response] = callService.mock
      .calls[0] as unknown[];
    expect([domain, service, target, notify, response]).toEqual([
      'calendar',
      'get_events',
      undefined,
      false,
      true,
    ]);
    expect(data).toMatchObject({
      entity_id: 'calendar.family',
      start_date_time: expect.stringMatching(/^2027-01-04 00:00:00$|^2027-01-0\d \d\d:00:00$/),
    });
    expect(rows(wall)[0]).toMatch(/Dentist/);
  });

  it('asks for the daily forecast when the weather declares it', async () => {
    const wall = await mountWall(
      [
        entity('weather.home', 'sunny', {
          friendly_name: 'Home',
          supported_features: 1,
          temperature: 5,
        }),
      ],
      [tile('weather.home')],
    );
    wall.callService.mockResolvedValue({
      response: {
        'weather.home': {
          forecast: [{ datetime: '2027-01-05T00:00:00+00:00', condition: 'rainy', temperature: 7 }],
        },
      },
    } as never);

    await open(wall);

    expect(wall.callService).toHaveBeenCalledWith(
      'weather',
      'get_forecasts',
      { entity_id: 'weather.home', type: 'daily' },
      undefined,
      false,
      true,
    );
    expect(rows(wall)[0]).toMatch(/Tuesday/);
  });

  it('does not ask a weather that has no forecast', async () => {
    const wall = await mountWall(
      [
        entity('weather.home', 'sunny', {
          friendly_name: 'Home',
          supported_features: 0,
          temperature: 5,
        }),
      ],
      [tile('weather.home')],
    );

    await open(wall);

    expect(wall.callService).not.toHaveBeenCalled();
    expect(wall.read('.empty')).toBe('No forecast');
  });
});

describe('a camera', () => {
  const PORCH = entity('camera.porch', 'idle', {
    friendly_name: 'Porch',
    entity_picture: '/api/camera_proxy/camera.porch?token=abc',
  });

  it('shows its picture whole, and asks for a new still every five seconds', async () => {
    const wall = await mountWall([PORCH], [tile('camera.porch')]);

    await open(wall);
    const image = () => wall.sheet()!.shadowRoot!.querySelector<HTMLImageElement>('.picture img')!;
    const first = image().getAttribute('src');
    await vi.advanceTimersByTimeAsync(5000);
    await wall.settle();

    expect(first).toMatch(/^\/api\/camera_proxy\/camera\.porch\?token=abc&zellige=\d+$/);
    expect(image().getAttribute('src')).not.toBe(first);
    expect(image().getAttribute('alt')).toBe('Porch');
  });

  it('stops asking when the full screen is closed', async () => {
    const wall = await mountWall([PORCH], [tile('camera.porch')]);
    await open(wall);
    const sheet = wall.sheet()!;
    const update = vi.spyOn(sheet as unknown as { requestUpdate(): void }, 'requestUpdate');

    sheet.remove();
    await vi.advanceTimersByTimeAsync(20000);

    expect(update).not.toHaveBeenCalled();
  });
});

describe('a timer', () => {
  it('counts down on its tile, every second, from the time it finishes', async () => {
    const running = entity('timer.tea', 'active', {
      friendly_name: 'Tea',
      duration: '0:05:00',
      finishes_at: '2027-01-04T10:03:00Z',
    });
    const wall = await mountWall([running], [tile('timer.tea', { size: 'medium' })]);
    const figure = async () => (await wall.part(0, '.figure')).textContent!.trim();

    expect(await figure()).toBe('3:00');
    await vi.advanceTimersByTimeAsync(5000);
    await wall.settle();

    expect(await figure()).toBe('2:55');
  });

  it('counts down on its full screen too, and stops when the full screen is closed', async () => {
    const running = entity('timer.tea', 'active', {
      friendly_name: 'Tea',
      duration: '0:05:00',
      finishes_at: '2027-01-04T10:03:00Z',
    });
    const wall = await mountWall([running], [tile('timer.tea', { size: 'medium' })]);
    await wall.hold(0);
    const sheet = wall.sheet()!;
    const figure = () => sheet.shadowRoot!.querySelector('.figure')!.textContent!.trim();

    expect(figure()).toBe('3:00');
    await vi.advanceTimersByTimeAsync(5000);
    await wall.settle();
    expect(figure()).toBe('2:55');

    const update = vi.spyOn(sheet as unknown as { requestUpdate(): void }, 'requestUpdate');
    await wall.press('Close');
    await vi.advanceTimersByTimeAsync(2000);
    update.mockClear();
    await vi.advanceTimersByTimeAsync(5000);

    expect(wall.sheet()).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it('does not start counting again when a closed full screen is drawn once more', async () => {
    const running = entity('timer.tea', 'active', {
      friendly_name: 'Tea',
      duration: '0:05:00',
      finishes_at: '2027-01-04T10:03:00Z',
    });
    const wall = await mountWall([running], [tile('timer.tea', { size: 'medium' })]);
    await wall.hold(0);
    const sheet = wall.sheet()! as unknown as {
      requestUpdate(): void;
      updateComplete: Promise<unknown>;
    };
    await wall.press('Close');
    await vi.advanceTimersByTimeAsync(2000);
    expect(wall.sheet()).toBeNull();

    sheet.requestUpdate();
    await sheet.updateComplete;
    const update = vi.spyOn(sheet, 'requestUpdate');
    await vi.advanceTimersByTimeAsync(5000);

    expect(update).not.toHaveBeenCalled();
  });

  it('does not draw its full screen every second when it does not run', async () => {
    const idle = entity('timer.tea', 'idle', { friendly_name: 'Tea', duration: '0:05:00' });
    const wall = await mountWall([idle], [tile('timer.tea', { size: 'medium' })]);
    await wall.hold(0);
    const update = vi.spyOn(wall.sheet() as unknown as { requestUpdate(): void }, 'requestUpdate');

    await vi.advanceTimersByTimeAsync(5000);

    expect(update).not.toHaveBeenCalled();
  });

  it('stops drawing when the timer is no longer running', async () => {
    const running = entity('timer.tea', 'active', {
      friendly_name: 'Tea',
      duration: '0:05:00',
      finishes_at: '2027-01-04T10:03:00Z',
    });
    const wall = await mountWall([running], [tile('timer.tea', { size: 'medium' })]);
    const element = wall.wall.shadowRoot!.querySelector('zellige-tile')!;
    const update = vi.spyOn(element as unknown as { requestUpdate(): void }, 'requestUpdate');

    await wall.change(entity('timer.tea', 'idle', { friendly_name: 'Tea', duration: '0:05:00' }));
    update.mockClear();
    await vi.advanceTimersByTimeAsync(5000);

    expect(update).not.toHaveBeenCalled();
  });
});

describe('a vacuum', () => {
  const ROBOT = entity('vacuum.robot', 'docked', {
    friendly_name: 'Robot',
    supported_features: 16384 | 8192,
  });
  const ROOMS: Rooms = {
    areas: [{ id: 'living', name: 'Living room' }],
    lights: [],
    openings: [],
    safety: [],
    alarms: [],
    cleaners: [{ entity_id: 'vacuum.robot', area_ids: ['living'] }],
    persons: [],
    weather: [],
  };
  const TILES: Tile[] = [tile('vacuum.robot')];

  it('cleans the room of the page when it is set up for it', async () => {
    const wall = await mountWall([ROBOT], TILES);
    wall.feeds['zellige/rooms/subscribe']!(ROOMS);
    await wall.settle();

    await wall.hold(0);
    await wall.press('Clean rooms');
    await wall.press('Clean 1 room');

    expect(wall.callService).toHaveBeenCalledWith(
      'vacuum',
      'clean_area',
      { entity_id: 'vacuum.robot', cleaning_area_id: ['living'] },
      undefined,
      false,
    );
  });

  it('offers nothing of the sort when it is not set up for the room', async () => {
    const wall = await mountWall([ROBOT], TILES);
    wall.feeds['zellige/rooms/subscribe']!({ ...ROOMS, cleaners: [] });
    await wall.settle();

    await wall.hold(0);

    expect(wall.read('.list')).toBeUndefined();
  });
});
