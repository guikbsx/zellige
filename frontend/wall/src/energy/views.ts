// The three views of the energy now: the house at the centre, the shares as blocks, or the
// sentence first. All read the same `Flows`, so none can say another figure (FR-025).
import { html, nothing, svg, type TemplateResult } from 'lit';

import type { Flows, Source } from '@zellige/shared/energy/flows';
import { BATTERY, GRID, SUN, inWatts, power, written } from '@zellige/shared/energy/words';
import type { Hass } from '@zellige/shared/hass';
import { iconBody } from '@zellige/shared/icons';
import type { Say } from '@zellige/shared/strings';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { touch } from '../touch';
import { type Arcs, pace, RADIUS, ringOf, SOURCES, type Wire } from './geometry';
import { phraseOf } from './phrase';

export interface View {
  hass: Hass;
  text: Say;
  flows: Flows;
  /** View A: the ring as it is on its way to these flows. */
  arcs: Arcs;
  /** A tap on the house: who uses it. */
  devices: (() => void) | undefined;
}

export const COLORS: Record<Source, string> = { sun: SUN, bat: BATTERY, grid: GRID };

const draw = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

/** A figure: the number, then its small unit. */
export const big = (value: string, unit: string, size: number) =>
  html`<span class="num" style="font-size:${size}px"
    >${value}${
      unit
        ? html`<small style="font-size:${Math.max(12, Math.round(size * 0.45))}px"> ${unit}</small>`
        : ''
    }</span
  >`;

const watt = (view: View, value: number | null | undefined, size: number) => {
  if (value === null || value === undefined) {
    return big(view.text('wall_unavailable'), '', Math.round(size * 0.75));
  }
  const figure = power(view.hass, Math.abs(value));
  return big(figure.value, figure.unit, size);
};

const gridName = ({ flows: { grid }, text }: View) =>
  text(
    typeof grid === 'number' && grid < 0
      ? 'energy_sold'
      : typeof grid === 'number' && grid > 0
        ? 'energy_bought'
        : 'wall_energy_grid',
  );

export function batteryName({ flows: { bat, soc }, text }: View) {
  if ((bat ?? 0) < 0) return text('energy_to_battery');
  if ((bat ?? 0) > 0) return text('energy_from_battery');
  return text(
    soc === 100
      ? 'energy_battery_full'
      : soc === 0
        ? 'energy_battery_empty'
        : 'energy_battery_rest',
  );
}

const house = (view: View, tap: View['devices']) =>
  tap
    ? html`<button
        type="button"
        class="nrg-house"
        aria-label=${view.text('energy_devices')}
        ${touch(() => ({ tap }))}
      ></button>`
    : nothing;

/** The house total as every view writes it. */
const homeFigure = (view: View, size: number) =>
  view.flows.home === null
    ? big(view.text('wall_energy_unknown'), '', Math.round(size * 0.85))
    : big(written(view.hass, view.flows.home), 'W', size);

export function viewA(view: View): TemplateResult {
  const { flows, text } = view;
  const { sun, bat, grid, soc, home, share } = flows;
  const ring = ringOf(view.arcs);
  const main = (Object.keys(share) as Source[]).reduce(
    (a, b) => (share[b] > share[a] ? b : a),
    'sun',
  );
  const wire = (path: Wire, color: string, watts: number) =>
    watts > 0
      ? svg`<g><path d=${path.d} fill="none" stroke=${color} stroke-opacity=".28" stroke-width="4" />
          <path class="nrg-dots" d=${path.d} fill="none" stroke=${color} stroke-width="9" style="animation-duration:${pace(watts)}s" />
          <path d=${path.head} fill=${color} stroke=${color} stroke-width="3" /></g>`
      : nothing;
  const idle = (key: Source, on: boolean) =>
    on
      ? svg`<path d=${ring.idle[key]} fill="none" stroke="var(--line)" stroke-width="3" stroke-dasharray="4 8" />`
      : nothing;
  const battery = bat !== undefined;
  const fill = Math.max(12, Math.round((64 * (soc ?? 0)) / 100));
  const inside = fill >= 30;
  return html`<div class="nrg-stage" style=${battery ? nothing : 'transform:translateY(56px)'}>
    <svg class="nrg-ring" viewBox="0 0 480 480">
      <circle
        cx="240"
        cy="260"
        r="85"
        fill="none"
        stroke=${home === null ? 'var(--line)' : COLORS[main]}
        stroke-width="12"
        class="nrg-halo"
      />
      <circle cx="240" cy="260" r="78" fill="var(--tile)" />
      ${
        home === null
          ? svg`<circle cx="240" cy="260" r=${RADIUS} fill="none" stroke="var(--line)" stroke-width="10" stroke-dasharray="4 8" />`
          : SOURCES.map(
              (key) =>
                svg`<circle cx="240" cy="260" r=${RADIUS} fill="none" stroke=${COLORS[key]} stroke-width="10" stroke-dasharray=${ring.arcs[key].dash} stroke-dashoffset=${ring.arcs[key].offset} />`,
            )
      }
      ${idle('sun', sun === 0)}${idle('grid', grid === 0)}${idle('bat', bat === 0)}
      ${wire(ring.into.sun, SUN, sun ?? 0)}${wire(ring.out.grid, GRID, -(grid ?? 0))}
      ${wire(ring.into.grid, GRID, grid ?? 0)}${wire(ring.out.bat, BATTERY, -(bat ?? 0))}
      ${wire(ring.into.bat, BATTERY, bat ?? 0)}
    </svg>
    <span class="nrg-center"
      >${draw('home')}${homeFigure(view, home === null ? 28 : 32)}<span class="nrg-sub"
        >${text('energy_house')}</span
      ></span
    >
    ${
      sun === undefined
        ? nothing
        : html`<div class=${sun ? 'nrg-card nrg-src sun lit' : 'nrg-card nrg-src sun'}>
            <span class="nrg-disc">${draw('solar-panel')}</span>
            <span class="nrg-label">${text('wall_energy_sun')}</span>
            ${watt(view, sun, 28)}
          </div>`
    }
    ${
      grid === undefined
        ? nothing
        : html`<div class="nrg-card nrg-src grid">
            <span class="nrg-disc">${draw('power-grid')}</span>
            <span class="nrg-label">${gridName(view)}</span>
            ${watt(view, grid, 28)}
          </div>`
    }
    ${
      battery
        ? html`<div class="nrg-card nrg-bat">
            <span class="nrg-gauge">
              <span class=${soc ? 'nrg-level' : 'nrg-level empty'} style="height:${fill}px"
                ><i></i
              ></span>
              <b class=${inside ? 'on-level' : ''} style="top:${inside ? 45 : 64 - fill - 19}px"
                >${soc ?? '?'} %</b
              >
            </span>
            <span class="nrg-label">${batteryName(view)}</span>
            ${watt(view, bat, 30)}
          </div>`
        : nothing
    }
    ${house(view, view.devices)}
  </div>`;
}

