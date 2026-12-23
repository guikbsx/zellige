// The shapes that serve a device (specs/006-home-screens, FR-033): those of its domain, without
// the ones that are a gauge when the device has nothing to set. And what its wide tile carries.
import { DOMAINS, domainOf } from './domains';
import { templateFor } from './draw/templates';
import { isOff } from './draw/templates/media';
import type { Hass, HassState } from './hass';
import type { Size } from './layout';

const GAUGES: readonly Size[] = ['tall', 'large'];

/** The words of a tile do not matter here: only whether it would draw a gauge. */
const silent = () => '';

const answers = (state: HassState | undefined): state is HassState =>
  !!state && state.state !== 'unavailable' && state.state !== 'unknown';

const drawn = (hass: Hass, domain: string, state: HassState) =>
  templateFor(domain)({ hass, entityId: state.entity_id, state, level: undefined, text: silent });

export function usefulSizes(hass: Hass | undefined, entityId: string): Size[] {
  const domain = domainOf(entityId);
  const sizes = DOMAINS[domain]?.sizes ?? [];
  const state = hass?.states?.[entityId];
  // Nothing to go by: a device that does not answer says nothing of what it can do.
  if (!hass || !answers(state)) return sizes;
  return drawn(hass, domain, state).gauge ? sizes : sizes.filter((size) => !GAUGES.includes(size));
}

/** The domains whose wide tile can carry round buttons (FR-032). */
const BUTTONED = new Set(['climate', 'cover', 'light', 'media_player']);

/** Those that hide their buttons while off, with a state that shows them. */
const AWAKE: Record<string, string> = { climate: 'heat', media_player: 'playing' };

/**
 * Whether the wide tile of a device carries buttons, asked of the drawing of the wall itself: a
 * fan, a valve or a water heater has none, nor a light that only switches.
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
          // A thermostat that is off may not say its target: the buttons come with it.
          attributes: { ...state.attributes, temperature: state.attributes.temperature ?? 20 },
        }
      : state;
  return !!drawn(hass, domain, asked).buttons;
}
