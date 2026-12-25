// @vitest-environment happy-dom
// The tiles of energy and their full screens: what is asked of Home Assistant, which pages
// there are, and what the day adds up to (FR-023, FR-026).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { energyOf, forget, hoursOf, normalize } from '@zellige/shared/energy/data';
import { dayOf, total } from '@zellige/shared/energy/day';
import type { EnergyWhat, Tile } from '@zellige/shared/layout';

import { answers, CASES, PREFS, sensors } from './energy-fake';
import { pointer } from './fake';
import { mountWall } from './mount';

const energy = (what: EnergyWhat, extra: Partial<Tile> = {}): Tile => ({
  col: 0,
  row: 0,
  size: 'small',
  kind: 'energy',
  what,
  ...extra,
});

async function open(what: EnergyWhat, prefs: unknown = PREFS, view?: 'a' | 'b' | 'c') {
  const callWS = vi.fn(answers(prefs));
  const wall = await mountWall(sensors(CASES[5]!), [energy(what)], {
    callWS: callWS as never,
  });
  await wall.settle();
  if (view) {
    const { layout } = await import('./mount');
    const document_ = layout([energy(what)]);
    document_.settings.energy_view = view;
    await wall.send(document_);
  }
  const main = await wall.part(0, '.main');
  pointer(main, 'pointerdown');
  pointer(main, 'pointerup');
  await wall.settle();
  await wall.settle();
  const sheet = () => wall.sheet()!.shadowRoot!;
  // The words of an element, with a space between its parts.
  const words = (node: Node): string =>
    node.nodeType === 3 ? node.textContent! : Array.from(node.childNodes, words).join(' ');
  const read = (selector: string) =>
    Array.from(sheet().querySelectorAll(selector), (one) => words(one).replace(/\s+/g, ' ').trim());
  return { wall, sheet, read, callWS };
}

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
  vi.restoreAllMocks();
});

describe('the pages of the energy', () => {
  it('are the view of now, the day and its cost, in the view of the installation', async () => {
    const { sheet, read } = await open('house', PREFS, 'c');

    expect(sheet().querySelectorAll('.sheet-page')).toHaveLength(3);
    expect(sheet().querySelector('.nrg-says')).not.toBeNull();
    expect(read('.nrg-tab')[0]).toBe('House 0.9 kWh');
    expect(read('.nrg-line b')).toEqual([
      'Electricity bought',
      'Electricity sold back',
      'Gas',
      'Water',
    ]);
  });

  it('leave out the cost when nothing has a price', async () => {
    const sources = PREFS.energy_sources.map((one) => {
      const bare: Record<string, unknown> = { ...one };
      delete bare.stat_cost;
      delete bare.stat_compensation;
      return bare;
    });
    const { sheet } = await open('house', { ...PREFS, energy_sources: sources });

    expect(sheet().querySelectorAll('.sheet-page')).toHaveLength(2);
    expect(sheet().querySelector('.nrg-line')).toBeNull();
  });

  it('say what to set when Home Assistant has no Energy dashboard', async () => {
    const { read } = await open('house', null);

    expect(read('.nrg-empty')[0]).toContain('Energy dashboard');
  });

  it('give the battery its own page, with what is in reserve', async () => {
    const { read } = await open('battery');

    expect(read('h1')).toEqual(['Battery']);
    expect(read('.nrg-stat')).toContain('In reserve 4.7 kWh');
    expect(read('.nrg-stat')).toContain('Giving 900 W');
  });

  it('list the appliances by their power, then over the day, then one of them', async () => {
    const { wall, sheet, read } = await open('house');
    const press = async (element: Element) => {
      pointer(element, 'pointerdown');
      pointer(element, 'pointerup');
      await wall.settle();
      await wall.settle();
    };

    await press(sheet().querySelector('.nrg-action button')!);
    expect(read('[data-list="devices-now"] .nrg-row')).toEqual([
      'Oven 400 W',
      `Rest of the house 1,900 W`,
    ]);
    expect(read('[data-list="devices-today"] .nrg-row')).toEqual([
      'Oven 0.3 kWh',
      'Kettle 0.1 kWh',
      'Rest of the house 0.6 kWh',
    ]);

    await press(sheet().querySelector('[data-list="devices-now"] .nrg-row')!);
    expect(read('h1')).toEqual(['Oven']);
    expect(read('.nrg-stat')[0]).toBe('Right now 400 W');
  });
});

describe('what Home Assistant is asked', () => {
  it('reads the old shape of the grid, and drops what it does not know', () => {
    const found = normalize({
      energy_sources: [
        {
          type: 'grid',
          flow_from: [{ stat_energy_from: 'sensor.a' }],
          flow_to: [{ stat_energy_to: 'sensor.b' }],
          power: [{ stat_rate: 'sensor.p' }],
        },
        { type: 'home' } as never,
      ],
    });

    expect(found.grid).toEqual([
      { from: { stat: 'sensor.a', cost: undefined } },
      { to: { stat: 'sensor.b', cost: undefined } },
      { rate: 'sensor.p' },
    ]);
  });

  it('takes a refusal for no energy at all', async () => {
    const hass = { callWS: answers(null) as never };
    const changed = vi.fn();

    expect(energyOf(hass, changed)).toBeUndefined();
    await vi.advanceTimersByTimeAsync(0);

    expect(changed).toHaveBeenCalled();
    expect(energyOf(hass, changed)).toBeNull();
  });

  it('adds up the day: what the house used is what came in less what left', () => {
    const at = new Date();
    at.setHours(3, 0, 0, 0);
    const since = new Date().setHours(0, 0, 0, 0);
    const added: Array<[string, number]> = [
      ['sensor.bought', 0.5],
      ['sensor.sold', 0.1],
      ['sensor.solar', 0.6],
      ['sensor.battery_out', 0.2],
      ['sensor.battery_in', 0.3],
    ];
    const hours: Record<string, number[]> = {};
    for (const [id, change] of added) {
      hours[id] = hoursOf([{ start: at.getTime(), change }], since);
    }
    const day = dayOf(normalize(PREFS as never), hours);

    expect(day.home[3]).toBeCloseTo(0.9, 5);
    expect(day.grid[3]).toBeCloseTo(0.5, 5);
    expect(day.bat[3]).toBeCloseTo(0.2, 5);
    expect(day.sun[3]).toBeCloseTo(0.2, 5);
    expect(total(day.home)).toBeCloseTo(0.9, 5);
  });
});
