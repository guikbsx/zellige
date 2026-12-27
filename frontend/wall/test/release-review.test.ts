// @vitest-environment happy-dom
// Defects found by the review of 0.6.0 before its release.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { targetsOf } from '@zellige/shared/actions';
import { forget } from '@zellige/shared/energy/data';

import { answers, CASES, PREFS, sensors } from './energy-fake';
import { entity, pointer, states } from './fake';
import { mountWall } from './mount';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-03-10T12:00:00'));
  localStorage.clear();
  forget();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const TWO = {
  ...PREFS,
  device_consumption: [
    { stat_consumption: 'sensor.oven', stat_rate: 'sensor.oven_power', name: 'Oven' },
    { stat_consumption: 'sensor.kettle', stat_rate: 'sensor.kettle_power', name: 'Kettle' },
  ],
};

const plug = (id: string) => ({ entity_id: id, name: id, group: 'settings', main: true });

async function devices(of: Record<string, Promise<unknown>>) {
  const answer = answers(TWO);
  const callWS = (message: { type: string; entity_id?: string }) =>
    message.type === 'zellige/device/get' ? of[message.entity_id!]! : answer(message);
  const wall = await mountWall(
    [
      ...sensors(CASES[5]!),
      entity('sensor.kettle_power', '100', { unit_of_measurement: 'W' }),
      entity('switch.oven', 'on'),
      entity('switch.other', 'off'),
    ],
    [{ col: 0, row: 0, size: 'small', kind: 'energy', what: 'house' }],
    { callWS: callWS as never },
  );
  const press = async (selector: string | Element) => {
    const element =
      typeof selector === 'string' ? wall.sheet()!.shadowRoot!.querySelector(selector)! : selector;
    pointer(element, 'pointerdown');
    pointer(element, 'pointerup');
    await wall.settle();
    await wall.settle();
  };
  await wall.settle();
  await press(await wall.part(0, '.main'));
  await press('.nrg-action button');
  const rows = () =>
    wall.sheet()!.shadowRoot!.querySelectorAll('[data-list="devices-now"] .nrg-row');
  const plugSwitch = () => wall.sheet()!.shadowRoot!.querySelector('.nrg-switch');
  return { wall, press, rows, plugSwitch };
}

const row = (name: string, rows: NodeListOf<Element>) =>
  Array.from(rows).find((one) => one.textContent!.includes(name))!;

describe('the plug on the page of an appliance', () => {
  it('is never that of the appliance looked at before', async () => {
    const { wall, press, rows, plugSwitch } = await devices({
      'sensor.oven_power': Promise.resolve({ entities: [plug('switch.oven')], players: [] }),
      'sensor.kettle_power': new Promise(() => {}),
    });
    await press(row('Oven', rows()));
    expect(plugSwitch()).not.toBeNull();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wall.settle();
    await press(row('Kettle', rows()));

    expect(plugSwitch()).toBeNull();
  });

  it('is not offered when the device has several', async () => {
    const { press, rows, plugSwitch } = await devices({
      'sensor.oven_power': Promise.resolve({
        entities: [plug('switch.oven'), plug('switch.other')],
        players: [],
      }),
    });

    await press(row('Oven', rows()));

    expect(plugSwitch()).toBeNull();
  });
});

describe('the row of actions', () => {
  it('never runs a button that its name alone says restarts', () => {
    const all = states(entity('button.router_restart', 'unknown'));

    expect(
      targetsOf({ kind: 'entity', entity_id: 'button.router_restart' }, undefined, all, []),
    ).toEqual([]);
  });
});

describe('a wall taken off the page', () => {
  it('starts no timer for what happens in the house', async () => {
    const wall = await mountWall(
      [entity('timer.eggs', 'active', { finishes_at: '2026-03-10T13:00:00', duration: '1:00:00' })],
      [],
    );
    wall.feeds['zellige/rooms/subscribe']!({
      areas: [],
      lights: [],
      openings: [],
      safety: [],
      alarms: [],
      cleaners: [],
      persons: [],
      weather: [],
      events: [{ entity_id: 'timer.eggs', area_id: null, kind: 'timer' }],
    });
    await wall.settle();

    wall.wall.requestUpdate();
    wall.wall.remove();
    await wall.wall.updateComplete;
    await vi.advanceTimersByTimeAsync(5000);

    expect(vi.getTimerCount()).toBe(0);
  });
});
