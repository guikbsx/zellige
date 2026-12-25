// What the full screen of a light draws beside its gauge (specs/008, FR-014):
// its colours, whites and effects, the lamps of a group, the segments of a strip.
import { html, nothing, type TemplateResult } from 'lit';

import { nameOnPage } from '@zellige/shared/draw/shown';
import { intensity, percent, power, tintOf } from '@zellige/shared/draw/templates/light';
import type { Choice, Lamp, LampTab } from '@zellige/shared/draw/templates/types';
import { stateWord } from '@zellige/shared/draw/templates/types';
import { tinted } from '@zellige/shared/draw/tile';
import type { HassState } from '@zellige/shared/hass';
import type { PlainKey } from '@zellige/shared/strings';

import { touch } from '../touch';
import './colour';
import { colour, shownColour, turnOn } from './light';
import type { Host } from './pages';

/** A column that a finger is on: whose it is, and where it stands, from 0 to 1. */
export interface Held {
  id: string;
  value: number;
}

export interface LampHost extends Host {
  held: Held | undefined;
  hold(held: Held | undefined): void;
  /** The name of the room of the page, which the lamps need not repeat. */
  room: string | undefined;
}

// Up to this many, the lamps of a group stand side by side; beyond, one a line.
const COLUMNS = 4;

const STEP = 10;

const SWATCHES: Array<[PlainKey, number, number]> = [
  ['wall_color_red', 0, 75],
  ['wall_color_orange', 30, 85],
  ['wall_color_yellow', 50, 80],
  ['wall_color_green', 120, 60],
  ['wall_color_cyan', 180, 60],
  ['wall_color_blue', 220, 65],
  ['wall_color_purple', 275, 55],
  ['wall_color_pink', 335, 55],
];

const within = (value: number) => Math.min(1, Math.max(0, value));

/** A lamp as it is, or as it was just asked to be. */
function seen({ hass, commands, text, room }: LampHost, id: string) {
  const real = hass.states![id]!;
  const state = commands.view(id, real).state!;
  const gone = state.state === 'unavailable';
  const on = state.state === 'on';
  const level = percent(state);
  const tint = tintOf(state);
  return {
    state,
    gone,
    on,
    level,
    tint,
    name: nameOnPage(hass, state, room),
    word: gone ? text('wall_unavailable') : level ? `${level} %` : stateWord(hass, state),
  };
}

const dimmable = (state: HassState) =>
  ((state.attributes.supported_color_modes ?? []) as string[]).some(
    (mode) => mode !== 'onoff' && mode !== 'unknown',
  );

/** The narrow gauge of one lamp: dragged, it follows the finger and asks when let go. */
function column(host: LampHost, id: string, label: string) {
  const { state, gone, on, level, tint } = seen(host, id);
  const rest = on ? (level ?? 100) / 100 : 0;
  const value = host.held?.id === id ? host.held.value : rest;
  const lit = value > 0 && !gone;
  return html`<div class="bar" style=${tint ? tinted(tint) : nothing}>
    <span
      class=${lit ? 'fill lit' : 'fill'}
      style=${`height:calc((100% - 40px) * ${value} + 40px)`}
    >
      <span class="handle"></span>
    </span>
    ${
      !gone && dimmable(state)
        ? html`<div
            class="slide"
            role="slider"
            tabindex="0"
            aria-label=${label}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow=${Math.round(rest * 100)}
            @keydown=${(event: KeyboardEvent) => {
              const way = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
              if (!way) return;
              event.preventDefault();
              host.send(intensity(id, Math.round(within(rest + (way * STEP) / 100) * 100)));
            }}
            ${touch(() => ({
              drag: {
                move: (by: number) => host.hold({ id, value: within(rest + by) }),
                end: (by: number) => {
                  const to = within(rest + by);
                  if (to !== rest) host.send(intensity(id, Math.round(to * 100)));
                  host.hold(undefined);
                },
                cancel: () => host.hold(undefined),
              },
            }))}
          ></div>`
        : nothing
    }
  </div>`;
}

function dot(host: LampHost, id: string, name: string) {
  const { gone, on, tint } = seen(host, id);
  return html`<button
    type="button"
    class=${on ? 'lamp-dot on' : 'lamp-dot'}
    style=${tint ? tinted(tint) : nothing}
    aria-label=${`${name}: ${host.text(on ? 'wall_turn_off' : 'wall_turn_on')}`}
    aria-pressed=${String(on)}
    .disabled=${gone}
    ${touch(() => ({ tap: () => host.send(power(id, !on, seen(host, id).level)) }))}
  >
    <span></span>
  </button>`;
}

