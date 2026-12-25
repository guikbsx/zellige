// @vitest-environment happy-dom
// The full screens of wave 6 (specs/008, FR-010): timer, time, number, list of modes,
// to-do list, calendar and weather, on a whole wall.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import type { Tile } from '@zellige/shared/layout';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

const NOW = new Date(2027, 0, 4, 10, 0, 0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  document.body.innerHTML = '';
  localStorage.clear();
});

async function opened(state: HassState, extra: Parameters<typeof mountWall>[2] = {}, more = {}) {
  const tiles: Tile[] = [tile(state.entity_id, { size: 'medium', ...more })];
  const wall = await mountWall([state], tiles, extra);
  await wall.hold(0);
  await wall.settle();
  const inside = () => wall.sheet()!.shadowRoot!;
  const all = (selector: string) =>
    Array.from(inside().querySelectorAll<HTMLElement>(selector)).map((element) =>
      element.textContent!.replace(/\s+/g, ' ').trim(),
    );
  return { ...wall, inside, all };
}

const called = (wall: { callService: ReturnType<typeof vi.fn> }) =>
  wall.callService.mock.calls.map((call) => call.slice(0, 3));

describe('a timer', () => {
  const ready = entity('timer.tea', 'idle', { friendly_name: 'Tea', duration: '0:20:00' });

  it('is turned to its duration, and started with it', async () => {
    const wall = await opened(ready);
    expect(wall.read('h1')).toBe('Tea');
    expect(wall.read('.state')).toBe('Ready');
    expect(wall.read('.ring-dial .figure')).toBe('20:00');

    const turn = wall.inside().querySelector<HTMLElement>('.ring-turn')!;
    turn.getBoundingClientRect = () => ({ left: 0, top: 0, width: 274, height: 274 }) as DOMRect;
    // Half way round: thirty minutes of the hour.
    pointer(turn, 'pointerdown', 137, 270);
    await wall.settle();
    expect(wall.read('.ring-dial .figure')).toBe('30:00');
    expect(wall.callService).not.toHaveBeenCalled();

    await wall.press('Start');

    expect(called(wall)).toEqual([
      ['timer', 'start', { entity_id: 'timer.tea', duration: '00:30:00' }],
    ]);
  });

  it('starts as it is set up when the dial was not touched', async () => {
    const wall = await opened(ready);

    await wall.press('Start');

    expect(called(wall)).toEqual([['timer', 'start', { entity_id: 'timer.tea' }]]);
  });

  it('runs to its end, and takes a minute more or less', async () => {
    const wall = await opened(
      entity('timer.tea', 'active', {
        friendly_name: 'Tea',
        duration: '0:20:00',
        finishes_at: new Date(NOW.getTime() + 600_000).toISOString(),
      }),
    );
    expect(wall.read('.ring-dial .figure')).toBe('10:00');
    expect(wall.read('.ring-dial .aside')).toMatch(/^Ends at (10:10)/);
    expect(wall.all('.timer-acts button')).toEqual(['Pause', 'Cancel', 'Finish']);

    await wall.press('+ 1 min');
    await wall.press('− 1 min');
    await wall.press('Finish');

    expect(called(wall)).toEqual([
      ['timer', 'change', { entity_id: 'timer.tea', duration: '00:01:00' }],
      ['timer', 'change', { entity_id: 'timer.tea', duration: '-00:01:00' }],
      ['timer', 'finish', { entity_id: 'timer.tea' }],
    ]);
  });

  it('waits paused, with what it lasts, and no minute to move', async () => {
    const wall = await opened(
      entity('timer.tea', 'paused', {
        friendly_name: 'Tea',
        duration: '0:20:00',
        remaining: '0:12:34',
      }),
    );

    expect(wall.read('.ring-dial .aside')).toBe('of 20:00');
    expect(wall.all('.timer-acts button')).toEqual(['Resume', 'Cancel', 'Finish']);
    expect(wall.inside().querySelector('.minute')).toBeNull();
  });
});

