// The tiles of the energy of the house: they read the dashboard of Home Assistant and
// open the pages of the wall; they switch nothing.
import { css, html, nothing, type TemplateResult } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Hass } from '../hass';
import { iconBody } from '../icons';
import { ENERGY_SIZES, type EnergyWhat, type Tile } from '../layout';
import type { Say } from '../strings';

import { type Energy, type Hours, energyOf, todayOf } from './data';
import { added, dayOf, electricity, moneyOf, total, electricStats } from './day';
import { type Flows, liveOf, measured } from './flows';
import { BATTERY, GRID, SUN, WHAT_ICON, WHAT_NAME, money, power, unitOf, written } from './words';

/** What the Energy dashboard holds enough for, as the editor offers it. */
export function offered(energy: Energy): EnergyWhat[] {
  const has: Record<EnergyWhat, boolean> = {
    house: energy.solar.length + energy.grid.length > 0,
    solar: energy.solar.length > 0,
    battery: energy.battery.length > 0,
    grid: energy.grid.length > 0,
    today: energy.solar.length + energy.grid.length > 0,
    gas: energy.gas.length > 0,
    water: energy.water.length > 0,
  };
  return (Object.keys(ENERGY_SIZES) as EnergyWhat[]).filter((what) => has[what]);
}

export const batteryWord = (flows: Flows, text: Say) => {
  const bat = flows.bat;
  if (bat === null) return text('wall_unavailable');
  if (bat === undefined || bat === 0) return text('wall_energy_idle');
  return text(bat < 0 ? 'wall_energy_charging' : 'wall_energy_supplying');
};

interface Figures {
  value: string;
  unit: string;
}

const NONE: Figures = { value: '…', unit: '' };

interface Drawn {
  word: string;
  figure: Figures;
  rows?: Array<{ icon: string; color: string; name: string; value: string }>;
  /** The charge of the battery, from 0 to 1. */
  level?: number | undefined;
  look?: string;
}

interface Read {
  hass: Hass;
  energy: Energy;
  text: Say;
  changed: () => void;
}

const figureOf = (hass: Hass, value: number | null | undefined, text: Say, short = false) =>
  typeof value === 'number'
    ? power(hass, value, short)
    : { value: text('wall_energy_unknown'), unit: '' };

const today = (read: Read, stats: string[]): { hours: Hours } | undefined => {
  const hours = todayOf(read.hass, stats, read.changed);
  return hours ? { hours } : undefined;
};

/** What each kind of tile says. */
const SAYS: Record<EnergyWhat, (read: Read) => Drawn> = {
  house: ({ hass, energy, text }) => {
    if (!measured(energy)) return { word: text('wall_energy_now'), figure: NONE };
    const flows = liveOf(hass, energy);
    const rows: Drawn['rows'] = [];
    const row = (
      icon: string,
      color: string,
      name: string,
      value: number | null | undefined,
      sign = '',
    ) => {
      if (value === undefined) return;
      const figure = figureOf(hass, value === null ? null : Math.abs(value), text);
      rows.push({ icon, color, name, value: `${sign}${figure.value} ${figure.unit}`.trim() });
    };
    row('solar-panel', SUN, text('wall_energy_sun'), flows.sun);
    row(
      'home-battery',
      BATTERY,
      text('wall_energy_battery'),
      flows.bat,
      (flows.bat ?? 0) < 0 ? '+ ' : '',
    );
    const sold = typeof flows.grid === 'number' && flows.grid < 0;
    row('power-grid', GRID, text(sold ? 'wall_energy_selling' : 'wall_energy_grid'), flows.grid);
    return { word: text('wall_energy_now'), figure: figureOf(hass, flows.home, text), rows };
  },
  solar: (read) => {
    const { hass, energy, text } = read;
    const sun = liveOf(hass, energy).sun;
    const day = today(read, electricity(energy).solar);
    const made = day && total(added(day.hours, electricity(energy).solar));
    return {
      word: made === undefined ? '' : text('wall_energy_day', { value: written(hass, made, 1) }),
      figure: figureOf(hass, sun, text, true),
      look: sun ? 'sun' : '',
    };
  },
  battery: ({ hass, energy, text }) => {
    const flows = liveOf(hass, energy);
    const soc = flows.soc;
    return {
      word: batteryWord(flows, text),
      figure:
        typeof soc === 'number'
          ? { value: written(hass, soc), unit: '%' }
          : figureOf(hass, typeof flows.bat === 'number' ? Math.abs(flows.bat) : flows.bat, text),
      level: typeof soc === 'number' ? soc / 100 : undefined,
    };
  },
  grid: ({ hass, energy, text }) => {
    const grid = liveOf(hass, energy).grid;
    return {
      word: !grid ? '' : text(grid < 0 ? 'wall_energy_selling' : 'wall_energy_buying'),
      figure: figureOf(hass, typeof grid === 'number' ? Math.abs(grid) : grid, text, true),
    };
  },
  today: (read) => {
    const { hass, energy, text, changed } = read;
    const day = today(read, electricStats(energy));
    const house = day && total(dayOf(energy, day.hours).home);
    const cost = moneyOf(hass, energy, changed);
    const also = energy.gas.length + energy.water.length > 0;
    return {
      word: cost
        ? also
          ? text('wall_energy_with', { value: money(hass, cost.total) })
          : money(hass, cost.total)
        : text('wall_energy_electricity'),
      figure: house === undefined ? NONE : { value: written(hass, house, 1), unit: 'kWh' },
    };
  },
  gas: (read) => meterSays(read, read.energy.gas, 1),
  water: (read) => meterSays(read, read.energy.water, 0),
};