/** The lamps of a group, and the two buttons that turn them all off or on. */
function members(host: LampHost, group: string, ids: string[]) {
  const all = (on: boolean) => () => host.send(power(group, on));
  const step = (id: string, way: number, name: string, label: PlainKey) =>
    html`<button
      type="button"
      class="notch"
      aria-label=${`${name}: ${host.text(label)}`}
      ${touch(() => ({
        tap: () => {
          // Read again at the tap: a second press goes on from what the first asked.
          const now = seen(host, id).level ?? 100;
          host.send(intensity(id, Math.min(100, Math.max(0, now + way * STEP))));
        },
      }))}
    >
      ${way > 0 ? '+' : '−'}
    </button>`;
  return html`<div class="members">
    ${
      ids.length > COLUMNS
        ? html`<div class="scroll">
            ${ids.map((id) => {
              const { state, on, name, word } = seen(host, id);
              return html`<div class="lamp-row" role="group" aria-label=${name}>
                ${dot(host, id, name)}
                <span class="lamp-name"
                  ><span class="label">${name}</span><span class="now">${word}</span></span
                >
                ${
                  on && dimmable(state)
                    ? html`${step(id, -1, name, 'wall_lower')}${step(id, 1, name, 'wall_raise')}`
                    : nothing
                }
              </div>`;
            })}
          </div>`
        : html`<div class="columns">
            ${ids.map((id) => {
              const { name, word } = seen(host, id);
              return html`<div class="lamp-column" role="group" aria-label=${name}>
                ${column(host, id, name)}
                <span class="over-bar"
                  >${dot(host, id, name)}<span class="label">${name}</span
                  ><span class="now">${word}</span></span
                >
              </div>`;
            })}
          </div>`
    }
    <div class="feet">
      <button type="button" class="pill" ${touch(() => ({ tap: all(false) }))}>
        ${host.text('wall_lights_off')}
      </button>
      <button type="button" class="pill" ${touch(() => ({ tap: all(true) }))}>
        ${host.text('wall_all_on')}
      </button>
    </div>
  </div>`;
}

function pill(host: Host, choice: Choice, look = 'pill', swatch = false) {
  return html`<button
    type="button"
    class=${choice.selected ? `${look} on` : look}
    aria-pressed=${String(choice.selected)}
    ${touch(() => ({ tap: () => host.send(choice.command) }))}
  >
    ${swatch ? html`<span class="swatch" style=${`background:${choice.swatch}`}></span>` : nothing}<span
      >${choice.label}</span
    >
  </button>`;
}

/** The part of the panel that goes with the tab in front. */
function front(host: LampHost, lamp: Lamp, tab: LampTab | undefined, entityId: string) {
  if (tab === 'colour') {
    const { wheel, pure } = lamp;
    return html`<div class="colours">
      ${
        wheel
          ? html`<zellige-wheel
              label=${host.text('wall_colour_wheel')}
              .hue=${wheel.hue}
              .saturation=${wheel.saturation}
              @zellige-colour=${(event: CustomEvent<{ hue: number; saturation: number }>) =>
                host.send(wheel.pick(event.detail.hue, event.detail.saturation))}
            ></zellige-wheel>`
          : nothing
      }
      ${pure ? pill(host, pure, 'pill pure', true) : nothing}
    </div>`;
  }
  if (tab === 'white') {
    const { temperature, whites } = lamp;
    return html`<div class="whites">
      <zellige-kelvin
        label=${host.text('wall_white_temperature')}
        .min=${temperature!.min}
        .max=${temperature!.max}
        .value=${temperature!.value}
        @zellige-kelvin=${(event: CustomEvent<{ kelvin: number }>) =>
          host.send(temperature!.set(event.detail.kelvin))}
      ></zellige-kelvin>
      <div class="named">${whites!.map((choice) => pill(host, choice, 'pill white', true))}</div>
    </div>`;
  }
  if (tab === 'effects') {
    return html`<div class="list choices" data-list=${`effects ${entityId}`}>
      ${lamp.effects!.map((choice) => pill(host, choice))}
    </div>`;
  }
  return nothing;
}

/** The panel of a lamp: what is in front, and the bar of tabs when there are several. */
export function lampPanel(
  host: LampHost,
  lamp: Lamp,
  tab: LampTab | undefined,
  entityId: string,
  turn: (tab: LampTab) => void,
): TemplateResult {
  return html`<div class="lamp-side">
    ${tab === 'lamps' ? members(host, entityId, lamp.members!) : front(host, lamp, tab, entityId)}
    ${
      lamp.tabs.length > 1
        ? html`<div class="tabs">
            ${lamp.tabs.map(
              ({ key, title }) =>
                html`<button
                  type="button"
                  class=${key === tab ? 'on' : ''}
                  aria-pressed=${String(key === tab)}
                  ${touch(() => ({ tap: () => turn(key) }))}
                >
                  ${title}
                </button>`,
            )}
          </div>`
        : nothing
    }
  </div>`;
}

