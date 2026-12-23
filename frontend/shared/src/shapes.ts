// The shapes that serve a device (specs/006-home-screens, FR-033): those of its domain, without
// the ones that are a gauge when the device has nothing to set.
import { DOMAINS, domainOf } from './domains';
import { templateFor } from './draw/templates';
import type { Hass } from './hass';
import type { Size } from './layout';

const GAUGES: readonly Size[] = ['tall', 'large'];

/** The words of a tile do not matter here: only whether it would draw a gauge. */
const silent = () => '';

export function usefulSizes(hass: Hass | undefined, entityId: string): Size[] {
  const domain = domainOf(entityId);
  const sizes = DOMAINS[domain]?.sizes ?? [];
  const state = hass?.states?.[entityId];
  // Nothing to go by: a device that does not answer says nothing of what it can do.
  if (!hass || !state || state.state === 'unavailable' || state.state === 'unknown') return sizes;
  const { gauge } = templateFor(domain)({ hass, entityId, state, level: undefined, text: silent });
  return gauge ? sizes : sizes.filter((size) => !GAUGES.includes(size));
}
