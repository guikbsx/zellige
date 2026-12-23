// @vitest-environment happy-dom
// The panel nobody touches goes dark, and wakes at a touch that does nothing
// else (FR-031); it loads Zellige again when it is updated.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';

import { reloadPage } from '@zellige/shared/parent';
import { delayOf, MAX_DELAY, SHIELD_TAIL, Sleep } from '../src/sleep';
import type { ZelligeTile } from '@zellige/shared/draw/tile';
import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';

vi.mock('@zellige/shared/parent', () => ({ reloadPage: vi.fn(), screenInAddress: () => null }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-04T10:04:00Z'));
  localStorage.clear();
  vi.mocked(reloadPage).mockClear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const seconds = (count: number) => vi.advanceTimersByTimeAsync(count * 1000);

describe('the delay of a screen', () => {
  it('is the one the screen says, a minute when it says nothing, or never', () => {
    const screen = (sleepAfter: number | null | undefined) =>
      ({ sleep_after: sleepAfter }) as Screen;
    expect(delayOf(screen(30))).toBe(30);
    expect(delayOf(screen(null))).toBeNull();
    expect(delayOf(screen(undefined))).toBe(60);
    expect(delayOf(undefined)).toBe(60);
  });

  it('is at most a day: a longer timer would go off at once in a browser', () => {
    const screen = (sleepAfter: number) => ({ sleep_after: sleepAfter }) as Screen;

    expect(MAX_DELAY).toBe(86_400);
    expect(delayOf(screen(86_400))).toBe(86_400);
    expect(delayOf(screen(3_000_000))).toBe(86_400);
  });
});

describe('the counting of the idle time', () => {
  const make = () => {
    const hooks = { changed: vi.fn(), reload: vi.fn() };
    const sleep = new Sleep(hooks);
    sleep.start();
    return { sleep, hooks };
  };

  it('falls asleep after a minute, or after the delay it is given', async () => {
    const { sleep, hooks } = make();
    await seconds(59);
    expect(sleep.asleep).toBe(false);
    await seconds(1);
    expect(sleep.asleep).toBe(true);
    expect(hooks.changed).toHaveBeenCalledTimes(1);

    const other = make();
    other.sleep.configure(10, false);
    await seconds(10);
    expect(other.sleep.asleep).toBe(true);
  });

  it('starts counting again at each touch', async () => {
    const { sleep } = make();
    await seconds(50);
    expect(sleep.touch()).toBe(false);
    await seconds(50);
    expect(sleep.asleep).toBe(false);
    await seconds(10);
    expect(sleep.asleep).toBe(true);
  });

  it('wakes at a touch, which says it only woke the panel', async () => {
    const { sleep, hooks } = make();
    await seconds(60);

    expect(sleep.touch()).toBe(true);

    expect(sleep.asleep).toBe(false);
    expect(hooks.changed).toHaveBeenCalledTimes(2);
    await seconds(60);
    expect(sleep.asleep).toBe(true);
  });

  it('never falls asleep when the screen says never', async () => {
    const { sleep } = make();
    sleep.configure(null, false);

    await seconds(3600);

    expect(sleep.asleep).toBe(false);
  });

  it('stays awake while an alert is in front, and wakes when one comes', async () => {
    const { sleep } = make();
    sleep.configure(60, true);
    await seconds(600);
    expect(sleep.asleep).toBe(false);

    sleep.configure(60, false);
    await seconds(60);
    expect(sleep.asleep).toBe(true);

    sleep.configure(60, true);
    expect(sleep.asleep).toBe(false);
  });

  it('counts nothing once stopped', async () => {
    const { sleep } = make();
    sleep.stop();
    await seconds(600);
    expect(sleep.asleep).toBe(false);
  });
});

describe('an update of Zellige', () => {
  const make = () => {
    const hooks = { changed: vi.fn(), reload: vi.fn() };
    const sleep = new Sleep(hooks);
    sleep.start();
    return { sleep, hooks };
  };

  it('reloads the panel at once when it is asleep', async () => {
    const { sleep, hooks } = make();
    sleep.serve('abc');
    await seconds(60);

    sleep.serve('def');

    expect(hooks.reload).toHaveBeenCalledTimes(1);
  });

  it('waits for the panel to be idle when it is awake, instead of sleeping', async () => {
    const { sleep, hooks } = make();
    sleep.serve('abc');
    sleep.serve('def');
    expect(hooks.reload).not.toHaveBeenCalled();

    await seconds(60);

    expect(hooks.reload).toHaveBeenCalledTimes(1);
    expect(sleep.asleep).toBe(false);
  });

  it('reloads a panel that never sleeps, once it has been left alone a minute', async () => {
    const { sleep, hooks } = make();
    sleep.configure(null, false);
    sleep.serve('abc');
    sleep.serve('def');

    await seconds(60);

    expect(hooks.reload).toHaveBeenCalledTimes(1);
  });

  it('reloads a panel that never sleeps when the news comes long after its timer went off', async () => {
    const { sleep, hooks } = make();
    sleep.configure(null, false);
    sleep.serve('abc');

    // Nobody touches it: the first minute passes with nothing to load, then hours.
    await seconds(3600);
    sleep.serve('def');
    expect(hooks.reload).not.toHaveBeenCalled();
    await seconds(60);

    expect(hooks.reload).toHaveBeenCalledTimes(1);
    expect(sleep.asleep).toBe(false);
  });

  it('waits for a touch to be over, and an alert to be seen, before loading again', async () => {
    const { sleep, hooks } = make();
    sleep.configure(null, true);
    sleep.serve('abc');
    sleep.serve('def');
    await seconds(3600);
    expect(hooks.reload).not.toHaveBeenCalled();

    sleep.configure(null, false);
    await seconds(60);

    expect(hooks.reload).toHaveBeenCalledTimes(1);
  });

  it('ignores the same version, and a version it was not told', async () => {
    const { sleep, hooks } = make();
    sleep.serve('abc');
    sleep.serve('abc');
    sleep.serve(null);
    await seconds(120);

    expect(hooks.reload).not.toHaveBeenCalled();
  });
});

const SCREEN = (extra: Partial<Screen> = {}): Screen => ({
  id: 'living',
  name: 'Living room',
  area_id: 'living',
  mode: 'light',
  sleep_after: 60,
  header: { temperature: 'sensor.living_temp', humidity: null, third: null },
  pages: [
    { tiles: [tile('light.ceiling', { size: 'large' }), tile('switch.fan', { col: 2 })] },
    { tiles: [tile('switch.fan')] },
  ],
  ...extra,
});

const KITCHEN: Screen = SCREEN({ id: 'kitchen', name: 'Kitchen', area_id: 'kitchen' });

const ROOMS: Rooms = {
  areas: [
    { id: 'living', name: 'Living room' },
    { id: 'kitchen', name: 'Kitchen' },
  ],
  lights: [
    { entity_id: 'light.ceiling', area_id: 'living' },
    { entity_id: 'light.lamp', area_id: 'living' },
    { entity_id: 'light.hob', area_id: 'kitchen' },
  ],
  openings: [],
  safety: [{ entity_id: 'binary_sensor.kitchen_smoke', area_id: 'kitchen', kind: 'smoke' }],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

const DEVICES = (extra: HassState[] = []) =>
  states(
    entity('light.ceiling', 'on', {
      friendly_name: 'Ceiling',
      supported_color_modes: ['brightness'],
    }),
    entity('light.lamp', 'on', { friendly_name: 'Lamp', supported_color_modes: ['onoff'] }),
    entity('light.hob', 'on', { friendly_name: 'Hob', supported_color_modes: ['onoff'] }),
    entity('switch.fan', 'off', { friendly_name: 'Fan' }),
    entity('sensor.living_temp', '21.5', {
      device_class: 'temperature',
      friendly_name: 'Living temperature',
    }),
    entity('binary_sensor.kitchen_smoke', 'off', { friendly_name: 'Kitchen smoke detector' }),
    ...extra,
  );

async function panel(options: { screen?: Screen; screens?: Screen[] } = {}) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(DEVICES(), {
    language: 'en',
    formatEntityState: (state) => (state.entity_id === 'sensor.living_temp' ? '21.5 °C' : 'word'),
    formatEntityName: (state) => state.attributes.friendly_name as string,
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  localStorage.setItem('zellige.wall.screen', 'living');
  const wall = new ZelligeWall();
  wall.hass = hass;
  document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  const send = async (
    wallBuild: string,
    screens = options.screens ?? [options.screen ?? SCREEN()],
  ) => {
    const document: Layout = {
      screens,
      home: { weather: null, tiles: [] },
      settings: { color: '#FFE14D', icons: 'zellige' },
    };
    feeds['zellige/layout/subscribe']!({ layout: document, wall: wallBuild });
    await settle();
  };
  await send('abc');
  feeds['zellige/rooms/subscribe']!(ROOMS);
  await settle();
  const root = wall.shadowRoot!;
  const change = async (...next: HassState[]) => {
    wall.hass = { ...wall.hass!, states: { ...wall.hass!.states, ...states(...next) } } as Hass;
    await settle();
  };
  const dark = () => root.querySelector('.sleep');
  const stage = () => root.querySelector<HTMLElement>('.stage')!;
  const title = () => root.querySelector('header .title')?.textContent?.trim();
  return { wall, root, callService, settle, send, change, dark, stage, title, feeds };
}

describe('the dark screen', () => {
  it('comes after a minute, with the time, the date, the temperature and the lights left on', async () => {
    const view = await panel();
    expect(view.dark()).toBeNull();

    await seconds(60);
    await view.settle();

    expect(view.dark()).not.toBeNull();
    expect(view.dark()!.querySelector('.sleep-time')!.textContent).toMatch(/\d:\d\d/);
    expect(view.dark()!.querySelector('.sleep-date')!.textContent).toBe('Monday, January 4');
    expect(view.dark()!.querySelector('.sleep-line')!.textContent).toBe('21.5° · 2 lights on');
    expect(view.stage().style.visibility).toBe('hidden');
  });

  it('says the lights that are all off', async () => {
    const view = await panel();
    await view.change(
      entity('light.ceiling', 'off', { supported_color_modes: ['onoff'] }),
      entity('light.lamp', 'off', { supported_color_modes: ['onoff'] }),
    );

    await seconds(60);
    await view.settle();

    expect(view.dark()!.querySelector('.sleep-line')!.textContent).toContain('Everything is off');
  });

  it('is clear to read for a screen reader', async () => {
    const view = await panel();
    await seconds(60);
    await view.settle();

    expect(view.dark()!.getAttribute('role')).toBe('img');
    expect(view.dark()!.getAttribute('aria-label')).toMatch(
      /Monday, January 4, 21.5° · 2 lights on/,
    );
  });

  it('never comes when the screen says never', async () => {
    const view = await panel({ screen: SCREEN({ sleep_after: null }) });

    await seconds(3600);
    await view.settle();

    expect(view.dark()).toBeNull();
  });

  it('comes after the delay of the screen', async () => {
    const view = await panel({ screen: SCREEN({ sleep_after: 20 }) });

    await seconds(19);
    await view.settle();
    expect(view.dark()).toBeNull();
    await seconds(1);
    await view.settle();

    expect(view.dark()).not.toBeNull();
  });

  it('waits for a finger to be lifted: a touch keeps the panel awake', async () => {
    const view = await panel();
    await seconds(50);
    pointer(view.stage(), 'pointerdown');
    pointer(view.stage(), 'pointerup');
    await seconds(50);
    await view.settle();

    expect(view.dark()).toBeNull();
  });
});

describe('the lights left on, on the dark screen (« Rappeler les lumières allumées »)', () => {
  const asleep = async (screen: Screen) => {
    const view = await panel({ screen });
    await seconds(60);
    await view.settle();
    return view.dark()!;
  };
  const line = (dark: Element) => dark.querySelector('.sleep-line')!.textContent;

  it('says the lights when the screen says so', async () => {
    const dark = await asleep(SCREEN({ remind_lights: true }));

    expect(line(dark)).toBe('21.5° · 2 lights on');
  });

  it('says them when the screen says nothing, as a document of version 1.1 does', async () => {
    const dark = await asleep(SCREEN());

    expect(line(dark)).toBe('21.5° · 2 lights on');
  });

  it('leaves them out when the screen asks it, and keeps the time, the date and the temperature', async () => {
    const dark = await asleep(SCREEN({ remind_lights: false }));

    expect(line(dark)).toBe('21.5°');
    expect(dark.querySelector('.sleep-time')!.textContent).toMatch(/\d:\d\d/);
    expect(dark.querySelector('.sleep-date')!.textContent).toBe('Monday, January 4');
    expect(dark.getAttribute('aria-label')).toMatch(/Monday, January 4, 21.5°$/);
  });

  it('does not say that everything is off either', async () => {
    const view = await panel({ screen: SCREEN({ remind_lights: false }) });
    await view.change(
      entity('light.ceiling', 'off', { supported_color_modes: ['onoff'] }),
      entity('light.lamp', 'off', { supported_color_modes: ['onoff'] }),
    );
    await seconds(60);
    await view.settle();

    expect(line(view.dark()!)).toBe('21.5°');
    expect(view.dark()!.textContent).not.toContain('off');
  });

  it('leaves the line empty when there is no temperature to say either', async () => {
    const dark = await asleep(
      SCREEN({
        remind_lights: false,
        header: { temperature: null, humidity: null, third: null },
      }),
    );

    expect(line(dark)).toBe('');
  });

  it('follows the screen when the setting changes while the panel is awake', async () => {
    const view = await panel({ screen: SCREEN({ remind_lights: true }) });
    await view.send('abc', [SCREEN({ remind_lights: false })]);
    await seconds(60);
    await view.settle();

    expect(line(view.dark()!)).toBe('21.5°');
  });
});

describe('waking the panel', () => {
  it('wakes at a touch that acts on nothing, even over a tile', async () => {
    const view = await panel();
    await seconds(60);
    await view.settle();

    // The dark screen covers the tiles: the touch lands on it.
    pointer(view.dark()!, 'pointerdown');
    await view.settle();
    pointer(view.dark()!, 'pointerup');
    await view.settle();
    await seconds(1);
    await view.settle();

    expect(view.dark()).toBeNull();
    expect(view.stage().style.visibility).toBe('visible');
    expect(view.callService).not.toHaveBeenCalled();
  });

  it('shields the finger that woke it until it is lifted', async () => {
    const view = await panel();
    await seconds(60);
    await view.settle();

    pointer(view.dark()!, 'pointerdown');
    await view.settle();

    // Awake, but the dark screen is still there, clear, under the finger.
    expect(view.dark()!.classList.contains('shield')).toBe(true);
    expect(view.stage().style.visibility).toBe('visible');
    pointer(view.dark()!, 'pointerup');
    await view.settle();
    // The click that follows the lift lands on it too, and acts on nothing underneath.
    expect(view.dark()!.classList.contains('shield')).toBe(true);
    await vi.advanceTimersByTimeAsync(SHIELD_TAIL - 1);
    await view.settle();
    expect(view.dark()).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    await view.settle();
    expect(view.dark()).toBeNull();
  });

  it('keeps the shield for the click of a finger that is lifted, and for the next touch', async () => {
    const view = await panel();
    await seconds(60);
    await view.settle();
    pointer(view.dark()!, 'pointerdown');
    pointer(view.dark()!, 'pointerup');
    await view.settle();

    // A second touch within the tail is caught by the shield, and starts it again.
    await vi.advanceTimersByTimeAsync(SHIELD_TAIL - 100);
    pointer(view.dark()!, 'pointerdown');
    pointer(view.dark()!, 'pointerup');
    await vi.advanceTimersByTimeAsync(SHIELD_TAIL - 100);
    await view.settle();
    expect(view.dark()).not.toBeNull();
    await vi.advanceTimersByTimeAsync(100);
    await view.settle();

    expect(view.dark()).toBeNull();
    expect(view.callService).not.toHaveBeenCalled();
  });

  it('does not wake when a mouse only moves over it', async () => {
    const view = await panel();
    await seconds(60);
    await view.settle();

    pointer(view.wall, 'pointermove');
    await view.settle();

    expect(view.dark()).not.toBeNull();
  });

  it('wakes on the first page of its own screen, from a full screen, another room or a second page', async () => {
    const view = await panel({
      screens: [
        SCREEN({
          pages: [
            {
              tiles: [
                tile('light.ceiling', { size: 'large' }),
                { col: 2, row: 0, size: 'medium', kind: 'screen', screen_id: 'kitchen' },
              ],
            },
            { tiles: [tile('switch.fan')] },
          ],
        }),
        KITCHEN,
      ],
    });
    const open = async () => {
      const element = view.root.querySelectorAll('zellige-tile')[1]!;
      const main = element.shadowRoot!.querySelector<HTMLElement>('.main')!;
      pointer(main, 'pointerdown');
      pointer(main, 'pointerup');
      await view.settle();
    };
    await open();
    // The slide is over.
    await seconds(1);
    expect(view.title()).toContain('Kitchen');

    await seconds(60);
    await view.settle();
    pointer(view.dark()!, 'pointerdown');
    pointer(view.dark()!, 'pointerup');
    await view.settle();

    expect(view.title()).toContain('Living room');
    expect(view.root.querySelector('zellige-sheet')).toBeNull();
  });

  it('closes a full screen that was open', async () => {
    const view = await panel();
    const element = view.root.querySelectorAll<ZelligeTile>('zellige-tile')[0]!;
    await element.updateComplete;
    const main = element.shadowRoot!.querySelector<HTMLElement>('.main')!;
    pointer(main, 'pointerdown');
    await vi.advanceTimersByTimeAsync(450);
    pointer(main, 'pointerup');
    await view.settle();
    expect(view.root.querySelector('zellige-sheet')).not.toBeNull();

    await seconds(60);
    await view.settle();

    expect(view.root.querySelector('zellige-sheet')).toBeNull();
  });
});

describe('an alert and the dark screen', () => {
  it('wakes the panel when a detector goes off, and keeps it awake', async () => {
    const view = await panel();
    await seconds(60);
    await view.settle();
    expect(view.dark()).not.toBeNull();

    await view.change(entity('binary_sensor.kitchen_smoke', 'on', { friendly_name: 'Smoke' }));

    expect(view.dark()).toBeNull();
    expect(view.root.querySelector('.alert')).not.toBeNull();
    await seconds(600);
    await view.settle();
    expect(view.dark()).toBeNull();
  });

  it('lets the panel fall asleep again once the alert has been seen', async () => {
    const view = await panel();
    await view.change(entity('binary_sensor.kitchen_smoke', 'on', { friendly_name: 'Smoke' }));
    view.root.querySelector<HTMLElement>('.alert-seen')!.click();
    await view.settle();

    await seconds(60);
    await view.settle();

    expect(view.dark()).not.toBeNull();
  });
});

describe('an update of Zellige, on the wall', () => {
  it('loads the page again when the panel is asleep and the script served is another', async () => {
    const view = await panel();
    await seconds(60);
    await view.settle();
    expect(reloadPage).not.toHaveBeenCalled();

    await view.send('def');

    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('does not, while somebody is using the panel', async () => {
    const view = await panel();

    await view.send('def');
    expect(reloadPage).not.toHaveBeenCalled();
    await seconds(60);

    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the script is the same', async () => {
    const view = await panel();
    await seconds(60);

    await view.send('abc');
    await seconds(600);

    expect(reloadPage).not.toHaveBeenCalled();
  });
});
