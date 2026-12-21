// What the wall reads of the rooms Zellige sends it (research.md, R3).
import type { States } from '@zellige/shared/hass';
import type { Rooms } from '@zellige/shared/layout';

/** Where a tile stands: in a room, or on the page of the whole house. */
export type Scope = { kind: 'house' } | { kind: 'room'; area: string | null };

/** The lights of a scope that are on. A room without an area has none. */
export function lightsOn(states: States | undefined, rooms: Rooms | undefined, scope: Scope) {
  if (!rooms || (scope.kind === 'room' && scope.area === null)) return [];
  return rooms.lights
    .filter((light) => scope.kind === 'house' || light.area_id === scope.area)
    .filter((light) => states?.[light.entity_id]?.state === 'on')
    .map((light) => light.entity_id);
}

export const openCount = (states: States | undefined, rooms: Rooms | undefined) =>
  rooms?.openings.filter((opening) => states?.[opening.entity_id]?.state === 'on').length ?? 0;
