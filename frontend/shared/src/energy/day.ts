// The day of the house, hour by hour, from the statistics of today (FR-025, FR-026).
import type { Hass } from '../hass';

import { all, type Energy, type Hours, type Meter, costSensorsOf, todayOf } from './data';

/** The sum of several statistics, hour by hour. */
export function added(hours: Hours, stats: string[]): number[] {
  const total: number[] = [];
  for (const id of stats) {
    hours[id]?.forEach((value, hour) => (total[hour] = (total[hour] ?? 0) + value));
  }
  return total;
}

export const total = (values: number[]) => values.reduce((all, one) => all + one, 0);

const imports = (energy: Energy) => all(energy.grid, (one) => (one.from ? [one.from] : []));
const exports_ = (energy: Energy) => all(energy.grid, (one) => (one.to ? [one.to] : []));

/** Every statistic of the electricity of the house. */
export function electricity(energy: Energy) {
  return {
    bought: imports(energy).map((one) => one.stat),
    sold: exports_(energy).map((one) => one.stat),
    solar: energy.solar.map((one) => one.stat),
    out: all(energy.battery, (one) => one.out),
    in: all(energy.battery, (one) => one.in),
  };
}

/** Every statistic of the electricity of the house, in one list. */
export const electricStats = (energy: Energy) =>
  all(Object.values(electricity(energy)) as string[][], (stats) => stats);

export interface Day {
  /** What the house used in each hour, and where it came from. */
  home: number[];
  sun: number[];
  bat: number[];
  grid: number[];
  solar: number[];
  /** Whether anything counts the electricity at all. */
  counted: boolean;
}

export function dayOf(energy: Energy, hours: Hours): Day {
  const stats = electricity(energy);
  const bought = added(hours, stats.bought);
  const sold = added(hours, stats.sold);
  const solar = added(hours, stats.solar);
  const out = added(hours, stats.out);
  const into = added(hours, stats.in);
  const day: Day = { home: [], sun: [], bat: [], grid: [], solar, counted: false };
  for (let hour = 0; hour < 24; hour++) {
    const at = (values: number[]) => values[hour] ?? 0;
    const home = Math.max(0, at(bought) + at(solar) + at(out) - at(sold) - at(into));
    day.home[hour] = home;
    day.grid[hour] = Math.min(at(bought), home);
    day.bat[hour] = Math.min(at(out), home - day.grid[hour]!);
    day.sun[hour] = home - day.grid[hour]! - day.bat[hour]!;
  }
  day.counted = stats.bought.length + stats.solar.length > 0;
  return day;
}

export interface Line {
  kind: 'bought' | 'sold' | 'gas' | 'water';
  amount: number;
  /** Negative for what was sold. */
  cost: number;
}

export interface Money {
  lines: Line[];
  total: number;
}

const priced = (meters: Meter[], sensors: Record<string, string>) =>
  meters.map((one) => one.cost ?? sensors[one.stat]).filter(Boolean) as string[];

/** What today costs; `null` when nothing has a price, `undefined` while it is asked. */
export function moneyOf(hass: Hass, energy: Energy, changed: () => void): Money | null | undefined {
  const sensors = costSensorsOf(hass, changed);
  if (sensors === undefined) return undefined;
  const groups: Array<[Line['kind'], Meter[]]> = [
    ['bought', imports(energy)],
    ['sold', exports_(energy)],
    ['gas', energy.gas],
    ['water', energy.water],
  ];
  const wanted = groups.map(([kind, meters]) => ({
    kind,
    stats: meters.map((one) => one.stat),
    costs: priced(meters, sensors ?? {}),
  }));
  if (!wanted.some((one) => one.costs.length)) return null;
  const hours = todayOf(
    hass,
    all(wanted, (one) => [...one.stats, ...one.costs]),
    changed,
  );
  if (!hours) return hours;
  const lines = wanted
    .filter((one) => one.costs.length)
    .map(({ kind, stats, costs }) => ({
      kind,
      amount: total(added(hours, stats)),
      cost: (kind === 'sold' ? -1 : 1) * total(added(hours, costs)),
    }));
  return { lines, total: total(lines.map((one) => one.cost)) };
}
