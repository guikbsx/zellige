// The full screen of a light: whites, colours, effects and, for a group, its
// lamps, as the light declares them (specs/008, FR-014). Its gauge and its
// switch are those of its tile.
import type { HassState } from '@zellige/shared/hass';
import type { PlainKey } from '@zellige/shared/strings';

import type { Command } from '../commands';
import { brightnessOf } from '@zellige/shared/draw/templates/light';
import {
  type Context,
  type Lamp,
  type LampTab,
  number,
  type Sheet,
  stateWord,
} from '@zellige/shared/draw/templates/types';

const COLOUR_MODES = ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'];

// The dots of the mockups, and the white each one asks for.
const WHITES: Array<[PlainKey, number, string]> = [
  ['wall_cool', 6000, '#e4e9f2'],
  ['wall_neutral', 4000, '#ffe2b5'],
  ['wall_warm', 2700, '#ffaf5c'],
  ['wall_very_warm', 2200, '#ff9a36'],
];

// LightEntityFeature of Home Assistant.
const EFFECT = 4;

// Lamps shift colours to what they can draw: a hue this close is the one asked.
export const HUE_MARGIN = 40;

const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** The hue and saturation a lamp shows, or nothing when it shows a white. */
export function shownColour(state: HassState): [number, number] | undefined {
  const { color_mode: mode, hs_color: hs } = state.attributes;
  if (state.state !== 'on' || mode === 'color_temp' || mode === 'white' || !Array.isArray(hs)) {
    return undefined;
  }
  return [hs[0] as number, hs[1] as number];
}

export function turnOn(
  { entityId, state, level }: Pick<Context, 'entityId' | 'state' | 'level'>,
  data: Record<string, unknown>,
  attributes: Record<string, unknown>,
  reached: (state: HassState) => boolean,
): Command {
  // Turned on by a choice, a lamp comes back at its last intensity.
  const back = state.state !== 'on' && level ? brightnessOf(level) : {};
  return {
    entityId,
    domain: 'light',
    service: 'turn_on',
    data,
    expected: { state: 'on', attributes: { ...back, ...attributes } },
    done: (current) => current.state === 'on' && reached(current),
  };
}

export function colour(
  context: Pick<Context, 'entityId' | 'state' | 'level'>,
  hue: number,
  saturation: number,
): Command {
  const wanted: [number, number] = [hue, saturation];
  return turnOn(
    context,
    { hs_color: wanted },
    { color_mode: 'hs', hs_color: wanted, rgb_color: rgbOf(hue, saturation) },
    (lamp) => {
      const reached = shownColour(lamp);
      // Near white, the hue says nothing.
      return !!reached && (saturation < 10 || hueGap(reached[0], hue) <= HUE_MARGIN);
    },
  );
}