/** The colour and intensity of one segment, given to the others. */
function alike(host: LampHost, from: string, ids: string[]) {
  const source = seen(host, from).state;
  const { brightness, color_mode: mode, color_temp_kelvin: kelvin } = source.attributes;
  const hs = shownColour(source);
  for (const id of ids) {
    if (id === from || seen(host, id).gone) continue;
    if (source.state !== 'on') {
      host.send(power(id, false));
      continue;
    }
    const shine =
      mode === 'color_temp' && typeof kelvin === 'number'
        ? { color_mode: 'color_temp', color_temp_kelvin: kelvin }
        : hs
          ? { color_mode: 'hs', hs_color: hs, rgb_color: source.attributes.rgb_color }
          : {};
    const data: Record<string, unknown> =
      'color_temp_kelvin' in shine
        ? { color_temp_kelvin: kelvin }
        : 'hs_color' in shine
          ? { hs_color: hs }
          : {};
    if (typeof brightness === 'number') data.brightness = brightness;
    host.send(
      turnOn(
        { entityId: id, state: seen(host, id).state, level: undefined },
        data,
        typeof brightness === 'number' ? { ...shine, brightness } : shine,
        (lamp) =>
          typeof brightness !== 'number' ||
          Math.abs(((lamp.attributes.brightness as number) ?? -10) - brightness) <= 5,
      ),
    );
  }
}

/** The segments of a strip: one in front, with its own intensity and colour. */
export function segmentsPage(
  host: LampHost,
  ids: string[],
  selected: number,
  choose: (index: number) => void,
) {
  const id = ids[selected]!;
  const front = seen(host, id);
  const modes = (front.state.attributes.supported_color_modes ?? []) as string[];
  const coloured = modes.some((mode) => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(mode));
  const shown = shownColour(front.state);
  const pick = (hue: number, saturation: number) =>
    host.send(
      colour(
        { entityId: id, state: seen(host, id).state, level: seen(host, id).level },
        hue,
        saturation,
      ),
    );
  return html`<div class="segments">
    <div class="chips">
      ${ids.map((other, index) => {
        const { on, tint, word, name } = seen(host, other);
        return html`<button
          type="button"
          class=${`chip${on ? ' on' : ''}${index === selected ? ' chosen' : ''}`}
          style=${tint ? tinted(tint) : nothing}
          aria-label=${`${name}: ${word}`}
          aria-pressed=${String(index === selected)}
          ${touch(() => ({ tap: () => choose(index) }))}
        >
          <b>${index + 1}</b><span>${word}</span>
        </button>`;
      })}
    </div>
    <div class="segment">
      <div class="segment-gauge">
        ${column(host, id, front.name)}<span class="now">${front.word}</span>
      </div>
      <div class="segment-rest">
        ${
          coloured
            ? html`<div class="palette">
                <zellige-wheel
                  label=${host.text('wall_colour_wheel')}
                  .hue=${shown?.[0]}
                  .saturation=${shown?.[1] ?? 0}
                  @zellige-colour=${(event: CustomEvent<{ hue: number; saturation: number }>) =>
                    pick(event.detail.hue, event.detail.saturation)}
                ></zellige-wheel>
                <div class="swatches">
                  ${SWATCHES.map(
                    ([key, hue, saturation]) =>
                      html`<button
                        type="button"
                        aria-label=${host.text(key)}
                        style=${`background:hsl(${hue}, 80%, ${100 - saturation / 2}%)`}
                        ${touch(() => ({ tap: () => pick(hue, saturation) }))}
                      ></button>`,
                  )}
                </div>
              </div>`
            : html`<div class="palette">
                <button
                  type="button"
                  class=${front.on ? 'pill on' : 'pill'}
                  aria-pressed=${String(front.on)}
                  ${touch(() => ({ tap: () => host.send(power(id, !seen(host, id).on)) }))}
                >
                  ${stateWord(host.hass, front.state)}
                </button>
              </div>`
        }
        <button
          type="button"
          class="pill same"
          ${touch(() => ({ tap: () => alike(host, id, ids) }))}
        >
          ${host.text('wall_same')}
        </button>
      </div>
    </div>
  </div>`;
}
