// The pages of the energy beyond the view of now: the day, its cost, gas and water, the
// battery, the appliances. A page is offered only when its data exists (FR-026).
import { html, nothing, type TemplateResult } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import {
  all,
  type Device,
  type Energy,
  forecastOf,
  fossilOf,
  todayOf,
} from '@zellige/shared/energy/data';
import {
  added,
  type Day,
  dayOf,
  electricity,
  electricStats,
  type Money,
  total,
} from '@zellige/shared/energy/day';
import { type Flows, watts } from '@zellige/shared/energy/flows';
import { batteryWord } from '@zellige/shared/energy/tile';
import { BATTERY, GRID, money, power, SUN, unitOf, written } from '@zellige/shared/energy/words';
import type { Hass } from '@zellige/shared/hass';
import { iconBody } from '@zellige/shared/icons';
import type { Say } from '@zellige/shared/strings';
import type { Sibling } from '@zellige/shared/websocket/device-get';
import { nameOf } from '@zellige/shared/draw/shown';

import { touch } from '../touch';
import { chart } from './chart';
import { big } from './views';

export interface EnergyState {
  /** Which of the two tabs of a page is chosen. */
  tab?: string | undefined;
  hour?: number | undefined;
  /** Who uses the energy, in the place of the pages; then one of them. */
  devices?: boolean;
  device?: string | undefined;
}

export interface EnergyPage {
  hass: Hass;
  text: Say;
  energy: Energy;
  state: EnergyState;
  set: (patch: Partial<EnergyState>) => void;
  changed: () => void;
}

const draw = (name: string, color = '') =>
  html`<svg viewBox="0 0 24 24" style=${color ? `color:${color}` : nothing}>
    ${unsafeSVG(iconBody(name))}
  </svg>`;

const waiting = ({ text }: EnergyPage) => html`<p class="nrg-empty">${text('wall_loading')}</p>`;

export const tabs = (page: EnergyPage, choices: Array<[string, string, string?]>, chosen: string) =>
  html`<div class="nrg-tabs">
    ${choices.map(
      ([id, label, figure]) =>
        html`<button
          type="button"
          class=${id === chosen ? 'nrg-tab on' : 'nrg-tab'}
          aria-pressed=${String(id === chosen)}
          ${touch(() => ({ tap: () => page.set({ tab: id, hour: undefined }) }))}
        >
          <span>${label}</span>${figure ? html`<b>${figure}</b>` : nothing}
        </button>`,
    )}
  </div>`;

const kwh = (hass: Hass, value: number) => `${written(hass, value, 1)} kWh`;

export function dayData({ hass, energy, changed }: EnergyPage): Day | null | undefined {
  const hours = todayOf(hass, electricStats(energy), changed);
  return hours && dayOf(energy, hours);
}

export function dayPage(page: EnergyPage): TemplateResult {
  const { hass, text, energy, state, set, changed } = page;
  const day = dayData(page);
  if (!day) return waiting(page);
  const sun = energy.solar.length > 0;
  const tab = sun && state.tab === 'solar' ? 'solar' : 'house';
  const forecast =
    tab === 'solar'
      ? forecastOf(
          hass,
          all(energy.solar, (one) => one.forecast),
          changed,
        )
      : null;
  const series =
    tab === 'solar'
      ? [{ values: day.solar, color: SUN }]
      : [
          { values: day.grid, color: GRID },
          { values: day.bat, color: BATTERY },
          { values: day.sun, color: SUN },
        ];
  const legend: Array<[boolean, string, string]> = [
    [sun, SUN, text('wall_energy_sun')],
    [energy.battery.length > 0, BATTERY, text('wall_energy_battery')],
    [energy.grid.length > 0, GRID, text('wall_energy_grid')],
  ];
  return html`<div class="nrg-page">
    ${
      sun
        ? tabs(
            page,
            [
              ['house', text('wall_energy_house'), kwh(hass, total(day.home))],
              ['solar', text('wall_energy_solar'), kwh(hass, total(day.solar))],
            ],
            tab,
          )
        : html`<p class="nrg-figure-line">${big(written(hass, total(day.home), 1), 'kWh', 44)}</p>`
    }
    <div class="nrg-legend">
      ${
        tab === 'house'
          ? legend.map(([shown, color, name]) =>
              shown ? html`<span><i style="background:${color}"></i>${name}</span>` : nothing,
            )
          : html`<span><i style="background:${SUN}"></i>${text('energy_made')}</span>
              ${forecast ? html`<span>${text('energy_expected', { value: kwh(hass, total(forecast)) })}</span>` : nothing}`
      }
    </div>
    ${chart({
      hass,
      text,
      series,
      unit: 'kWh',
      digits: 1,
      forecast: forecast ?? undefined,
      hour: state.hour,
      pick: (hour) => set({ hour }),
      height: sun ? 205 : 190,
    })}
  </div>`;
}

