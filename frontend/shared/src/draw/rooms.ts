// What the wall reads of the rooms Zellige sends it (research.md, R3).
import type { States } from '../hass';
import type { Rooms } from '../layout';

/**
 * Where a tile stands: in a room, in the rooms of a screen that has several, or on a page of the
 * whole house.
 */
export type Scope =
  | { kind: 'house' }
  | { kind: 'room'; area: string | null }
  | { kind: 'rooms'; areas: readonly string[] };

/** The scope of the rooms of a screen: without any, the whole house (specs/006, FR-002). */
export const scopeOfRooms = (areas: readonly string[]): Scope => {
  if (areas.length === 0) return { kind: 'house' };
  return areas.length === 1 ? { kind: 'room', area: areas[0]! } : { kind: 'rooms', areas };
};

/** Whether what is in this room, or in none, is in the scope. */
function inside(scope: Scope, area: string | null) {
  if (scope.kind === 'house') return true;
  if (scope.kind === 'rooms') return area !== null && scope.areas.includes(area);
  return area === scope.area;
}

/** The name of a room, once the rooms have arrived; none for a screen without an area. */
export const roomName = (rooms: Rooms | undefined, areaId: string | null | undefined) =>
  rooms?.areas.find((area) => area.id === areaId)?.name;

/** The lights of a scope that are on. A room without an area has none. */
export function lightsOn(states: States | undefined, rooms: Rooms | undefined, scope: Scope) {
  if (!rooms || (scope.kind === 'room' && scope.area === null)) return [];
  return rooms.lights
    .filter((light) => inside(scope, light.area_id))
    .filter((light) => states?.[light.entity_id]?.state === 'on')
    .map((light) => light.entity_id);
}

export const openCount = (states: States | undefined, rooms: Rooms | undefined) =>
  openingsOpen(states, rooms, { kind: 'house' });

/** The openings of a scope that stand open. A room without an area has none. */
export function openingsOpen(states: States | undefined, rooms: Rooms | undefined, scope: Scope) {
  if (!rooms || (scope.kind === 'room' && scope.area === null)) return 0;
  return rooms.openings
    .filter((opening) => inside(scope, opening.area_id))
    .filter((opening) => states?.[opening.entity_id]?.state === 'on').length;
}

/** What can raise the alarm, in the order it is told: the siren of the house first. */
export const ALERT_KINDS = ['alarm', 'smoke', 'carbon_monoxide', 'gas', 'moisture'] as const;

export type AlertKind = (typeof ALERT_KINDS)[number];

export interface Alert {
  /** One per device: it is what « J'ai vu » remembers. */
  key: string;
  kind: AlertKind;
  entityId: string;
  /** The room, or else the name of the device. */
  place: string;
  /** The device, to tell two of the same room apart. */
  name: string;
}

const rank = (kind: AlertKind) => ALERT_KINDS.indexOf(kind);

/**
 * The detectors that are going off and the alarms that have gone off (FR-017). A
 * detector of another class, a motion sensor, a battery that runs low, never is
 * one (FR-018): only what the server sorted as safety counts, and only for the
 * four classes it knows.
 */
export function activeAlerts(
  states: States | undefined,
  rooms: Rooms | undefined,
  nameOf: (entityId: string) => string,
): Alert[] {
  if (!rooms || !states) return [];
  const areas = new Map(rooms.areas.map((area) => [area.id, area.name]));
  const found: Alert[] = [];
  const add = (kind: AlertKind, entityId: string, areaId: string | null) => {
    const name = nameOf(entityId);
    found.push({
      key: entityId,
      kind,
      entityId,
      place: (areaId !== null && areas.get(areaId)) || name,
      name,
    });
  };
  for (const sensor of rooms.safety) {
    const kind = sensor.kind as AlertKind;
    if (
      kind !== 'alarm' &&
      ALERT_KINDS.includes(kind) &&
      states[sensor.entity_id]?.state === 'on'
    ) {
      add(kind, sensor.entity_id, sensor.area_id);
    }
  }
  for (const alarm of rooms.alarms) {
    if (states[alarm.entity_id]?.state === 'triggered')
      add('alarm', alarm.entity_id, alarm.area_id);
  }
  return found.sort((a, b) => rank(a.kind) - rank(b.kind) || (a.entityId < b.entityId ? -1 : 1));
}
