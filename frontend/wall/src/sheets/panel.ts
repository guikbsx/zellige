// The full screens that have their own layout (specs/008, FR-010): players, cameras,
// robots, helpers, lists and the weather. Each says what stands under its name, in its header and in its body; the full
// screen keeps the close button, the switch, the pages and the levels.
import { html, nothing, type TemplateResult } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Hass, HassState } from '@zellige/shared/hass';
import { iconBody } from '@zellige/shared/icons';
import type { Say } from '@zellige/shared/strings';
import type { Player, Sibling } from '@zellige/shared/websocket/device-get';

import type { Command } from '../commands';
import { touch } from '../touch';

export interface PanelHost {
  hass: Hass;
  entityId: string;
  /** The state to show: the one asked for while a command waits. */
  state: HassState;
  /** The name of the device, as the header writes it. */
  name: string;
  /** What the screen asked Home Assistant for: a list, a forecast. */
  data: unknown;
  /** What is being chosen on the screen, before or without being sent. */
  draft: number | undefined;
  setDraft(value: number): void;
  /** Removes the ticked items of a to-do list, and asks for the list again. */
  clearDone(): void;
  text: Say;
  send(command: Command): void;
  /** The level asked for over the screen, and the way to it and back. */
  level: string | undefined;
  open(level: string | undefined): void;
  siblings: Sibling[];
  players: Player[];
  /** The rooms picked for the vacuum, in order. */
  picked: string[];
  pick(picked: string[]): void;
  rooms: ReadonlyArray<{ id: string; name: string }>;
  area: string | undefined;
  cleans: string[] | undefined;
  /** The gauge of the tile, narrow: nothing when the device has none. */
  gauge(): TemplateResult | typeof nothing;
  /** A choice drawn as a pill, as on the other full screens. */
  pill(choice: {
    label: string;
    selected: boolean;
    command: Command;
    icon?: string;
  }): TemplateResult;
}

export interface Level {
  title: string;
  body: TemplateResult;
}

export interface Panel {
  /** In the place of the name of the device. */
  title?: string;
  /** Under the name: the state, a single thing. */
  subtitle: string;
  /** In the header, before the switch. */
  actions?: TemplateResult | typeof nothing;
  /** The round switch of the header. */
  power: boolean;
  body: TemplateResult;
  level?: Level | undefined;
  /** A picture to ask again, in milliseconds. */
  refresh?: number;
  /** A time that goes by: drawn again every second. */
  ticking?: boolean;
}

export type PanelOf = (host: PanelHost) => Panel | undefined;

export const icon = (name: string) =>
  html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

/** A large button with a drawing alone: a step of a value or of a time. */
export const slab = (label: string, symbol: string, run: () => void) =>
  html`<button type="button" class="slab" aria-label=${label} ${touch(() => ({ tap: run }))}>
    ${icon(symbol)}
  </button>`;

interface Key {
  label: string;
  icon?: string;
  run: () => void;
  on?: boolean;
  /** `round` hides the label, `pill` writes it beside the drawing. */
  look?: 'round' | 'pill' | 'fat';
  pressed?: boolean;
}

/** A button of these screens: round with a drawing, or a pill with words. */
export function key({ label, icon: symbol, run, on, look = 'round', pressed }: Key) {
  return html`<button
    type="button"
    class=${`key ${look}${on ? ' on' : ''}`}
    aria-label=${look === 'round' ? label : nothing}
    aria-pressed=${pressed === undefined ? nothing : String(pressed)}
    ${touch(() => ({ tap: run }))}
  >
    ${symbol ? icon(symbol) : nothing}${look === 'round' ? nothing : html`<span>${label}</span>`}
  </button>`;
}

/** The charge of the battery of the device, as Home Assistant writes it. */
export function battery({ hass, siblings }: PanelHost): string | undefined {
  for (const { entity_id } of siblings) {
    const state = hass.states?.[entity_id];
    if (state?.attributes.device_class !== 'battery' || !entity_id.startsWith('sensor.')) continue;
    if (Number.isNaN(parseFloat(state.state))) continue;
    return hass.formatEntityState?.(state) ?? `${state.state} %`;
  }
  return undefined;
}