const LINES = {
  bought: ['bolt', GRID, 'energy_line_bought'],
  sold: ['solar-panel', SUN, 'energy_line_sold'],
  gas: ['gas-meter', 'var(--hot)', 'wall_energy_gas'],
  water: ['water-volume', GRID, 'wall_energy_water'],
} as const;

export function costPage(page: EnergyPage, costs: Money): TemplateResult {
  const { hass, text, energy, changed } = page;
  const unit = (kind: keyof typeof LINES) =>
    kind === 'gas' || kind === 'water' ? unitOf(hass, energy[kind][0]!.stat) : 'kWh';
  const bought = electricity(energy).bought;
  const fossil = fossilOf(hass, bought, changed);
  const amount = costs.lines.find((one) => one.kind === 'bought')?.amount;
  return html`<div class="nrg-page">
    <p class="nrg-figure-line">${big(money(hass, costs.total), '', 56)}</p>
    ${costs.lines.map((line) => {
      const [icon, color, name] = LINES[line.kind];
      return html`<div class="nrg-line">
        ${draw(icon, color)}
        <span
          ><b>${text(name)}</b
          ><i
            >${written(hass, line.amount, line.kind === 'water' ? 0 : 1)} ${unit(line.kind)}</i
          ></span
        >
        <strong>${money(hass, line.cost)}</strong>
      </div>`;
    })}
    ${
      fossil !== null && fossil !== undefined && amount !== undefined
        ? html`<p class="nrg-small">
            ${text('energy_fossil', { value: written(hass, fossil, 1), total: written(hass, amount, 1) })}
          </p>`
        : nothing
    }
  </div>`;
}

export function metersPage(page: EnergyPage, wanted: 'gas' | 'water'): TemplateResult {
  const { hass, text, energy, state, set, changed } = page;
  const kinds = (['gas', 'water'] as const).filter((kind) => energy[kind].length);
  const chosen = kinds.find((kind) => kind === (state.tab ?? wanted)) ?? kinds[0]!;
  const meters = energy[chosen];
  const stats = meters.map((one) => one.stat);
  const costs = meters.map((one) => one.cost).filter(Boolean) as string[];
  const hours = todayOf(hass, [...stats, ...costs], changed);
  const unit = unitOf(hass, stats[0]!);
  const digits = chosen === 'gas' ? 1 : 0;
  const values = hours ? added(hours, stats) : [];
  const rate = meters.map((one) => one.rate).find(Boolean);
  const now = rate ? hass.states?.[rate] : undefined;
  const cost = hours && costs.length ? total(added(hours, costs)) : undefined;
  return html`<div class="nrg-page">
    ${
      kinds.length > 1
        ? tabs(
            page,
            [
              ['gas', text('wall_energy_gas')],
              ['water', text('wall_energy_water')],
            ],
            chosen,
          )
        : nothing
    }
    <div class="nrg-meter">
      ${hours ? big(written(hass, total(values), digits), unit, 56) : big('…', '', 56)}
      <span>
        ${now && Number.isFinite(Number(now.state)) ? html`<b>${text('energy_rate', { value: hass.formatEntityState?.(now) ?? now.state })}</b>` : nothing}
        ${cost !== undefined ? html`<i>${text('energy_cost_today', { value: money(hass, cost) })}</i>` : nothing}
      </span>
    </div>
    ${chart({
      hass,
      text,
      series: [{ values, color: chosen === 'gas' ? 'var(--hot)' : GRID }],
      unit,
      digits,
      hour: state.hour,
      pick: (hour) => set({ hour }),
      height: kinds.length > 1 ? 175 : 210,
    })}
  </div>`;
}

export function batteryPage(page: EnergyPage, flows: Flows): TemplateResult {
  const { hass, text, energy, changed } = page;
  const { soc, bat } = flows;
  const stats = electricity(energy);
  const hours = todayOf(hass, [...stats.out, ...stats.in], changed);
  const capacity = energy.battery.reduce((all, one) => {
    const read = one.capacityEntity ? watts(hass.states, one.capacityEntity) : null;
    return all + (read ?? one.capacity ?? 0);
  }, 0);
  const card = (name: string, figure: TemplateResult) =>
    html`<div class="nrg-stat"><span>${name}</span>${figure}</div>`;
  const nowWatts = typeof bat === 'number' ? power(hass, Math.abs(bat)) : undefined;
  return html`<div class="nrg-battery">
    <span class="nrg-tank">
      <span class=${soc ? 'nrg-level' : 'nrg-level empty'} style="height:${Math.max(8, soc ?? 0)}%"
        ><i></i
      ></span>
      ${typeof soc === 'number' ? html`<b>${written(hass, soc)}<small> %</small></b>` : nothing}
    </span>
    <span class="nrg-stats">
      ${card(
        text(
          (bat ?? 0) < 0 ? 'energy_receives' : (bat ?? 0) > 0 ? 'energy_gives' : 'wall_energy_idle',
        ),
        nowWatts ? big(nowWatts.value, nowWatts.unit, 34) : big(text('wall_unavailable'), '', 22),
      )}
      ${capacity > 0 && typeof soc === 'number' ? card(text('energy_reserve'), big(written(hass, (capacity * soc) / 100, 1), 'kWh', 34)) : nothing}
      ${hours && stats.in.length ? card(text('energy_charged'), big(written(hass, total(added(hours, stats.in)), 1), 'kWh', 34)) : nothing}
      ${hours && stats.out.length ? card(text('energy_used_battery'), big(written(hass, total(added(hours, stats.out)), 1), 'kWh', 34)) : nothing}
    </span>
  </div>`;
}