describe('a time of day', () => {
  it('moves by an hour, and by five minutes, round the clock', async () => {
    const wall = await opened(entity('time.alarm', '23:58:00', { friendly_name: 'Alarm' }));
    expect(wall.read('.huge')).toMatch(/11:58|23:58/);
    expect(wall.inside().querySelector('.state')).toBeNull();

    await wall.press('Time +');

    expect(called(wall)).toEqual([
      ['time', 'set_value', { entity_id: 'time.alarm', time: '00:58:00' }],
    ]);
  });

  it('sets an input_datetime by its own action', async () => {
    const wall = await opened(
      entity('input_datetime.alarm', '07:30:00', { has_date: false, has_time: true }),
    );

    await wall.press('Minutes −');

    expect(called(wall)).toEqual([
      ['input_datetime', 'set_datetime', { entity_id: 'input_datetime.alarm', time: '07:25:00' }],
    ]);
  });
});

describe('a number', () => {
  const pool = entity('number.pool', '26.5', {
    friendly_name: 'Pool',
    min: 10,
    max: 32,
    step: 0.5,
    unit_of_measurement: '°C',
  });
  const format = {
    formatEntityState: (state: HassState, value?: string) =>
      `${value ?? state.state} ${state.attributes.unit_of_measurement ?? ''}`.trim(),
  };

  it('has its range under its name, a filled gauge and two large steps', async () => {
    const wall = await opened(pool, format);

    expect(wall.read('.state')).toBe('From 10 to 32 °C');
    expect(wall.inside().querySelector('.gauge.number .fill.lit')).not.toBeNull();
    await wall.press('Raise');

    expect(called(wall)).toEqual([
      ['number', 'set_value', { entity_id: 'number.pool', value: 27 }],
    ]);
  });

  it('is written alone between its steps when it is typed', async () => {
    const wall = await opened(
      entity('input_number.power', '3500', {
        min: 0,
        max: 9000,
        step: 100,
        mode: 'box',
        unit_of_measurement: 'W',
      }),
      format,
    );

    expect(wall.inside().querySelector('.gauge')).toBeNull();
    expect(wall.read('.state')).toBe('From 0 to 9000 W, in steps of 100');
    expect(wall.read('.huge')).toBe('3500 W');
    await wall.press('Lower');

    expect(called(wall)).toEqual([
      ['input_number', 'set_value', { entity_id: 'input_number.power', value: 3400 }],
    ]);
  });

  it('does not go past its bounds', async () => {
    const wall = await opened({ ...pool, state: '32' }, format);

    await wall.press('Raise');

    expect(wall.callService).not.toHaveBeenCalled();
  });
});

describe('a list of modes', () => {
  const heater = entity('select.heater', 'eco', { options: ['eco', 'comfort', 'off', 'frost'] });

  it('offers its options in large tiles, the one in force filled', async () => {
    const wall = await opened(heater, {
      formatEntityState: (state, value) => `word ${value ?? state.state}`,
    });

    expect(wall.read('.state')).toBe('word eco');
    expect(wall.inside().querySelector('.picks.few')).not.toBeNull();
    expect(wall.all('.pick.on')).toEqual(['word eco']);
    await wall.press('word comfort');

    expect(called(wall)).toEqual([
      ['select', 'select_option', { entity_id: 'select.heater', option: 'comfort' }],
    ]);
  });

  it('scrolls past four', async () => {
    const wall = await opened({
      ...heater,
      attributes: { options: ['a', 'b', 'c', 'd', 'e'] },
    });

    expect(wall.inside().querySelector('.picks')!.classList.contains('few')).toBe(false);
  });
});

const items = [
  { uid: 'a', summary: 'Bread', status: 'completed' },
  { uid: 'b', summary: 'Bins', status: 'needs_action', description: 'Yellow', due: '2027-01-03' },
  { uid: '', summary: 'No id' },
];

