// The full screens of the heating, the cooling and the water heaters: what the device
// declares, all in the open. Their dial or gauge and their switch are those of the tile.
import type { HassState } from '@zellige/shared/hass';
import type { PlainKey } from '@zellige/shared/strings';

import type { Command } from '../commands';
import { offCommand, temperature } from '@zellige/shared/draw/templates/climate';
import {
  type Choice,
  type Context,
  type Controls,
  type Group,
  number,
  type Reading,
  type Sheet,
  type Stepper,
} from '@zellige/shared/draw/templates/types';

// ClimateEntityFeature of Home Assistant.
const TARGETS = 1 | 2;
const TARGET_HUMIDITY = 4;
const FAN_MODE = 8;
const PRESET_MODE = 16;
const SWING_MODE = 32;
const SWING_HORIZONTAL_MODE = 512;

const MODE_ICONS: Record<string, string> = {
  off: 'power',
  heat: 'flame',
  cool: 'snowflake',
  dry: 'dry',
  fan_only: 'fan',
  auto: 'auto',
  heat_cool: 'heat-cool',
};

// The names that mostly come back among presets and modes, for the large tiles of choices.
const ICONS: Record<string, string> = {
  auto: 'auto',
  away: 'person-away',
  boost: 'boost',
  comfort: 'flame',
  eco: 'eco',
  electric: 'bolt',
  frost_protection: 'frost-protection',
  gas: 'gas',
  heat_pump: 'heat-pump',
  home: 'home',
  night: 'scene-night',
  off: 'power',
  performance: 'boost',
  pet: 'pet',
  sleep: 'scene-night',
};

export const iconOf = (name: string): { icon?: string } => {
  const icon = ICONS[name.toLowerCase()];
  return icon ? { icon } : {};
};

/** A command that sets one thing, done once an attribute says so. */
export function set(
  entityId: string,
  domain: string,
  service: string,
  data: Record<string, unknown>,
  attribute: string,
  value: unknown,
): Command {
  return {
    entityId,
    domain,
    service,
    data,
    expected: { attributes: { [attribute]: value } },
    done: (state) => state.attributes[attribute] === value,
  };
}

/** A group of names under an attribute: its list, and the one in force. */
export function names(
  { hass, entityId, state, text }: Context,
  title: PlainKey,
  list: string,
  attribute: string,
  service = `set_${attribute}`,
): Group | undefined {
  const domain = entityId.split('.')[0]!;
  const all = (state.attributes[list] ?? []) as string[];
  if (!all.length) return undefined;
  return {
    title: text(title),
    style: 'list',
    choices: all.map((name) => ({
      // Written as Home Assistant writes it, in the language of the account (B-31).
      label: hass.formatEntityAttributeValue?.(state, attribute, name) ?? name.replace(/_/g, ' '),
      selected: state.attributes[attribute] === name,
      ...iconOf(name),
      command: set(entityId, domain, service, { [attribute]: name }, attribute, name),
    })),
  };
}

function setState(entityId: string, domain: string, attribute: string, value: string): Command {
  return {
    entityId,
    domain,
    service: `set_${attribute}`,
    data: { [attribute]: value },
    expected: { state: value },
    done: (state: HassState) => state.state === value,
  };
}

function humidityOf(context: Context): Stepper | undefined {
  const { entityId, state, text } = context;
  const wanted = state.attributes.humidity;
  if (typeof wanted !== 'number') return undefined;
  const min = number(state.attributes.min_humidity, 30);
  const max = number(state.attributes.max_humidity, 99);
  const step = number(state.attributes.target_humidity_step, 1);
  const to = (next: number) => {
    const value = Math.min(max, Math.max(min, next));
    return value === wanted
      ? undefined
      : set(entityId, 'climate', 'set_humidity', { humidity: value }, 'humidity', value);
  };
  return {
    title: text('wall_target_humidity'),
    value: String(Math.round(wanted)),
    unit: '%',
    less: to(wanted - step),
    more: to(wanted + step),
  };
}

