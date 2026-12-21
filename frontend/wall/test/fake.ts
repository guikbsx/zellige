// A hand-made Home Assistant for the tests of the wall: the parts it reads.
import { homeAssistantLocalize } from '../../shared/test/localize';
import { vi } from 'vitest';

import type { Hass, HassState, States } from '@zellige/shared/hass';
import type { Tile } from '@zellige/shared/layout';

export const entity = (
  entityId: string,
  state: string,
  attributes: Record<string, unknown> = {},
): HassState => ({ entity_id: entityId, state, attributes });

export const states = (...list: HassState[]): States =>
  Object.fromEntries(list.map((state) => [state.entity_id, state]));

export function fakeHass(initial: States = {}, extra: Hass = {}) {
  const callService = vi.fn(async () => {});
  const formatEntityState = (state: HassState) => `word ${state.state}`;
  // Like Home Assistant's: a text with {…} asked without its values is an error text.
  const loadBackendTranslation = async () => homeAssistantLocalize('en');
  const hass: Hass = {
    connected: true,
    states: initial,
    callService,
    formatEntityState,
    loadBackendTranslation,
    ...extra,
  };
  return { hass, callService };
}

export const tile = (entityId: string, extra: Partial<Tile> = {}): Tile => ({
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