function meterSays(read: Read, meters: Energy['gas'], digits: number): Drawn {
  const stats = meters.map((one) => one.stat);
  const day = today(read, stats);
  const used = day && total(added(day.hours, stats));
  return {
    word: read.text('wall_energy_today'),
    figure:
      used === undefined
        ? NONE
        : { value: written(read.hass, used, digits), unit: unitOf(read.hass, stats[0]!) },
  };
}

const svg = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

export interface EnergyTileShown {
  name: string;
  icon: string;
  /** What a screen reader hears. */
  label: string;
  face: TemplateResult;
  classes: string;
}

export function energyTile(
  hass: Hass,
  tile: Tile,
  text: Say,
  changed: () => void,
): EnergyTileShown {
  const what = tile.what!;
  const name = tile.name || text(WHAT_NAME[what]);
  const icon = tile.icon ?? WHAT_ICON[what];
  const energy = energyOf(hass, changed);
  const drawn: Drawn =
    energy && offered(energy).indexOf(what) >= 0
      ? SAYS[what]({ hass, energy, text, changed })
      : { word: energy === undefined ? '' : text('wall_energy_none'), figure: NONE };
  const { word, figure, rows, level, look } = drawn;
  const large = tile.size === 'large';
  const filled = tile.size === 'tall' && level !== undefined;
  const big = html`<span class="figure"
    >${figure.value}${figure.unit ? html`<small> ${figure.unit}</small>` : ''}</span
  >`;
  const circle = html`<span class="circle">${svg(icon)}</span>`;
  const label = html`<span class="label"
    ><span class="name">${name}</span><span class="word">${word}</span></span
  >`;
  const face = large
    ? html`<div class="face nrg-large" aria-hidden="true">
        <span class="nrg-head">${circle}${label}</span>
        ${big}
        <span class="nrg-rows"
          >${(rows ?? []).map(
            (row) =>
              html`<span style="color:${row.color}">${svg(row.icon)}</span><span>${row.name}</span
                ><b>${row.value}</b>`,
          )}</span
        >
      </div>`
    : html`<div class="face" aria-hidden="true">
        ${
          filled
            ? // It stops under the words, however full.
              html`<span
                class="nrg-fill"
                style="height:calc(40px + (100% - 148px) * ${level!.toFixed(2)})"
                ><span class="hatch"></span
              ></span>`
            : nothing
        }
        <span class="top">${circle}${tile.size === 'small' || filled ? '' : big}</span>
        ${
          tile.size === 'small'
            ? html`<span class="label"
                ><span class="name nrg-figure">${figure.value} ${figure.unit}</span
                ><span class="word">${name}</span></span
              >`
            : filled
              ? html`${label}${big}`
              : label
        }
      </div>`;
  return {
    name,
    icon,
    label: `${name}, ${figure.value} ${figure.unit} ${word}`.trim(),
    face,
    classes: `nrg ${look === 'sun' ? 'nrg-sun' : ''} ${filled ? 'nrg-tall' : ''}`,
  };
}

export const energyStyles = css`
  .tile.nrg .word {
    display: block;
  }
  .tile.nrg.small .word {
    display: block;
  }
  .nrg-figure {
    font-size: 19px;
    font-weight: 700;
  }
  .nrg-sun.tile {
    border-color: #ffe14d;
    background: #ffe14d;
    color: #111210;
  }
  .nrg-sun .word,
  .nrg-sun .figure small {
    color: #56491a;
  }
  .nrg-large {
    flex-direction: column;
    justify-content: space-between;
    padding: 14px 16px;
  }
  .nrg-head {
    display: flex;
    align-items: center;
  }
  .nrg-head .label {
    margin-left: 12px;
  }
  .nrg-large > .figure {
    margin: 0;
    font-size: 44px;
  }
  .nrg-rows {
    display: grid;
    grid-template-columns: 20px 1fr auto;
    grid-gap: 6px 8px;
    align-items: center;
    font-size: 14px;
  }
  .nrg-rows svg {
    display: block;
    width: 18px;
    height: 18px;
  }
  .tile.nrg.tall .face {
    flex-direction: column;
    justify-content: flex-start;
    padding: 11px;
  }
  .tile.nrg.tall .label {
    margin-top: 8px;
  }
  .nrg-tall .face > * {
    position: relative;
  }
  .nrg-tall .nrg-fill {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    background: #5fd0a0;
  }
  .nrg-tall .nrg-fill .hatch {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    background: repeating-linear-gradient(
      -45deg,
      transparent 0,
      transparent 6px,
      rgba(17, 18, 16, 0.12) 6px,
      rgba(17, 18, 16, 0.12) 10px
    );
  }
  .nrg-tall .face > .figure {
    margin: auto 0 0;
    color: #111210;
  }
  .nrg-tall .face > .figure small {
    color: #111210;
  }
`;
