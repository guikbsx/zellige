// What the house does now, from the powers that are measured. The three views and the
// tiles all read this one model, so that they cannot say different figures (FR-025).
import type { Hass, States } from '../hass';

import type { Energy } from './data';

/** A power of each source: `undefined` when there is none, `null` when it does not answer. */
export interface Powers {
  sun?: number | null | undefined;
  /** Positive: the battery gives; negative: it charges. */
  bat?: number | null | undefined;
  /** Positive: bought; negative: sold. */
  grid?: number | null | undefined;
  /** The charge of the battery, in percent. */
  soc?: number | null | undefined;
}

export type Source = 'sun' | 'bat' | 'grid';

export interface Flows extends Powers {
  /** Nothing when a power is missing: it is never worked out from half of them. */
  home: number | null;
  /** What feeds the house: the sun first, then the battery, then the grid. */
  share: Record<Source, number>;
}

export function flows(powers: Powers): Flows {
  const { sun, bat, grid } = powers;
  const share = { sun: 0, bat: 0, grid: 0 };
  if (sun === null || bat === null || grid === null) return { ...powers, home: null, share };
  // Meters read at different moments can disagree by a little: a house never uses less than 0.
  const home = Math.max(0, (sun ?? 0) + (bat ?? 0) + (grid ?? 0));
  share.sun = Math.min(sun ?? 0, home);
  share.bat = Math.min(Math.max(bat ?? 0, 0), home - share.sun);
  share.grid = home - share.sun - share.bat;
  return { ...powers, home, share };
}

const SCALE: Record<string, number> = { kW: 1000, MW: 1_000_000, mW: 0.001 };

/** The watts a sensor says, or `null` when it does not. */
export function watts(states: States | undefined, id: string): number | null {
  const state = states?.[id];
  const value = state?.state.trim() ? Number(state.state) : NaN;
  if (!Number.isFinite(value)) return null;
  return value * (SCALE[String(state!.attributes.unit_of_measurement)] ?? 1);
}

/** The sum of the sources of one kind; `null` as soon as one of them says nothing. */
function sum(states: States | undefined, rates: Array<string | undefined>) {
  if (!rates.length) return undefined;
  let total = 0;
  for (const rate of rates) {
    const value = rate ? watts(states, rate) : null;
    if (value === null) return null;
    total += value;
  }
  return Math.round(total);
}

/** The charge of the batteries, weighted by what each holds. */
export function chargeOf(states: States | undefined, energy: Energy): number | null | undefined {
  if (!energy.battery.some((one) => one.soc)) return undefined;
  let total = 0;
  let weights = 0;
  for (const { soc, capacity } of energy.battery) {
    const value = soc ? Number(states?.[soc]?.state) : NaN;
    if (!Number.isFinite(value)) continue;
    total += value * (capacity || 1);
    weights += capacity || 1;
  }
  return weights ? Math.round(total / weights) : null;
}

export function liveOf(hass: Hass, energy: Energy): Flows {
  const { states } = hass;
  // A grid source that only counts energy has no power of its own to miss when another has one.
  const grid = energy.grid.map((one) => one.rate).filter(Boolean);
  const sun = sum(
    states,
    energy.solar.map((one) => one.rate),
  );
  return flows({
    sun: typeof sun === 'number' ? Math.max(0, sun) : sun,
    bat: sum(
      states,
      energy.battery.map((one) => one.rate),
    ),
    grid: energy.grid.length ? sum(states, grid.length ? grid : [undefined]) : undefined,
    soc: chargeOf(states, energy),
  });
}

/** Some power is measured: there is a « now » to show. */
export const measured = (energy: Energy) =>
  [...energy.solar, ...energy.battery, ...energy.grid].some((one) => one.rate);
