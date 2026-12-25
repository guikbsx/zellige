// The pages beside the full screen of an entity: the settings and the measures
// of its device (specs/008, FR-016). Only what the server names, and only the
// kinds there is a way to write here.
import { html, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { needsPush, run } from '@zellige/shared/draw/templates/action';
import { choose } from '@zellige/shared/draw/templates/selector';
import { flip } from '@zellige/shared/draw/templates/switch';
import { number, stateWord } from '@zellige/shared/draw/templates/types';
import { figureOf, setValue } from '@zellige/shared/draw/templates/value';
import { STATUS_TEXT } from '@zellige/shared/draw/shown';
import { domainOf } from '@zellige/shared/domains';
import type { Hass, HassState } from '@zellige/shared/hass';
import { iconBody } from '@zellige/shared/icons';
import type { Say } from '@zellige/shared/strings';
import type { Sibling } from '@zellige/shared/websocket/device-get';

import type { Command, Commands } from '../commands';
import { touch } from '../touch';

type Kind = 'stepper' | 'select' | 'toggle' | 'action' | 'measure';

const SETTINGS: Record<string, Kind> = {
  button: 'action',
  input_boolean: 'toggle',
  input_button: 'action',
  input_number: 'stepper',
  input_select: 'select',
  light: 'toggle',
  number: 'stepper',
  select: 'select',
  switch: 'toggle',
};

export interface Entry {
  id: string;
  name: string;
  kind: Kind;
  state: HassState;
}

export interface Page {
  key: 'settings' | 'info';
  entries: Entry[];
}

/** The pages there is something for: the settings, then the measures. */
export function devicePages(hass: Hass, siblings: Sibling[]): Page[] {
  const settings: Entry[] = [];
  const info: Entry[] = [];
  for (const { entity_id: id, name, group } of siblings) {
    const state = hass.states?.[id];
    if (!state) continue;
    const kind = group === 'info' ? 'measure' : SETTINGS[domainOf(id)];
    // A restart or an install is never one tap away (FR-011).
    // Segments and sockets have their own place on the full screen.
    if (!kind || group === 'segment' || group === 'socket') continue;
    if (kind === 'action' && needsPush(state)) continue;
    (group === 'info' ? info : settings).push({ id, name, kind, state });
  }
  const pages: Page[] = [
    { key: 'settings', entries: settings },
    { key: 'info', entries: info },
  ];
  return pages.filter((page) => page.entries.length);
}

export interface Host {
  hass: Hass;
  commands: Commands;
  text: Say;
  send(command: Command): void;
  /** Open the choices of a setting over its page. */
  pick(entityId: string): void;
}

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

/**
 * What was asked, shown while the answer is on its way; the word says so only
 * when the device did not take it.
 */
function seen({ hass, commands, text }: Host, entry: Entry) {
  const view = commands.view(entry.id, entry.state);
  const state = view.state!;
  const gone = state.state === 'unavailable';
  const trouble = view.status && view.status !== 'sending' ? view.status : undefined;
  const word = trouble
    ? text(STATUS_TEXT[trouble])
    : gone
      ? text('wall_unavailable')
      : stateWord(hass, state);
  return { state, gone, word, trouble };
}

function stepper(host: Host, entry: Entry) {
  const { state, gone, word, trouble } = seen(host, entry);
  const current = parseFloat(state.state);
  const min = number(state.attributes.min, 0);
  const max = number(state.attributes.max, 100);
  const step = number(state.attributes.step, 1);
  const digits = (String(step).split('.')[1] ?? '').length;
  const shown = trouble || Number.isNaN(current) ? undefined : figureOf(host.hass, state, current);
  const move = (way: number) => {
    // Read again at the tap: a second press goes on from what the first asked.
    const from = parseFloat(seen(host, entry).state.state);
    const next = Number(Math.min(max, Math.max(min, from + way * step)).toFixed(digits));
    if (!Number.isNaN(next) && next !== from) host.send(setValue(entry.id, next, step));
  };
  const button = (way: number, symbol: string, label: string) =>
    html`<button
      type="button"
      class="notch"
      aria-label=${`${entry.name}: ${label}`}
      .disabled=${gone || Number.isNaN(current) || (way < 0 ? current <= min : current >= max)}
      ${touch(() => ({ tap: () => move(way) }))}
    >
      ${icon(symbol)}
    </button>`;
  return html`<div class="setting" role="group" aria-label=${entry.name}>
    <span class="label">${entry.name}</span>
    ${button(-1, 'ui-minus', host.text('wall_lower'))}
    <span class="value"
      >${shown ? html`${shown.value}${shown.unit ? html`<small> ${shown.unit}</small>` : nothing}` : word}</span
    >
    ${button(1, 'ui-plus', host.text('wall_raise'))}
  </div>`;
}

function select(host: Host, entry: Entry) {
  const { gone, word } = seen(host, entry);
  return html`<button
    type="button"
    class="setting"
    .disabled=${gone}
    ${touch(() => ({ tap: () => host.pick(entry.id) }))}
  >
    <span class="label">${entry.name}</span><span class="now">${word}</span>${icon('ui-chevron')}
  </button>`;
}

function half(host: Host, entry: Entry) {
  const { state, gone, word, trouble } = seen(host, entry);
  const toggle = entry.kind === 'toggle';
  const on = toggle && state.state === 'on';
  const press = () => {
    const now = seen(host, entry).state;
    host.send(
      toggle ? flip(entry.id, domainOf(entry.id), now.state !== 'on') : run(entry.id, entry.state),
    );
  };
  return html`<button
    type="button"
    class=${on ? 'half on' : 'half'}
    aria-pressed=${toggle ? String(on) : nothing}
    .disabled=${gone}
    ${touch(() => ({ tap: press }))}
  >
    <span class="label">${entry.name}</span>${
      toggle || trouble || gone ? html`<span class="now">${word}</span>` : nothing
    }
  </button>`;
}

export function settingsPage(host: Host, { entries }: Page) {
  const rows = entries.filter((entry) => entry.kind === 'stepper' || entry.kind === 'select');
  const halves = entries.filter((entry) => entry.kind === 'toggle' || entry.kind === 'action');
  return html`<div class="scroll">
    ${rows.map((entry) => (entry.kind === 'stepper' ? stepper(host, entry) : select(host, entry)))}
    ${halves.length ? html`<div class="halves">${halves.map((entry) => half(host, entry))}</div>` : nothing}
  </div>`;
}

/** The value as Home Assistant writes it, its unit apart to be written small. */
export function measured(hass: Hass, state: HassState, text: Say) {
  if (state.state === 'unavailable') return { value: text('wall_unavailable'), unit: '' };
  const installed = state.attributes.installed_version;
  if (domainOf(state.entity_id) === 'update' && typeof installed === 'string') {
    return { value: installed, unit: '' };
  }
  const written = stateWord(hass, state);
  const unit = state.attributes.unit_of_measurement;
  if (typeof unit === 'string' && unit && written.endsWith(unit)) {
    return { value: written.slice(0, -unit.length).trim(), unit };
  }
  return { value: written, unit: '' };
}

export function infoPage({ hass, text }: Host, { entries }: Page) {
  return html`<div class="scroll">
    <div class="measures">
      ${entries.map((entry) => {
        const { value, unit } = measured(hass, entry.state, text);
        const size = value.length > 10 ? 'longest' : value.length > 5 ? 'long' : '';
        return html`<div class="measure" role="group" aria-label=${entry.name}>
          <span class="label">${entry.name}</span>
          <span class=${`value ${size}`}
            >${value}${unit ? html`<small> ${unit}</small>` : nothing}</span
          >
        </div>`;
      })}
    </div>
  </div>`;
}

/** The options of a setting, over its page. */
export function choicesPage(host: Host, entry: Entry) {
  const { state, gone } = seen(host, entry);
  const options = (state.attributes.options ?? []) as string[];
  return html`<div class="list choices" data-list=${entry.id}>
    ${options.map((option) => {
      const on = state.state === option;
      return html`<button
        type="button"
        class=${on ? 'pill on' : 'pill'}
        aria-pressed=${String(on)}
        .disabled=${gone}
        ${touch(() => ({ tap: () => host.send(choose(entry.id, option)) }))}
      >
        ${host.hass.formatEntityState?.(state, option) ?? option}
      </button>`;
    })}
  </div>`;
}
