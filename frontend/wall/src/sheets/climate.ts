// The full screen of the heating: the modes and presets the device declares,
// and what its room measures. Its gauge and its switch are those of its tile.
import type { Command } from '../commands';
import { offCommand, temperature } from '@zellige/shared/draw/templates/climate';
import {
  type Choice,
  type Group,
  number,
  type Reading,
  type Sheet,
} from '@zellige/shared/draw/templates/types';

// ClimateEntityFeature of Home Assistant.
const PRESET_MODE = 16;

function setMode(entityId: string, mode: string): Command {
  return {
    entityId,
    domain: 'climate',
    service: 'set_hvac_mode',
    data: { hvac_mode: mode },
    expected: { state: mode },
    done: (state) => state.state === mode,
  };
}

function setPreset(entityId: string, preset: string): Command {
  return {
    entityId,
    domain: 'climate',
    service: 'set_preset_mode',
    data: { preset_mode: preset },
    expected: { attributes: { preset_mode: preset } },
    done: (state) => state.attributes.preset_mode === preset,
  };
}

export const climateSheet: Sheet = ({ hass, entityId, state, text }) => {
  const groups: Group[] = [];
  // There is no switch at the top: « off » is the last of the modes. One alone is no choice.
  const off = offCommand(entityId, state);
  const modes: Choice[] = ((state.attributes.hvac_modes ?? []) as string[])
    .filter((mode) => mode !== 'off')
    .map((mode) => ({
      label: hass.formatEntityState?.(state, mode) ?? mode,
      selected: state.state === mode,
      command: setMode(entityId, mode),
      ...(mode === 'heat' ? { tone: 'hot' as const } : {}),
      ...(mode === 'cool' ? { tone: 'cold' as const } : {}),
    }));
  if (off) {
    modes.push({
      label: hass.formatEntityState?.(state, 'off') ?? 'off',
      selected: state.state === 'off',
      command: off,
    });
  }
  if (modes.length > 1) {
    groups.push({ title: text('wall_mode'), style: 'list', choices: modes });
  }
  const presets = (state.attributes.preset_modes ?? []) as string[];
  if (number(state.attributes.supported_features, 0) & PRESET_MODE && presets.length) {
    groups.push({
      title: text(groups.length ? 'wall_preset' : 'wall_mode'),
      style: 'list',
      icon: 'sliders',
      folded: groups.length > 0,
      choices: presets.map((preset) => ({
        label: hass.formatEntityAttributeValue?.(state, 'preset_mode', preset) ?? preset,
        selected: state.attributes.preset_mode === preset,
        command: setPreset(entityId, preset),
      })),
    });
  }

  const current = state.attributes.current_temperature;
  if (typeof current !== 'number') return { groups };
  const reading: Reading = {
    title: text('wall_in_room'),
    value: temperature(hass, state, current).value,
  };
  const humidity = state.attributes.current_humidity;
  if (typeof humidity === 'number') {
    const written = hass.formatEntityAttributeValue?.(state, 'current_humidity') ?? `${humidity} %`;
    reading.note = `${text('wall_humidity')} ${written}`;
  }
  return { groups, reading };
};

// WaterHeaterEntityFeature of Home Assistant.
const WATER_MODE = 2;
const WATER_AWAY = 4;

export const waterHeaterSheet: Sheet = ({ hass, entityId, state, text }) => {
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
        tone: 'hot',
        command: {
          entityId,
          domain: 'water_heater',
          service: 'set_operation_mode',
          data: { operation_mode: mode },
          expected: { state: mode },
          done: (current) => current.state === mode,
        },
      })),
    });
  }
  if (supported & WATER_AWAY) {
    const away = state.attributes.away_mode === 'on';
    const choice: Choice = {
      label: text('wall_away'),
      selected: away,
      icon: 'person-away',
      command: {
        entityId,
        domain: 'water_heater',
        service: 'set_away_mode',
        data: { away_mode: !away },
        expected: { attributes: { away_mode: away ? 'off' : 'on' } },
        done: (current) => (current.attributes.away_mode === 'on') === !away,
      },
    };
    // One button alone: its title says what it is.
    groups.push({ title: text('wall_away'), style: 'moves', titled: true, choices: [choice] });
  }
  const current = state.attributes.current_temperature;
  if (typeof current !== 'number') return { groups };
  const reading: Reading = {
    title: text('wall_water_now'),
    value: temperature(hass, state, current).value,
  };
  return { groups, reading };
};
