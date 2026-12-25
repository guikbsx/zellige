// The full screen of a tile of energy: which pages it has, what they are called, and where
// each leads. The holder keeps the pages turning, the close button and the dots.
import { html, type TemplateResult } from 'lit';

import { energyOf } from '@zellige/shared/energy/data';
import { type Flows, liveOf, measured } from '@zellige/shared/energy/flows';
import { moneyOf } from '@zellige/shared/energy/day';
import type { Hass } from '@zellige/shared/hass';
import type { EnergyView, EnergyWhat } from '@zellige/shared/layout';
import type { Say } from '@zellige/shared/strings';
import type { Sibling } from '@zellige/shared/websocket/device-get';

import { key } from '../sheets/panel';
import type { Arcs } from './geometry';
import {
  batteryPage,
  batterySubtitle,
  costPage,
  dayData,
  dayPage,
  devicePage,
  devicesPage,
  deviceName,
  type EnergyState,
  metersPage,
} from './pages';
import { viewA, VIEWS } from './views';

export interface EnergyHost {
  hass: Hass;
  text: Say;
  what: EnergyWhat;
  view: EnergyView;
  state: EnergyState;
  set: (patch: Partial<EnergyState>) => void;
  changed: () => void;
  /** The ring of view A, on its way to these flows. */
  arcsTo: (flows: Flows) => Arcs;
  siblings: (entityId: string) => Sibling[];
  toggle: (entityId: string) => void;
}

export interface Screen {
  pages: Array<{ title: string; subtitle: string; body: TemplateResult }>;
  /** The page that the tile asks for. */
  first: number;
  /** Where the back button leads; none on the first level, which closes. */
  back?: (() => void) | undefined;
  action?: TemplateResult | undefined;
}

const only = (title: string, subtitle: string, body: TemplateResult): Screen => ({
  pages: [{ title, subtitle, body }],
  first: 0,
});

export function energyScreen(host: EnergyHost): Screen {
  const { hass, text, what, state, set, changed } = host;
  const energy = energyOf(hass, changed);
  const title = text('wall_energy_title');
  if (!energy) {
    return only(
      title,
      '',
      html`<p class="nrg-empty">
        ${text(energy === undefined ? 'wall_loading' : 'wall_energy_none')}
      </p>`,
    );
  }
  const page = { hass, text, energy, state, set, changed };
  const flows = liveOf(hass, energy);

  const device = energy.devices.find((one) => one.stat === state.device);
  if (device) {
    const on = device.rate ? hass.states?.[device.rate] : undefined;
    return {
      ...only(
        deviceName(hass, device),
        on ? '' : text('wall_energy_today'),
        devicePage(page, device, host.siblings(device.rate ?? device.stat), host.toggle),
      ),
      back: () => set({ device: undefined, hour: undefined }),
    };
  }
  if (state.devices) {
    const pages: Screen['pages'] = [];
    const add = (mode: 'now' | 'today', subtitle: string) =>
      pages.push({
        title: text('energy_devices'),
        subtitle,
        body: devicesPage(page, mode, flows.home),
      });
    if (energy.devices.some((one) => one.rate)) add('now', text('energy_now'));
    add('today', text('wall_energy_today'));
    return { pages, first: 0, back: () => set({ devices: false }) };
  }

  if (what === 'battery') {
    return only(
      text('wall_energy_battery'),
      batterySubtitle(flows, text),
      batteryPage(page, flows),
    );
  }
  if (what === 'gas' || what === 'water') {
    const both = energy.gas.length > 0 && energy.water.length > 0;
    return only(
      text(both ? 'energy_gas_water' : what === 'gas' ? 'wall_energy_gas' : 'wall_energy_water'),
      text('wall_energy_today'),
      energy[what].length
        ? metersPage(page, what)
        : html`<p class="nrg-empty">${text('wall_energy_none')}</p>`,
    );
  }

  const pages: Screen['pages'] = [];
  const open = () => set({ devices: true });
  const users = energy.devices.length ? open : undefined;
  if (measured(energy)) {
    const view = VIEWS[host.view] ?? viewA;
    pages.push({
      title,
      subtitle: text('energy_now'),
      body: view({
        hass,
        text,
        flows,
        arcs: host.arcsTo(flows),
        devices: users,
      }),
    });
  }
  const day = dayData(page);
  if (day?.counted !== false && (energy.solar.length || energy.grid.length)) {
    pages.push({ title, subtitle: text('energy_day_hours'), body: dayPage(page) });
  }
  const costs = moneyOf(hass, energy, changed);
  if (costs) {
    pages.push({ title, subtitle: text('energy_day_cost'), body: costPage(page, costs) });
  }
  if (!pages.length) {
    return only(title, '', html`<p class="nrg-empty">${text('wall_energy_none')}</p>`);
  }
  const wanted = what === 'solar' || what === 'today' ? text('energy_day_hours') : '';
  return {
    pages,
    first: Math.max(
      0,
      pages.findIndex((one) => one.subtitle === wanted),
    ),
    action: users
      ? html`<span class="nrg-action"
          >${key({ label: text('energy_devices'), icon: 'plug', run: open })}</span
        >`
      : undefined,
  };
}