export const climateSheet: Sheet = (context) => {
  const { hass, entityId, state, text } = context;
  const features = number(state.attributes.supported_features, 0);
  // There is no switch at the top: « off » is the last of the modes. One alone is no choice.
  const off = offCommand(entityId, state);
  const bar: Choice[] = ((state.attributes.hvac_modes ?? []) as string[])
    .filter((mode) => mode !== 'off')
    .map((mode) => ({
      label: hass.formatEntityState?.(state, mode) ?? mode,
      selected: state.state === mode,
      command: setState(entityId, 'climate', 'hvac_mode', mode),
      icon: MODE_ICONS[mode] ?? 'thermostat',
      ...(mode === 'heat' ? { tone: 'hot' as const } : {}),
      ...(mode === 'cool' ? { tone: 'cold' as const } : {}),
    }));
  if (off) {
    bar.push({
      label: hass.formatEntityState?.(state, 'off') ?? 'off',
      selected: state.state === 'off',
      command: off,
      icon: 'power',
      tone: 'off',
    });
  }
  const groups = [
    features & FAN_MODE && names(context, 'wall_fan_mode', 'fan_modes', 'fan_mode'),
    features & SWING_MODE && names(context, 'wall_swing', 'swing_modes', 'swing_mode'),
    features & SWING_HORIZONTAL_MODE &&
      names(context, 'wall_swing_horizontal', 'swing_horizontal_modes', 'swing_horizontal_mode'),
    features & PRESET_MODE && names(context, 'wall_preset', 'preset_modes', 'preset_mode'),
  ].filter((group): group is Group => !!group);
  const controls: Controls = { groups, top: features & TARGETS ? 'dial' : 'list' };
  if (bar.length > 1) controls.bar = bar;
  const stepper = features & TARGET_HUMIDITY ? humidityOf(context) : undefined;
  if (stepper) controls.stepper = stepper;
  const { current_temperature: current, current_humidity: humidity } = state.attributes;
  const measured =
    typeof humidity === 'number'
      ? text('wall_measured', {
          value: hass.formatEntityAttributeValue?.(state, 'current_humidity') ?? `${humidity} %`,
        })
      : undefined;
  if (stepper && measured) stepper.note = measured;
  // Without a dial, the temperature of the room stands at the top.
  if (controls.top === 'list') {
    controls.big = !stepper;
    if (typeof current === 'number') {
      controls.reading = {
        title: text('wall_in_room'),
        value: temperature(hass, state, current).value,
        ...(measured && !stepper ? { note: measured } : {}),
      };
    }
  }
  return controls;
};

// WaterHeaterEntityFeature of Home Assistant.
const WATER_TARGET = 1;
const WATER_MODE = 2;
const WATER_AWAY = 4;

export const waterHeaterSheet: Sheet = (context) => {
  const { hass, entityId, state, text } = context;
  const supported = number(state.attributes.supported_features, 0);
  const groups: Group[] = [];
  const modes = ((state.attributes.operation_list ?? []) as string[]).filter(
    (mode) => mode !== 'off',
  );
  if (supported & WATER_MODE && modes.length > 1) {
    groups.push({
      title: text('wall_mode'),
      style: 'list',
      choices: modes.map((mode) => ({
        label: hass.formatEntityState?.(state, mode) ?? mode,
        selected: state.state === mode,
        ...iconOf(mode),
        command: setState(entityId, 'water_heater', 'operation_mode', mode),
      })),
    });
  }
  if (supported & WATER_AWAY) {
    const away = state.attributes.away_mode === 'on';
    groups.push({
      title: text('wall_away'),
      style: 'moves',
      choices: [
        {
          label: text('wall_away'),
          selected: away,
          icon: 'person-away',
          command: set(
            entityId,
            'water_heater',
            'set_away_mode',
            { away_mode: !away },
            'away_mode',
            away ? 'off' : 'on',
          ),
        },
      ],
    });
  }
  const controls: Controls = { groups, top: supported & WATER_TARGET ? 'tank' : 'list' };
  controls.big = controls.top === 'list';
  const current = state.attributes.current_temperature;
  if (typeof current === 'number') {
    const reading: Reading = {
      title: text('wall_water_now'),
      value: temperature(hass, state, current).value,
    };
    controls.reading = reading;
  }
  return controls;
};
