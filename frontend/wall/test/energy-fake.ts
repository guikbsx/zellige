// An installation with solar, a battery, the grid, gas, water and two appliances, and the
// eighteen situations the mockups were tried on.
import { entity } from './fake';

/** Name, sun, battery (+ gives, - takes), grid (+ bought, - sold), charge of the battery. */
type Case = [string, number | undefined | null, number | undefined, number, number | undefined];

export const CASES: Case[] = [
  ['juste', 1450, 0, 0, 68],
  ['surplus', 3200, -1200, -550, 68],
  ['charge', 2000, -700, 0, 40],
  ['sunbat', 900, 600, 0, 55],
  ['sungrid', 900, 0, 800, 55],
  ['trois', 800, 900, 600, 47],
  ['bat', 0, 650, 0, 62],
  ['reseau', 0, 0, 900, 55],
  ['creuses', 0, -2000, 2600, 30],
  ['double', 900, -1500, 1200, 35],
  ['revend', 0, 2500, -1800, 81],
  ['pleine', 3600, 0, -2900, 100],
  ['vide', 0, 0, 1100, 0],
  ['rien', 0, 30, 0, 58],
  ['gros', 2800, 3000, 3200, 64],
  ['sansbat', 2400, undefined, -1500, undefined],
  ['sanssol', undefined, 800, 400, 52],
  ['muet', null, 600, 400, 55],
];

export const PREFS = {
  energy_sources: [
    { type: 'solar', stat_energy_from: 'sensor.solar', stat_rate: 'sensor.solar_power' },
    {
      type: 'battery',
      stat_energy_from: 'sensor.battery_out',
      stat_energy_to: 'sensor.battery_in',
      stat_rate: 'sensor.battery_power',
      stat_soc: 'sensor.battery_level',
      capacity: 10,
    },
    {
      type: 'grid',
      stat_energy_from: 'sensor.bought',
      stat_energy_to: 'sensor.sold',
      stat_rate: 'sensor.grid_power',
      stat_cost: 'sensor.cost',
      stat_compensation: 'sensor.earned',
    },
    {
      type: 'gas',
      stat_energy_from: 'sensor.gas',
      stat_rate: 'sensor.gas_flow',
      stat_cost: 'sensor.gas_cost',
    },
    { type: 'water', stat_energy_from: 'sensor.water', stat_cost: 'sensor.water_cost' },
  ],
  device_consumption: [
    { stat_consumption: 'sensor.oven', stat_rate: 'sensor.oven_power', name: 'Oven' },
    { stat_consumption: 'sensor.kettle', name: 'Kettle' },
  ],
};

/** What each statistic adds in each hour of the fake day. */
export const PER_HOUR: Record<string, number> = {
  'sensor.solar': 0.6,
  'sensor.battery_out': 0.2,
  'sensor.battery_in': 0.3,
  'sensor.bought': 0.5,
  'sensor.sold': 0.1,
  'sensor.cost': 0.12,
  'sensor.earned': 0.01,
  'sensor.gas': 0.1,
  'sensor.gas_cost': 0.09,
  'sensor.water_cost': 0.02,
  'sensor.water': 4,
  'sensor.oven': 0.25,
  'sensor.kettle': 0.05,
};

const power = (id: string, value: number | null) =>
  entity(id, value === null ? 'unavailable' : String(value), { unit_of_measurement: 'W' });

export function sensors([, sun, bat, grid, soc]: Case) {
  return [
    power('sensor.solar_power', sun ?? null),
    power('sensor.battery_power', bat ?? 0),
    power('sensor.grid_power', grid),
    entity('sensor.battery_level', String(soc ?? 0)),
    power('sensor.oven_power', 400),
    entity('sensor.gas_flow', '0.4', { unit_of_measurement: 'm³/h' }),
  ];
}

/** Without the sources a situation does not have. */
export const prefsFor = ([, sun, bat]: Case) => ({
  ...PREFS,
  energy_sources: PREFS.energy_sources.filter(
    (source) =>
      !(source.type === 'solar' && sun === undefined) &&
      !(source.type === 'battery' && bat === undefined),
  ),
});

export function answers(prefs: unknown = PREFS) {
  return async (message: { type: string; statistic_ids?: string[] }) => {
    if (message.type === 'energy/get_prefs') {
      if (!prefs) throw new Error('No prefs');
      return prefs;
    }
    if (message.type === 'recorder/statistics_during_period') {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      return Object.fromEntries(
        message.statistic_ids!.map((id) => [
          id,
          [{ start: start.getTime(), change: PER_HOUR[id] ?? 0 }],
        ]),
      );
    }
    if (message.type === 'energy/info') return { cost_sensors: {}, solar_forecast_domains: [] };
    return { entities: [], players: [] };
  };
}