const TOP = 106;
const GAP = 6;
const LEAST = 62;

/** Heights follow the watts, but no live block gets smaller than `LEAST`. */
export function split(parts: Array<[string, number]>, full: number) {
  const live = parts.filter(([, watts]) => watts > 0);
  const room = full - GAP * (live.length - 1);
  const small = new Set<string>();
  let total = 0;
  for (;;) {
    const left = room - LEAST * small.size;
    total = live.reduce((all, [key, watts]) => (small.has(key) ? all : all + watts), 0);
    const more = live.filter(([key, watts]) => !small.has(key) && (left * watts) / total < LEAST);
    if (!more.length) break;
    more.forEach(([key]) => small.add(key));
  }
  const out: Record<string, { y: number; height: number }> = {};
  let y = TOP;
  let used = 0;
  live.forEach(([key, watts], i) => {
    const height =
      i === live.length - 1
        ? room - used
        : small.has(key)
          ? LEAST
          : Math.round(((room - LEAST * small.size) * watts) / total);
    used += height;
    out[key] = { y, height };
    y += height + GAP;
  });
  return out;
}

function footer({ flows: { soc, bat }, text }: View) {
  if (soc === 0) return text('energy_battery_empty');
  if (soc === 100) return text('energy_foot_full');
  const level = { level: soc ?? '?' };
  if ((bat ?? 0) < 0) return text('energy_foot_charging', level);
  return text((bat ?? 0) > 0 ? 'energy_foot_giving' : 'energy_foot_rest', level);
}

export function viewB(view: View): TemplateResult {
  const { flows, text, hass } = view;
  const { sun, bat, grid, home } = flows;
  const battery = bat !== undefined;
  const full = battery ? 330 : 358;
  const left: Array<[string, number]> = [
    ['sun', sun ?? 0],
    ['from', Math.max(bat ?? 0, 0)],
    ['bought', Math.max(grid ?? 0, 0)],
  ];
  const right: Array<[string, number]> = [
    ['home', home ?? 0],
    ['to', Math.max(-(bat ?? 0), 0)],
    ['sold', Math.max(-(grid ?? 0), 0)],
  ];
  const lost = home === null;
  const places = lost ? {} : { ...split(left, full), ...split(right, full) };
  const total = left.reduce((all, [, watts]) => all + watts, 0);
  const block = (
    key: string,
    name: string,
    icon: string,
    watts: number,
    color: string,
    x: number,
  ) => {
    const place = places[key];
    if (!place) return nothing;
    return html`<div
      class=${color === 'var(--ink)' ? 'nrg-block ink' : 'nrg-block'}
      style="left:${x}px;top:${place.y}px;height:${place.height}px;background:${color}"
    >
      <span class="nrg-name">${name}</span>${watt(view, watts, 30)}
      <span class="nrg-mini">${draw(icon)}</span>
      ${place.height > 150 ? html`<span class="nrg-large-icon">${draw(icon)}</span>` : nothing}
    </div>`;
  };
  return html`<div class="nrg-stage">
    <span class="nrg-col" style="left:17px"
      ><b>${text('energy_from')}</b>${lost ? '' : html`<i>${inWatts(hass, total)}</i>`}</span
    >
    <span class="nrg-col" style="left:267px"
      ><b>${text('energy_to')}</b>${lost ? '' : html`<i>${inWatts(hass, total)}</i>`}</span
    >
    ${block('sun', text('wall_energy_sun'), 'solar-panel', left[0]![1], SUN, 17)}
    ${block('from', text('energy_from_battery'), 'home-battery', left[1]![1], BATTERY, 17)}
    ${block('bought', text('energy_bought'), 'power-grid', left[2]![1], GRID, 17)}
    ${block('home', text('wall_energy_house'), 'home', right[0]![1], 'var(--ink)', 267)}
    ${block('to', text('energy_to_battery'), 'home-battery', right[1]![1], BATTERY, 267)}
    ${block('sold', text('energy_sold'), 'power-grid', right[2]![1], GRID, 267)}
    ${lost ? lostBlocks(view, full) : nothing}
    <span class="nrg-chevrons" style="top:${TOP + full / 2 - 14}px"
      >${draw('ui-chevron')}${draw('ui-chevron')}</span
    >
    ${battery ? html`<span class="nrg-foot">${footer(view)}</span>` : nothing}
    ${house(view, view.devices)}
  </div>`;
}

