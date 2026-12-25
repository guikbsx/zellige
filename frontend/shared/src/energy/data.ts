// The only module that talks to the Energy dashboard of Home Assistant and to its
// statistics. These commands are not described by the developer documentation: each
// answer is read defensively, and a failure means « no energy », never an error.
import type { Hass } from '../hass';

export interface Meter {
  /** The statistic that counts up. */
  stat: string;
  /** The statistic of what it cost, or earned. */
  cost?: string | undefined;
}

export interface Battery {
  out: string[];
  in: string[];
  rate?: string | undefined;
  soc?: string | undefined;
  capacity?: number | undefined;
  capacityEntity?: string | undefined;
}

export interface Device {
  stat: string;
  rate?: string | undefined;
  name?: string | undefined;
  /** Counted in the total of another device. */
  inside?: string | undefined;
}

export interface Energy {
  solar: Array<{ stat: string; rate?: string | undefined; forecast: string[] }>;
  battery: Battery[];
  grid: Array<{ from?: Meter | undefined; to?: Meter | undefined; rate?: string | undefined }>;
  gas: Array<Meter & { rate?: string | undefined }>;
  water: Array<Meter & { rate?: string | undefined }>;
  devices: Device[];
}

type Raw = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const num = (value: unknown) => (typeof value === 'number' ? value : undefined);
const list = (value: unknown): Raw[] => (Array.isArray(value) ? (value as Raw[]) : []);
const meter = (stat: unknown, cost: unknown): Meter | undefined => {
  const id = text(stat);
  return id ? { stat: id, cost: text(cost) } : undefined;
};
const ids = (...values: unknown[]) => values.map(text).filter(Boolean) as string[];

/** What `energy/get_prefs` says, in one shape whatever the version of the grid source. */
export function normalize(prefs: unknown): Energy {
  const energy: Energy = { solar: [], battery: [], grid: [], gas: [], water: [], devices: [] };
  const raw = (prefs ?? {}) as Raw;
  for (const source of list(raw.energy_sources)) {
    const rate = text(source.stat_rate);
    const stat = text(source.stat_energy_from);
    if (source.type === 'solar' && stat) {
      const forecast = source.config_entry_solar_forecast;
      energy.solar.push({ stat, rate, forecast: Array.isArray(forecast) ? forecast : [] });
    } else if (source.type === 'battery') {
      const whole = text(source.stat_energy_from);
      energy.battery.push({
        out: whole ? [whole] : ids(source.stat_energy_to_home, source.stat_energy_to_grid),
        in: text(source.stat_energy_to)
          ? ids(source.stat_energy_to)
          : ids(source.stat_energy_from_grid, source.stat_energy_from_solar),
        rate,
        soc: text(source.stat_soc),
        capacity: num(source.capacity),
        capacityEntity: text(source.entity_capacity),
      });
    } else if (source.type === 'grid') {
      // Before Home Assistant joined them, one source listed what comes in and goes out.
      if (source.flow_from || source.flow_to) {
        for (const one of list(source.flow_from)) {
          energy.grid.push({ from: meter(one.stat_energy_from, one.stat_cost) });
        }
        for (const one of list(source.flow_to)) {
          energy.grid.push({ to: meter(one.stat_energy_to, one.stat_compensation) });
        }
        for (const one of list(source.power)) energy.grid.push({ rate: text(one.stat_rate) });
      } else {
        energy.grid.push({
          from: meter(source.stat_energy_from, source.stat_cost),
          to: meter(source.stat_energy_to, source.stat_compensation),
          rate,
        });
      }
    } else if ((source.type === 'gas' || source.type === 'water') && stat) {
      energy[source.type].push({ stat, cost: text(source.stat_cost), rate });
    }
  }
  for (const one of list(raw.device_consumption)) {
    const stat = text(one.stat_consumption);
    if (stat) {
      energy.devices.push({
        stat,
        rate: text(one.stat_rate),
        name: text(one.name),
        inside: text(one.included_in_stat),
      });
    }
  }
  return energy;
}

/** The entities whose state says what happens now. */
export const liveIds = ({ solar, battery, grid, gas, water, devices }: Energy) =>
  [
    ...[...solar, ...battery, ...grid, ...gas, ...water, ...devices].map((one) => one.rate),
    ...battery.map((one) => one.soc),
  ].filter(Boolean) as string[];

/** `flatMap`, which Chrome 67 lacks. */
export const all = <T, U>(list: T[], of: (one: T) => U[]): U[] =>
  list.reduce<U[]>((found, one) => found.concat(of(one)), []);

/** Nothing was set in the Energy dashboard. */
export const isEmpty = ({ solar, battery, grid, gas, water, devices }: Energy) =>
  solar.length + battery.length + grid.length + gas.length + water.length + devices.length === 0;

interface Cached<T> {
  value?: T;
  at: number;
  waiting: boolean;
  listeners: Set<() => void>;
}

/** One answer per question and per connection, asked again once it is old. */
const CACHE = new Map<string, Cached<unknown>>();

export const forget = () => CACHE.clear();

