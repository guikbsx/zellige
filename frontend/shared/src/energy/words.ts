// How the figures of the energy are written, and what each thing is called.
import type { Hass } from '../hass';
import type { EnergyWhat } from '../layout';
import type { PlainKey } from '../strings';

export const SUN = '#FFE14D';
export const BATTERY = '#5FD0A0';
export const GRID = '#6FB7FF';

export function written(hass: Hass | undefined, value: number, digits = 0, fixed = digits) {
  return new Intl.NumberFormat(hass?.locale?.language ?? hass?.language, {
    minimumFractionDigits: fixed,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Watts, or kilowatts from a thousand when `short` asks. */
export function power(hass: Hass | undefined, value: number, short = false) {
  return short && Math.abs(value) >= 1000
    ? { value: written(hass, value / 1000, 1), unit: 'kW' }
    : { value: written(hass, value), unit: 'W' };
}

export const inWatts = (hass: Hass | undefined, value: number) => `${written(hass, value)} W`;

export function money(hass: Hass | undefined, value: number) {
  const currency = hass?.config?.currency || 'EUR';
  return new Intl.NumberFormat(hass?.locale?.language ?? hass?.language, {
    style: 'currency',
    currency,
  }).format(value);
}

/** The unit a meter counts in, as its sensor says it. */
export const unitOf = (hass: Hass, stat: string) =>
  String(hass.states?.[stat]?.attributes.unit_of_measurement ?? '');

export const WHAT_NAME: Record<EnergyWhat, PlainKey> = {
  house: 'wall_energy_house',
  solar: 'wall_energy_solar',
  battery: 'wall_energy_battery',
  grid: 'wall_energy_grid',
  today: 'wall_energy_today',
  gas: 'wall_energy_gas',
  water: 'wall_energy_water',
};

export const WHAT_ICON: Record<EnergyWhat, string> = {
  house: 'home',
  solar: 'solar-panel',
  battery: 'home-battery',
  grid: 'power-grid',
  today: 'bolt',
  gas: 'gas-meter',
  water: 'water-volume',
};