// The silent sensor keeps its place, hollow; what answers is still shown.
function lostBlocks(view: View, full: number) {
  const { flows, text } = view;
  const known: Array<[string, string, number | null | undefined, string]> = [
    ['sun', text('wall_energy_sun'), flows.sun, SUN],
    ['bat', batteryName(view), flows.bat, BATTERY],
    ['grid', gridName(view), flows.grid, GRID],
  ];
  const shown = known.filter(([, , watts]) => watts !== undefined);
  const height = (full - GAP * (shown.length - 1)) / shown.length;
  return html`${shown.map(
      ([, name, watts, color], i) =>
        html`<div
          class=${watts === null ? 'nrg-block hollow' : 'nrg-block'}
          style="left:17px;top:${TOP + i * (height + GAP)}px;height:${height}px;background:${watts === null ? 'transparent' : color}"
        >
          <span class="nrg-name">${name}</span>${watt(view, watts, 24)}
        </div>`,
    )}
    <div
      class="nrg-block ink"
      style="left:267px;top:${TOP}px;height:${full}px;background:var(--ink)"
    >
      <span class="nrg-name">${text('wall_energy_house')}</span>${homeFigure(view, 30)}
    </div>`;
}

/** The words between `*` take the colour of their source. */
export function coloured(sentence: string, colors: Source[]) {
  return sentence
    .split('*')
    .map((part, i) =>
      i % 2 ? html`<span style="color:${COLORS[colors[(i - 1) / 2]!]}">${part}</span>` : part,
    );
}

export function viewC(view: View): TemplateResult {
  const { flows, text } = view;
  const { sun, bat, grid, soc, home } = flows;
  const { key, colors, note } = phraseOf(flows);
  const tiles: TemplateResult[] = [];
  const arrow = (gives: number | null | undefined) =>
    gives
      ? html`<span
          class=${gives > 0 ? 'nrg-arrow up' : 'nrg-arrow down'}
          style="animation-duration:${Math.max(0.6, pace(gives) * 1.3)}s"
          >${draw(gives > 0 ? 'ui-up' : 'ui-down')}</span
        >`
      : nothing;
  if (sun !== undefined) {
    tiles.push(
      html`<div class=${sun ? 'nrg-card nrg-tile sun lit' : 'nrg-card nrg-tile sun'}>
        <span class="nrg-disc">${draw('solar-panel')}</span>
        <span class="nrg-label">${text('wall_energy_sun')}</span>${watt(view, sun, 30)}${arrow(sun)}
      </div>`,
    );
  }
  if (bat !== undefined) {
    const fill = Math.max(12, Math.round((72 * (soc ?? 0)) / 100));
    const inside = fill >= 36;
    tiles.push(
      html`<div class="nrg-card nrg-tile bat">
        <span class=${soc ? 'nrg-level' : 'nrg-level empty'} style="height:${fill}px"><i></i></span>
        <span class="nrg-label">${batteryName(view)}</span>${watt(view, bat, 30)}
        <b class=${inside ? 'on-level' : ''} style="top:${inside ? 122 : 150 - fill - 24}px"
          >${soc ?? '?'} %</b
        >
        ${arrow(bat)}
      </div>`,
    );
  }
  if (grid !== undefined) {
    tiles.push(
      html`<div class="nrg-card nrg-tile grid">
        <span class="nrg-disc">${draw('power-grid')}</span>
        <span class="nrg-label">${gridName(view)}</span>${watt(view, grid, 30)}${arrow(grid)}
      </div>`,
    );
  }
  return html`<div class="nrg-stage">
    <p class="nrg-says">${coloured(text(key), colors)}</p>
    <span class="nrg-total">${homeFigure(view, home === null ? 72 : 88)}</span>
    <span class="nrg-used">${text('energy_used')}</span>
    <span class="nrg-note">${note ? text(note) : ''}</span>
    <div class="nrg-tiles">${tiles}</div>
    ${house(view, view.devices)}
  </div>`;
}

export const VIEWS = { a: viewA, b: viewB, c: viewC };
