// One device of each of the 33 domains of the table, as Home Assistant would describe it, and
// the few helpers the tests of the shared drawing need.
import { vi } from 'vitest';

import type { Hass, HassState, States } from '../../src/hass';
import type { PlacedTile, Tile } from '../../src/layout';

export const state = (
  entityId: string,
  value: string,
  attributes: Record<string, unknown> = {},
): HassState => ({ entity_id: entityId, state: value, attributes });

export const states = (...list: HassState[]): States =>
  Object.fromEntries(list.map((entity) => [entity.entity_id, entity]));

/** A hand-made Home Assistant: the parts the drawing reads, and a `callService` to watch. */
export function fakeHass(initial: States = {}) {
  const callService = vi.fn(async () => {});
  const hass: Hass = {
    connected: true,
    states: initial,
    callService,
    formatEntityState: (entity: HassState) => `word ${entity.state}`,
  };
  return { hass, callService };
}

export const tileOf = (entityId: string, extra: Partial<Tile> = {}): PlacedTile => ({
  col: 0,
  row: 0,
  size: 'small',
  kind: 'entity',
  entity_id: entityId,
  ...extra,
});

/** A pointer event, with the few fields the gestures read. */
export function pointer(element: Element, type: string, x = 50, y = 50) {
  const event = new Event(type, { bubbles: true, composed: true });
  Object.assign(event, { clientX: x, clientY: y, pointerId: 1, button: 0, isPrimary: true });
  element.dispatchEvent(event);
}

// One device of each domain, as Home Assistant would describe it.
export const SAMPLES: Record<string, HassState> = {
  alarm_control_panel: state('alarm_control_panel.home', 'disarmed', { supported_features: 15 }),
  automation: state('automation.lights', 'on'),
  binary_sensor: state('binary_sensor.door', 'off', { device_class: 'door' }),
  counter: state('counter.visits', '2', { step: 1 }),
  sensor: state('sensor.outside', '21', { unit_of_measurement: '°C' }),
  update: state('update.box', 'on', { installed_version: '1', latest_version: '2' }),
  button: state('button.doorbell', '2027-01-01T00:00:00+00:00'),
  calendar: state('calendar.family', 'off', {
    message: 'Dentist',
    start_time: '2027-01-02 14:00:00',
  }),
  camera: state('camera.porch', 'idle', {
    entity_picture: '/api/camera_proxy/camera.porch?token=a',
  }),
  climate: state('climate.living', 'heat', {
    supported_features: 1,
    hvac_modes: ['off', 'heat'],
    temperature: 20,
  }),
  cover: state('cover.blind', 'open', { supported_features: 15, current_position: 50 }),
  fan: state('fan.desk', 'on', { supported_features: 1, percentage: 50 }),
  humidifier: state('humidifier.bedroom', 'on', { humidity: 50 }),
  image: state('image.map', '2027-01-01T00:00:00+00:00', {
    entity_picture: '/api/image_proxy/image.map?token=a',
  }),
  input_boolean: state('input_boolean.guest', 'on'),
  input_button: state('input_button.ring', 'unknown'),
  input_datetime: state('input_datetime.alarm', '07:30:00', { has_date: false, has_time: true }),
  input_number: state('input_number.target', '5', { min: 0, max: 10, step: 1 }),
  input_select: state('input_select.mode', 'eco', { options: ['eco', 'comfort'] }),
  lawn_mower: state('lawn_mower.garden', 'docked', { supported_features: 7 }),
  light: state('light.desk', 'on', { supported_color_modes: ['brightness'], brightness: 128 }),
  lock: state('lock.door', 'locked'),
  media_player: state('media_player.tv', 'playing', {
    supported_features: 0xffff,
    volume_level: 0.3,
  }),
  number: state('number.speed', '5', { min: 0, max: 10, step: 1 }),
  remote: state('remote.tv', 'on'),
  scene: state('scene.movie', '2027-01-01T00:00:00+00:00'),
  script: state('script.goodnight', 'off'),
  select: state('select.profile', 'a', { options: ['a', 'b'] }),
  siren: state('siren.hall', 'off', { supported_features: 3 }),
  switch: state('switch.plug', 'on'),
  time: state('time.alarm', '07:30:00'),
  timer: state('timer.tea', 'idle', { duration: '0:05:00' }),
  todo: state('todo.shopping', '3', { supported_features: 4 }),
  vacuum: state('vacuum.robot', 'docked', { supported_features: 0xffff }),
  valve: state('valve.garden', 'closed', { supported_features: 15, current_position: 0 }),
  water_heater: state('water_heater.tank', 'eco', {
    supported_features: 15,
    temperature: 50,
    operation_list: ['off', 'eco', 'performance'],
  }),
  weather: state('weather.home', 'sunny', { temperature: 12 }),
};