const todo = (features: number) =>
  entity('todo.house', '1', { friendly_name: 'House', supported_features: features });

const listing = async (features: number, data: unknown = items) =>
  opened(todo(features), {
    callWS: (async (message: { type: string }) =>
      message.type === 'todo/item/list' ? { items: data } : {}) as never,
  });

describe('a to-do list', () => {
  it('lists what is left first, with its note and its date, late in red', async () => {
    const wall = await listing(4);

    expect(wall.read('.state')).toBe('1 to do');
    expect(wall.all('.row .label')).toEqual(['Bins', 'Bread']);
    expect(wall.all('.row .note')).toEqual(['Yellow']);
    expect(wall.all('.due.late')).toEqual(['Yesterday']);
    expect(wall.inside().querySelector('.clear')).toBeNull();
  });

  it('removes the ticked items where the list takes it, and asks again', async () => {
    const callWS = vi.fn(async () => ({ items }));
    const wall = await opened(todo(6), { callWS: callWS as never });
    const lists = () =>
      callWS.mock.calls.filter(([message]: unknown[]) =>
        String((message as { type: string }).type).startsWith('todo/'),
      ).length;
    const before = lists();

    await wall.press('Remove completed items');
    await wall.settle();

    expect(called(wall)).toEqual([['todo', 'remove_completed_items', { entity_id: 'todo.house' }]]);
    expect(lists()).toBe(before + 1);
  });

  it('is only read when it cannot be updated', async () => {
    const wall = await listing(0);

    expect(wall.read('.state')).toBe('2 items');
    expect(wall.inside().querySelector('[role="checkbox"]')).toBeNull();
    expect(wall.inside().querySelectorAll('.bullet')).toHaveLength(2);
  });

  it('says when it is empty', async () => {
    const wall = await listing(4, []);

    expect(wall.read('.empty')).toBe('The list is empty');
  });
});

async function calendar(events: unknown[], attributes: Record<string, unknown> = {}) {
  const state = entity('calendar.family', 'off', { friendly_name: 'Family', ...attributes });
  const wall = await mountWall([state], [tile(state.entity_id, { size: 'medium' })]);
  wall.callService.mockResolvedValue({
    response: { 'calendar.family': { events } },
  } as never);
  await wall.hold(0);
  await wall.settle();
  await wall.settle();
  const inside = () => wall.sheet()!.shadowRoot!;
  return { ...wall, inside };
}

describe('a calendar', () => {
  it('lists the day, the event that is on filled, a day-long one apart', async () => {
    const wall = await calendar([
      { start: '2027-01-04 14:00:00', end: '2027-01-04 15:00:00', summary: 'Dentist' },
      { start: '2027-01-04', end: '2027-01-05', summary: 'Holiday' },
      {
        start: '2027-01-04 09:00:00',
        end: '2027-01-04 11:00:00',
        summary: 'Market',
        location: 'Square',
      },
    ]);

    expect(wall.read('h1')).toBe('Today');
    expect(wall.read('.state')).toBe('Family');
    const names = Array.from(wall.inside().querySelectorAll('.row .label'), (e) => e.textContent);
    expect(names).toEqual(['Holiday', 'Market', 'Dentist']);
    expect(wall.read('.row.now .label')).toBe('Market');
    expect(wall.read('.row.now .note')).toBe('Square');
    expect(wall.read('.row .hours')).toBe('All day');
  });

  it('says that nothing is planned, and what comes next', async () => {
    const wall = await calendar([], { message: 'Party', start_time: '2027-01-08 00:00:00' });

    expect(wall.read('.no-events .empty')).toBe('Nothing planned');
    expect(wall.read('.no-events .next')).toBe('Next: friday, Party');
  });
});

const sky = (features: number, extra: Record<string, unknown> = {}) =>
  entity('weather.home', 'sunny', {
    friendly_name: 'Home',
    supported_features: features,
    temperature: 5,
    ...extra,
  });

