// The screen the settings of the installation draw their preview with: invented devices that
// are none of the house's, in their own `hass` that has no way to command anything. What the
// preview shows is therefore the same on every installation, and a touch on it can only be
// a touch on a picture.
import type { Hass, HassState, States } from '@zellige/shared/hass';
import type { Mode, Screen, Tile } from '@zellige/shared/layout';
import type { Say } from '@zellige/shared/strings';

const device = (
  id: string,
  state: string,
  attributes: Record<string, unknown> = {},
): HassState => ({
  entity_id: id,
  state,
  attributes,
});

// CoverEntityFeature: open, close, set position, stop.
const COVER_FEATURES = 15;

export const EXAMPLE_STATES: States = Object.fromEntries(
  [
    device('light.example_lamp', 'on', { brightness: 178, supported_color_modes: ['brightness'] }),
    device('light.example_shelf', 'on', { brightness: 255, supported_color_modes: ['brightness'] }),
    device('light.example_desk', 'off', { supported_color_modes: ['brightness'] }),
    device('cover.example_shutter', 'open', {
      current_position: 60,
      device_class: 'shutter',
      supported_features: COVER_FEATURES,
    }),
    device('switch.example_plug', 'off'),
    device('lock.example_door', 'locked'),
    device('sensor.example_temperature', '21.5', {
      device_class: 'temperature',
      unit_of_measurement: '°C',
    }),
  ].map((state) => [state.entity_id, state]),
);

/** A `hass` that holds the example devices and the way this person's Home Assistant writes. */
export function exampleHass(hass: Hass | undefined): Hass {
  const own: Hass = { states: EXAMPLE_STATES };
  if (hass?.language) own.language = hass.language;
  if (hass?.locale) own.locale = hass.locale;
  if (hass?.formatEntityState) own.formatEntityState = hass.formatEntityState;
  if (hass?.formatEntityAttributeValue) {
    own.formatEntityAttributeValue = hass.formatEntityAttributeValue;
  }
  return own;
}

const entity = (
  name: string,
  entity_id: string,
  col: number,
  row: number,
  size: Tile['size'],
): Tile => ({ col, row, size, kind: 'entity', entity_id, name });

/** The example screen, in one mode: the same tiles, so that both modes can be compared. */
export function exampleScreen(mode: Mode, say: Say): Screen {
  return {
    id: 'example',
    name: say('editor_install_example_name'),
    area_id: null,
    mode,
    sleep_after: null,
    header: { temperature: 'sensor.example_temperature', humidity: null, third: null },
    pages: [
      {
        tiles: [
          entity(say('editor_install_example_lamp'), 'light.example_lamp', 0, 0, 'large'),
          entity(say('editor_install_example_shutter'), 'cover.example_shutter', 2, 0, 'medium'),
          entity(say('editor_install_example_shelf'), 'light.example_shelf', 2, 1, 'small'),
          entity(say('editor_install_example_plug'), 'switch.example_plug', 3, 1, 'small'),
          entity(say('editor_install_example_door'), 'lock.example_door', 0, 2, 'medium'),
          entity(say('editor_install_example_desk'), 'light.example_desk', 2, 2, 'small'),
        ],
      },
    ],
  };
}