/**
 * What was last answered to `key`: `undefined` while the first answer is on its way, `null`
 * when Home Assistant does not say. `changed` is called when a new answer arrives.
 */
function cached<T>(
  hass: Hass,
  key: string,
  age: number,
  ask: () => Promise<T>,
  changed: () => void,
): T | null | undefined {
  let entry = CACHE.get(key) as Cached<T | null> | undefined;
  if (!entry) CACHE.set(key, (entry = { at: 0, waiting: false, listeners: new Set() }));
  const one = entry;
  if (!one.waiting && Date.now() - one.at >= age && hass.callWS) {
    one.waiting = true;
    const done = (value: T | null) => {
      one.value = value;
      one.at = Date.now();
      one.waiting = false;
      const heard = Array.from(one.listeners);
      one.listeners.clear();
      heard.forEach((listener) => listener());
    };
    ask().then(done, () => done(null));
  }
  if (one.waiting) one.listeners.add(changed);
  return one.value;
}

const MINUTE = 60_000;

const call = <T>(hass: Hass, message: Raw) => hass.callWS!<T>(message);

/** The sources, or `null` without an Energy dashboard. */
export function energyOf(hass: Hass, changed: () => void): Energy | null | undefined {
  return cached(
    hass,
    'prefs',
    5 * MINUTE,
    async () => {
      const energy = normalize(await call(hass, { type: 'energy/get_prefs' }));
      return isEmpty(energy) ? null : energy;
    },
    changed,
  );
}

const midnight = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

/** Each statistic of today, by hour of the day. */
export type Hours = Record<string, number[]>;

export function hoursOf(rows: unknown, since: number): number[] {
  const hours: number[] = [];
  for (const row of list(rows)) {
    const at = typeof row.start === 'number' ? row.start : Date.parse(String(row.start));
    const hour = Math.floor((at - since) / 3_600_000);
    const change = num(row.change);
    if (hour >= 0 && hour < 25 && change !== undefined) hours[hour] = (hours[hour] ?? 0) + change;
  }
  return hours;
}

export function todayOf(
  hass: Hass,
  stats: string[],
  changed: () => void,
): Hours | null | undefined {
  if (!stats.length) return {};
  const since = midnight().getTime();
  const wanted = Array.from(new Set(stats)).sort();
  return cached(
    hass,
    `today ${since} ${wanted.join(' ')}`,
    5 * MINUTE,
    async () => {
      const answer = await call<Raw>(hass, {
        type: 'recorder/statistics_during_period',
        start_time: new Date(since).toISOString(),
        statistic_ids: wanted,
        period: 'hour',
        units: { energy: 'kWh' },
        types: ['change'],
      });
      const hours: Hours = {};
      for (const id of wanted) hours[id] = hoursOf(answer[id], since);
      return hours;
    },
    changed,
  );
}

/** The statistics of cost that Home Assistant made itself, by the statistic they price. */
export function costSensorsOf(hass: Hass, changed: () => void) {
  return cached(
    hass,
    'info',
    30 * MINUTE,
    async () =>
      (await call<{ cost_sensors?: Record<string, string> }>(hass, { type: 'energy/info' }))
        .cost_sensors ?? {},
    changed,
  );
}

/** The watt-hours expected for each hour of today, by hour. */
export function forecastOf(hass: Hass, entries: string[], changed: () => void) {
  if (!entries.length) return null;
  const since = midnight().getTime();
  return cached(
    hass,
    `forecast ${since}`,
    30 * MINUTE,
    async () => {
      const answer = await call<Record<string, { wh_hours?: Record<string, number> }>>(hass, {
        type: 'energy/solar_forecast',
      });
      const hours: number[] = [];
      for (const id of entries) {
        for (const [when, wh] of Object.entries(answer[id]?.wh_hours ?? {})) {
          const hour = Math.floor((Date.parse(when) - since) / 3_600_000);
          if (hour >= 0 && hour < 24) hours[hour] = (hours[hour] ?? 0) + wh / 1000;
        }
      }
      return hours.length ? hours : null;
    },
    changed,
  );
}

/**
 * The part of what was bought today that is of fossil origin, when a sensor of the carbon
 * of the grid exists. `hass.entities` is not described by the documentation either.
 */
export function fossilOf(hass: Hass, stats: string[], changed: () => void) {
  const share = Object.entries(hass.entities ?? {}).find(
    ([id, entry]) =>
      entry.platform === 'co2signal' && hass.states?.[id]?.attributes.unit_of_measurement === '%',
  )?.[0];
  if (!share || !stats.length) return null;
  const since = midnight().getTime();
  return cached(
    hass,
    `fossil ${since}`,
    15 * MINUTE,
    async () => {
      const answer = await call<Record<string, number>>(hass, {
        type: 'energy/fossil_energy_consumption',
        start_time: new Date(since).toISOString(),
        end_time: new Date().toISOString(),
        energy_statistic_ids: stats,
        co2_statistic_id: share,
        period: 'day',
      });
      const values = Object.values(answer);
      return values.length ? values.reduce((all, one) => all + one, 0) : null;
    },
    changed,
  );
}