async function weather(state: HassState, forecasts: Record<string, unknown[]>) {
  const wall = await mountWall([state], [tile(state.entity_id, { size: 'medium' })], {
    formatEntityAttributeValue: (entry, attribute, value) => {
      const written = String(value ?? entry.attributes[attribute]);
      return attribute === 'temperature' || attribute === 'apparent_temperature'
        ? `${written} °C`
        : written;
    },
  });
  wall.callService.mockImplementation((async (
    _domain: string,
    _service: string,
    data: { type: string },
  ) => ({ response: { 'weather.home': { forecast: forecasts[data.type] } } })) as never);
  await wall.hold(0);
  await wall.settle();
  await wall.settle();
  const inside = () => wall.sheet()!.shadowRoot!;
  const all = (selector: string) =>
    Array.from(inside().querySelectorAll<HTMLElement>(selector)).map((element) =>
      element.textContent!.replace(/\s+/g, ' ').trim(),
    );
  return { ...wall, inside, all };
}

describe('the weather', () => {
  const daily = [
    {
      datetime: '2027-01-05T12:00:00',
      condition: 'rainy',
      temperature: 9,
      templow: 4,
      precipitation_probability: 80,
    },
    { datetime: '2027-01-06T12:00:00', condition: 'sunny', temperature: 11 },
  ];

  it('shows now, then the days, and the hours behind their tab', async () => {
    const wall = await weather(sky(3, { humidity: 68 }), {
      daily,
      hourly: [{ datetime: '2027-01-04T14:00:00', condition: 'cloudy', temperature: 14 }],
    });

    expect(wall.read('h1')).toBe('Weather');
    expect(wall.read('.state')).toBe('Home');
    expect(wall.read('.weather-now .temp')).toBe('5°');
    expect(wall.read('.weather-now .aside')).toContain('Humidity 68');
    expect(wall.all('.day')).toEqual(['Tue 9° 4° 80%', 'Wed 11°']);

    await wall.press('Hours');

    expect(wall.all('.hours-of .row')).toEqual(['2 PM 14°']);
  });

  it('writes day and night apart when the forecast comes in halves', async () => {
    const wall = await weather(sky(4), {
      twice_daily: [
        { datetime: '2027-01-05T06:00:00', is_daytime: true, condition: 'sunny', temperature: 9 },
        { datetime: '2027-01-05T18:00:00', is_daytime: false, condition: 'cloudy', temperature: 2 },
      ],
    });

    expect(wall.all('.day .label')).toEqual(['Tuesday', 'Night']);
    expect(wall.read('.weather-now .aside')).toContain('Day and night');
  });

  it('names the day a forecast falls on for the panel, whatever the hour of its UTC stamp', async () => {
    vi.stubEnv('TZ', 'Pacific/Auckland');
    // 23:00 in UTC is already the next morning in New Zealand.
    const wall = await weather(sky(1), {
      daily: [{ datetime: '2027-01-05T23:00:00+00:00', condition: 'sunny', temperature: 11 }],
    });

    expect(wall.all('.day .label')).toEqual(['Wed']);
  });

  it('shows what else it measures when it forecasts nothing, and asks for nothing', async () => {
    const wall = await weather(
      sky(0, { humidity: 46, wind_bearing: 315, apparent_temperature: 6 }),
      {},
    );

    expect(wall.callService).not.toHaveBeenCalled();
    expect(wall.read('.weather-now .aside')).toContain('Feels like 6°');
    expect(wall.all('.weather-fact span')).toEqual(['Humidity', 'Direction']);
    expect(wall.all('.weather-fact b')).toEqual(['46', 'North-west']);
  });

  it('says that there is no forecast when the one it declares is empty', async () => {
    const wall = await weather(sky(1), { daily: [] });

    expect(wall.read('.empty')).toBe('No forecast');
  });
});