export const batterySubtitle = (flows: Flows, text: Say) => batteryWord(flows, text);

export function deviceName(hass: Hass, { name, rate, stat }: Device): string {
  // As the Energy dashboard does: the given name, else that of the consumption.
  const state = hass.states?.[stat] ?? hass.states?.[rate ?? stat];
  return name ?? (state ? nameOf(hass, state) : stat.split(/[.:]/).pop()!.replace(/_/g, ' '));
}

/** The appliances that are not counted inside another one. */
const outer = (energy: Energy) => energy.devices.filter((one) => !one.inside);

export function devicesPage(page: EnergyPage, mode: 'now' | 'today', home: number | null) {
  const { hass, text, energy, set, changed } = page;
  const hours =
    mode === 'today'
      ? todayOf(hass, [...electricStats(energy), ...energy.devices.map((one) => one.stat)], changed)
      : {};
  if (!hours) return waiting(page);
  const value = (device: Device) =>
    mode === 'today'
      ? total(hours[device.stat] ?? [])
      : device.rate
        ? watts(hass.states, device.rate)
        : null;
  const listed = (mode === 'now' ? energy.devices.filter((one) => one.rate) : energy.devices)
    .map((device) => ({ device, value: value(device) }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const whole = mode === 'today' ? total(dayOf(energy, hours).home) : home;
  const counted = outer(energy).reduce((all, one) => all + (value(one) ?? 0), 0);
  const rest = whole === null ? null : Math.max(0, whole - counted);
  const top = Math.max(1e-9, ...listed.map((one) => one.value ?? 0), rest ?? 0);
  const said = (amount: number | null) =>
    amount === null
      ? text('wall_unavailable')
      : mode === 'today'
        ? kwh(hass, amount)
        : `${written(hass, amount)} W`;
  const row = (name: string, amount: number | null, tap?: () => void) =>
    html`<li>
      <button type="button" class="nrg-row" ${tap ? touch(() => ({ tap })) : nothing}>
        <i style="width:${((amount ?? 0) / top) * 100}%"></i>
        ${draw('plug')}<span>${name}</span><b>${said(amount)}</b>
      </button>
    </li>`;
  return html`<ul class="nrg-list" data-list="devices-${mode}">
    ${listed.map(({ device, value: amount }) =>
      row(deviceName(hass, device), amount, () => set({ device: device.stat, hour: undefined })),
    )}
    ${rest === null ? nothing : row(text('energy_rest'), rest)}
  </ul>`;
}

export function devicePage(
  page: EnergyPage,
  device: Device,
  siblings: Sibling[],
  toggle: (entityId: string) => void,
): TemplateResult {
  const { hass, text, state, set, changed } = page;
  const hours = todayOf(hass, [device.stat], changed);
  const values = hours ? added(hours, [device.stat]) : [];
  const now = device.rate ? watts(hass.states, device.rate) : null;
  // With several sockets, nothing says which one the appliance is on: none is offered.
  const plugs = siblings.filter((one) => one.main && one.entity_id.startsWith('switch.'));
  const plug = plugs.length === 1 ? plugs[0]!.entity_id : undefined;
  const on = plug ? hass.states?.[plug]?.state === 'on' : false;
  const figure = now === null ? undefined : power(hass, now);
  return html`<div class="nrg-page">
    <div class="nrg-pair">
      ${
        device.rate
          ? html`<div class="nrg-stat">
              <span>${text('energy_now')}</span
              >${figure ? big(figure.value, figure.unit, 44) : big(text('wall_unavailable'), '', 24)}
            </div>`
          : nothing
      }
      <div class="nrg-stat">
        <span>${text('wall_energy_today')}</span
        >${hours ? big(written(hass, total(values), 1), 'kWh', 44) : big('…', '', 44)}
      </div>
    </div>
    ${
      plug
        ? html`<button
            type="button"
            class="nrg-switch"
            role="switch"
            aria-checked=${String(on)}
            ${touch(() => ({ tap: () => toggle(plug) }))}
          >
            <span>${text('wall_plug')}</span><span class=${on ? 'nrg-flip on' : 'nrg-flip'}></span>
          </button>`
        : nothing
    }
    ${chart({
      hass,
      text,
      series: [{ values, color: SUN }],
      unit: 'kWh',
      digits: 2,
      hour: state.hour,
      pick: (hour) => set({ hour }),
      height: plug ? 105 : 170,
    })}
  </div>`;
}
