// The shapes that serve a device (specs/006-home-screens, FR-033): those of its domain, without
// the ones that are a gauge when the device has nothing to set. And what its wide tile carries.
import { DOMAINS, domainOf } from './domains';
import { templateFor } from './draw/templates';
import { isOff } from './draw/templates/media';
import type { Hass, HassState } from './hass';
import { ENERGY_SIZES, type EnergyWhat, type Size } from './layout';

const GAUGES: readonly Size[] = ['tall', 'large'];

/** The words of a tile do not matter here: only whether it would draw a gauge. */
const silent = () => '';

const answers = (state: HassState | undefined): state is HassState =>
  !!state && state.state !== 'unavailable' && state.state !== 'unknown';

const drawn = (hass: Hass, domain: string, state: HassState) =>
  templateFor(domain)({ hass, entityId: state.entity_id, state, level: undefined, text: silent });

export function usefulSizes(hass: Hass | undefined, entityId: string): Size[] {
  if (entityId.startsWith('energy:')) return [...ENERGY_SIZES[entityId.slice(7) as EnergyWhat]];
  const domain = domainOf(entityId);
  const sizes = DOMAINS[domain]?.sizes ?? [];
  const state = hass?.states?.[entityId];
  // Nothing to go by: a device that does not answer says nothing of what it can do.
  if (!hass || !answers(state)) return sizes;
  const view = drawn(hass, domain, state);
  // A heating of two setpoints has a dial and no gauge.
  return view.gauge || view.dial ? sizes : sizes.filter((size) => !GAUGES.includes(size));
}

/** The domains whose wide tile can carry round buttons (FR-032). */
const BUTTONED = new Set(['cover', 'light', 'media_player']);

/** Those that hide their buttons while off, with a state that shows them. */
const AWAKE: Record<string, string> = {
  fan: 'on',
  humidifier: 'on',
  media_player: 'playing',
  water_heater: 'on',
};

/**
 * Whether the wide tile of a device carries buttons, asked of the drawing of the wall itself: a
 * heating or a valve has none, nor a light that only switches.
 */
export function hasWideButtons(hass: Hass | undefined, entityId: string): boolean {
  const domain = domainOf(entityId);
  const state = hass?.states?.[entityId];
  if (!hass || !answers(state)) return BUTTONED.has(domain);
  const awake = AWAKE[domain];
  const asked =
    awake && isOff(state.state)
      ? {
          ...state,
          state: awake,
          // Off, a device may not say its target: the buttons come with it.
          attributes: {
            ...state.attributes,
            temperature: state.attributes.temperature ?? 50,
            humidity: state.attributes.humidity ?? 50,
          },
        }
      : state;
  return !!drawn(hass, domain, asked).buttons;
}