/** The colour as a lamp at full intensity shows it: what the tile takes while it waits. */
export function rgbOf(hue: number, saturation: number): [number, number, number] {
  const part = (n: number) => {
    const k = (n + hue / 60) % 6;
    return Math.round(255 * (1 - (saturation / 100) * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [part(5), part(3), part(1)];
}

export function white(
  context: Pick<Context, 'entityId' | 'state' | 'level'>,
  kelvin: number,
): Command {
  return turnOn(
    context,
    { color_temp_kelvin: kelvin },
    { color_mode: 'color_temp', color_temp_kelvin: kelvin },
    (lamp) => Math.abs(number(lamp.attributes.color_temp_kelvin, 0) - kelvin) <= 100,
  );
}

function whites(context: Context): Pick<Lamp, 'temperature' | 'whites'> {
  const { state, text } = context;
  const min = number(state.attributes.min_color_temp_kelvin, 2000);
  const max = number(state.attributes.max_color_temp_kelvin, 6500);
  const current = state.attributes.color_temp_kelvin;
  const value =
    state.state === 'on' &&
    state.attributes.color_mode === 'color_temp' &&
    typeof current === 'number'
      ? current
      : undefined;
  // Outside what the lamp reaches, two names would ask for the same white: one is kept.
  const asked: Array<[PlainKey, number, string]> = [];
  for (const [key, kelvin, swatch] of WHITES) {
    const within = Math.min(max, Math.max(min, kelvin));
    if (!asked.some(([, other]) => other === within)) asked.push([key, within, swatch]);
  }
  const gaps = asked.map(([, kelvin]) =>
    value === undefined ? Infinity : Math.abs(kelvin - value),
  );
  const nearest = value === undefined ? -1 : gaps.indexOf(Math.min(...gaps));
  return {
    temperature: { min, max, value, set: (kelvin) => white(context, kelvin) },
    whites: asked.map(([key, kelvin, swatch], index) => ({
      label: text(key),
      swatch,
      selected: index === nearest,
      command: white(context, kelvin),
    })),
  };
}

// The white of a strip that has no temperature, under the word Home Assistant asks for.
function pure(context: Context, modes: string[]): Lamp['pure'] {
  const [data, mode] = modes.includes('white')
    ? [{ white: true }, 'white']
    : modes.includes('rgbww')
      ? [{ rgbww_color: [0, 0, 0, 255, 255] }, 'rgbww']
      : modes.includes('rgbw')
        ? [{ rgbw_color: [0, 0, 0, 255] }, 'rgbw']
        : [undefined, ''];
  if (!data) return undefined;
  const lit = (lamp: HassState) => {
    if (lamp.attributes.color_mode !== mode) return false;
    if (mode === 'white') return true;
    const channels = (lamp.attributes[`${mode}_color`] ?? []) as number[];
    return channels.length > 3 && channels[0]! + channels[1]! + channels[2]! === 0;
  };
  return {
    label: context.text('wall_pure_white'),
    swatch: '#ffffff',
    selected: context.state.state === 'on' && lit(context.state),
    command: turnOn(context, data, { color_mode: mode }, lit),
  };
}

// The effects under the names the device gives them.
function effects(context: Context): Lamp['effects'] {
  const { hass, state } = context;
  const names = (state.attributes.effect_list ?? []) as string[];
  if (!(number(state.attributes.supported_features, 0) & EFFECT) || !names.length) {
    return undefined;
  }
  return names.map((effect) => ({
    label: hass.formatEntityAttributeValue?.(state, 'effect', effect) ?? effect,
    selected: state.state === 'on' && state.attributes.effect === effect,
    idle: /^(off|none)$/i.test(effect),
    command: turnOn(context, { effect }, { effect }, (lamp) => lamp.attributes.effect === effect),
  }));
}

export const lightSheet: Sheet = (context) => {
  const { hass, state, text } = context;
  const modes = (state.attributes.supported_color_modes ?? []) as string[];
  const members = state.attributes.entity_id;
  const lamp: Lamp = { tabs: [], first: undefined, subtitle: () => stateWord(hass, state) };
  const tab = (key: LampTab, title: PlainKey) => lamp.tabs.push({ key, title: text(title) });

  if (Array.isArray(members) && members.length) {
    lamp.members = (members as string[]).filter((id) => hass.states?.[id]);
    if (lamp.members.length) tab('lamps', 'wall_tab_lamps');
  }
  if (modes.some((mode) => COLOUR_MODES.includes(mode))) {
    const shown = shownColour(state);
    lamp.wheel = {
      hue: shown?.[0],
      saturation: shown?.[1] ?? 0,
      pick: (hue, saturation) => colour(context, hue, saturation),
    };
  }
  const temperature = modes.includes('color_temp');
  if (!temperature) {
    const only = pure(context, modes);
    if (only) lamp.pure = only;
  }
  if (lamp.wheel || lamp.pure) tab('colour', 'wall_color');
  if (temperature) {
    Object.assign(lamp, whites(context));
    tab('white', 'wall_white');
  }
  const named = effects(context);
  if (named) {
    lamp.effects = named;
    tab('effects', 'wall_effects');
  }
  // A lamp that only switches has nothing to show; one that dims has its gauge.
  const dims = modes.some((mode) => mode !== 'onoff' && mode !== 'unknown');
  if (!lamp.tabs.length) return dims ? { groups: [], lamp } : { groups: [] };

  const running = named?.find((choice) => choice.selected && !choice.idle);
  const offered = (key: LampTab) => lamp.tabs.some((one) => one.key === key);
  lamp.first = offered('lamps')
    ? 'lamps'
    : running
      ? 'effects'
      : state.attributes.color_mode === 'color_temp' && offered('white')
        ? 'white'
        : lamp.tabs[0]!.key;
  lamp.subtitle = (front) => {
    if (front === 'lamps') {
      const on = lamp.members!.filter((id) => hass.states?.[id]?.state === 'on').length;
      const values = { on, total: lamp.members!.length };
      return on === 1 ? text('wall_lamps_on_one', values) : text('wall_lamps_on_many', values);
    }
    if (state.state !== 'on') return stateWord(hass, state);
    if (front === 'white' && lamp.temperature?.value) return `${lamp.temperature.value} K`;
    if (front === 'colour') return text('wall_color');
    if (front === 'effects' && running) return running.label;
    return stateWord(hass, state);
  };
  return { groups: [], lamp };
};
