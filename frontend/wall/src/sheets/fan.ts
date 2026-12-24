// The full screens of the fan and the humidifier: only the modes and the
// movements the device declares (FR-013). The gauge is that of the tile.
import type { Command } from '../commands';
import {
  number,
  type Choice,
  type Group,
  type Reading,
  type Sheet,
} from '@zellige/shared/draw/templates/types';

// FanEntityFeature and HumidifierEntityFeature of Home Assistant.
const OSCILLATE = 2;
const DIRECTION = 4;
const PRESET_MODE = 8;
const MODES = 1;

function set(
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

export const fanSheet: Sheet = ({ hass, entityId, state, text }) => {
  const supported = number(state.attributes.supported_features, 0);
  const groups: Group[] = [];
  const moves: Choice[] = [];
  if (supported & OSCILLATE) {
    const swinging = state.attributes.oscillating === true;
    moves.push({
      label: text('wall_oscillate'),
      selected: swinging,
      command: set(
        entityId,
        'fan',
        'oscillate',
        { oscillating: !swinging },
        'oscillating',
        !swinging,
      ),
      icon: 'oscillate',
    });
  }
  if (supported & DIRECTION) {
    const reversed = state.attributes.direction === 'reverse';
    const direction = reversed ? 'forward' : 'reverse';
    moves.push({
      label: text('wall_reverse'),
      selected: reversed,
      command: set(entityId, 'fan', 'set_direction', { direction }, 'direction', direction),
      icon: 'reverse',
    });
  }
  if (moves.length) groups.push({ title: text('wall_movement'), style: 'moves', choices: moves });
  const presets = (state.attributes.preset_modes ?? []) as string[];
  if (supported & PRESET_MODE && presets.length) {
    groups.push({
      title: text('wall_mode'),
      style: 'list',
      icon: 'sliders',
      folded: groups.length > 0,
      choices: presets.map((preset) => ({
        // Written as Home Assistant writes it, in the language of the account (B-31).
        label:
          hass.formatEntityAttributeValue?.(state, 'preset_mode', preset) ??
          preset.replace(/_/g, ' '),
        selected: state.attributes.preset_mode === preset,
        command: set(
          entityId,
          'fan',
          'set_preset_mode',
          { preset_mode: preset },
          'preset_mode',
          preset,
        ),
      })),
    });
  }
  return { groups };
};

export const humiditySheet: Sheet = ({ hass, entityId, state, text }) => {
  const groups: Group[] = [];
  const modes = (state.attributes.available_modes ?? []) as string[];
  if (number(state.attributes.supported_features, 0) & MODES && modes.length) {
    groups.push({
      title: text('wall_mode'),
      style: 'list',
      choices: modes.map((mode) => ({
        label: hass.formatEntityAttributeValue?.(state, 'mode', mode) ?? mode,
        selected: state.attributes.mode === mode,
        command: set(entityId, 'humidifier', 'set_mode', { mode }, 'mode', mode),
      })),
    });
  }
  const measured = state.attributes.current_humidity;
  if (typeof measured !== 'number') return { groups };
  const written = hass.formatEntityAttributeValue?.(state, 'current_humidity') ?? `${measured} %`;
  const digits = /^(.*\d)\s*%$/.exec(written)?.[1];
  const reading: Reading = {
    title: text('wall_measured_humidity'),
    value: digits ?? written,
    ...(digits === undefined ? {} : { unit: '%' }),
  };
  return { groups, reading };
};
