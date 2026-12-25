// The full screens of the fan and the humidifier: only the modes and the
// movements the device declares (FR-013). The gauge is that of the tile.
import {
  number,
  type Choice,
  type Controls,
  type Group,
  type Reading,
  type Sheet,
} from '@zellige/shared/draw/templates/types';

import { names, set } from './climate';

// FanEntityFeature and HumidifierEntityFeature of Home Assistant.
const SET_SPEED = 1;
const OSCILLATE = 2;
const DIRECTION = 4;
const PRESET_MODE = 8;
const MODES = 1;

export const fanSheet: Sheet = (context) => {
  const { entityId, state, text } = context;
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
  const presets =
    supported & PRESET_MODE && names(context, 'wall_mode', 'preset_modes', 'preset_mode');
  if (presets) groups.push(presets);
  const top = supported & SET_SPEED ? 'fan' : 'list';
  return { groups, top, big: top === 'list' && !moves.length };
};

export const humiditySheet: Sheet = (context) => {
  const { hass, state, text } = context;
  const modes =
    number(state.attributes.supported_features, 0) & MODES &&
    names(context, 'wall_mode', 'available_modes', 'mode');
  const controls: Controls = { groups: modes ? [modes] : [], top: 'gauge' };
  const { action, current_humidity: measured } = state.attributes;
  // What it does now, where it says it.
  if (state.state === 'on' && typeof action === 'string') {
    controls.subtitle = hass.formatEntityAttributeValue?.(state, 'action') ?? action;
  }
  if (typeof measured !== 'number') return controls;
  const written = hass.formatEntityAttributeValue?.(state, 'current_humidity') ?? `${measured} %`;
  const digits = /^(.*\d)\s*%$/.exec(written)?.[1];
  const reading: Reading = {
    title: text('wall_measured_humidity'),
    value: digits ?? written,
    ...(digits === undefined ? {} : { unit: '%' }),
  };
  controls.reading = reading;
  return controls;
};
