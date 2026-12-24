// The full screen of a light: white, colour and levels, as the light declares
// them (FR-013). Its gauge and its switch are those of its tile.
import type { HassState } from '@zellige/shared/hass';
import type { PlainKey } from '@zellige/shared/strings';

import type { Command } from '../commands';
import { brightnessOf, dimmable, intensity, percent } from '@zellige/shared/draw/templates/light';
import { type Context, type Group, number, type Sheet } from '@zellige/shared/draw/templates/types';

const COLOUR_MODES = ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'];

// The dots of the mockups, and the white each one asks for.
const WHITES: Array<[PlainKey, number, string]> = [
  ['wall_warm', 2700, '#ffb45e'],
  ['wall_neutral', 4000, '#ffe2b5'],
  ['wall_cool', 6000, '#ddebff'],
];

const COLOURS: Array<[PlainKey, [number, number, number]]> = [
  ['wall_color_red', [255, 59, 48]],
  ['wall_color_orange', [255, 149, 0]],
  ['wall_color_green', [52, 199, 89]],
  ['wall_color_cyan', [50, 173, 230]],
  ['wall_color_blue', [59, 91, 255]],
  ['wall_color_purple', [175, 82, 222]],
];

// LightEntityFeature of Home Assistant.
const EFFECT = 4;

const LEVELS: Array<[PlainKey, number]> = [
  ['wall_full', 100],
  ['wall_dim', 30],
  ['wall_night', 5],
];

// Lamps shift colours to what they can draw: a hue this close is the one asked.
const HUE_MARGIN = 40;

function hueAndSaturation([r, g, b]: [number, number, number]): [number, number] {
  const max = Math.max(r, g, b);
  const spread = max - Math.min(r, g, b);
  if (!spread) return [0, 0];
  const sixth =
    max === r ? (g - b) / spread : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return [(sixth * 60 + 360) % 360, (spread * 100) / max];
}

const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** The hue a lamp shows, or nothing when it shows a white. */
function shownHue(state: HassState): number | undefined {
  const { color_mode: mode, hs_color: hs } = state.attributes;
  if (state.state !== 'on' || mode === 'color_temp' || !Array.isArray(hs)) return undefined;
  return hs[0] as number;
}

// Which of the values is closest, within the margin.
function closest(values: number[], gap: (value: number) => number, margin = Infinity) {
  const gaps = values.map(gap);
  const best = Math.min(...gaps);
  return best <= margin ? gaps.indexOf(best) : -1;
}

function turnOn(
  { entityId, state, level }: Context,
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

function whites(context: Context): Group {
  const { state, text } = context;
  const low = number(state.attributes.min_color_temp_kelvin, 2000);
  const high = number(state.attributes.max_color_temp_kelvin, 6500);
  const asked = WHITES.map(([, kelvin]) => Math.min(high, Math.max(low, kelvin)));
  const current = state.attributes.color_temp_kelvin;
  const picked =
    state.state === 'on' &&
    state.attributes.color_mode === 'color_temp' &&
    typeof current === 'number'
      ? closest(asked, (kelvin) => Math.abs(kelvin - current))
      : -1;
  return {
    title: text('wall_white'),
    style: 'swatches',
    named: true,
    choices: WHITES.map(([key, , swatch], index) => {
      const kelvin = asked[index]!;
      return {
        label: text(key),
        swatch,
        selected: index === picked,
        command: turnOn(
          context,
          { color_temp_kelvin: kelvin },
          { color_mode: 'color_temp', color_temp_kelvin: kelvin },
          (lamp) => Math.abs(number(lamp.attributes.color_temp_kelvin, 0) - kelvin) <= 100,
        ),
      };
    }),
  };
}

function colours(context: Context): Group {
  const { state, text } = context;
  const hues = COLOURS.map(([, rgb]) => hueAndSaturation(rgb));
  const hue = shownHue(state);
  const picked =
    hue === undefined
      ? -1
      : closest(
          hues.map(([known]) => known),
          (known) => hueGap(known, hue),
          HUE_MARGIN,
        );
  return {
    title: text('wall_color'),
    style: 'swatches',
    choices: COLOURS.map(([key, rgb], index) => {
      const wanted = hues[index]!;
      return {
        label: text(key),
        swatch: `rgb(${rgb.join(', ')})`,
        selected: index === picked,
        command: turnOn(
          context,
          { rgb_color: rgb },
          { color_mode: 'hs', rgb_color: rgb, hs_color: wanted },
          (lamp) => {
            const reached = shownHue(lamp);
            return reached !== undefined && hueGap(reached, wanted[0]) <= HUE_MARGIN;
          },
        ),
      };
    }),
  };
}

function levels({ entityId, state, text }: Context): Group {
  const shown = percent(state);
  return {
    title: text('wall_levels'),
    style: 'list',
    icon: 'sliders',
    choices: LEVELS.map(([key, level]) => ({
      label: text(key),
      selected: shown !== undefined && Math.abs(shown - level) <= 2,
      command: intensity(entityId, level),
    })),
  };
}

// The effects under the names the device gives them (FR-014).
function effects(context: Context): Group | undefined {
  const { hass, state } = context;
  const names = (state.attributes.effect_list ?? []) as string[];
  if (!(number(state.attributes.supported_features, 0) & EFFECT) || !names.length) {
    return undefined;
  }
  return {
    title: context.text('wall_effects'),
    style: 'list',
    grid: true,
    icon: 'scene-party',
    choices: names.map((effect) => ({
      label: hass.formatEntityAttributeValue?.(state, 'effect', effect) ?? effect,
      selected: state.state === 'on' && state.attributes.effect === effect,
      idle: /^(off|none)$/i.test(effect),
      command: turnOn(context, { effect }, { effect }, (lamp) => lamp.attributes.effect === effect),
    })),
  };
}

export const lightSheet: Sheet = (context) => {
  const modes = (context.state.attributes.supported_color_modes ?? []) as string[];
  const groups: Group[] = [];
  if (modes.indexOf('color_temp') >= 0) groups.push(whites(context));
  // The whites come first; the colours, and the levels which repeat the gauge, are one tap
  // further when there is something else to show (specs/005, FR-012).
  const more = (group: Group) => groups.push({ ...group, folded: groups.length > 0 });
  if (modes.some((mode) => COLOUR_MODES.indexOf(mode) >= 0)) more(colours(context));
  if (dimmable(context.state) && groups.length < 2) more(levels(context));
  const named = effects(context);
  if (named) more(named);
  // Alone, the effects are the screen itself.
  return { groups, narrow: !(named && groups.length === 1) };
};
