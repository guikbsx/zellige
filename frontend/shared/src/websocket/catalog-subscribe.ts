// Twin of custom_components/zellige/websocket/catalog_subscribe.py. Administrators
// only. The event is `Catalog`.
export const CATALOG_SUBSCRIBE = { type: 'zellige/catalog/subscribe' } as const;

/** Why a device is at level 2: the editor finds it by hand, never in a generated screen. */
export type CatalogWhy = 'hand' | 'config' | 'hidden' | 'secondary' | 'no_area';

/** Where a sensor goes in the header of a screen. */
export type HeaderSlot = 'temperature' | 'humidity' | 'third';

export interface CatalogEntity {
  entity_id: string;
  name: string;
  area_id: string | null;
  device_id: string | null;
  device_name: string | null;
  /** 1: a screen generated from the room has it; 2: only added by hand. Level 3 is never sent. */
  level: 1 | 2;
  /** Null at level 1. */
  why: CatalogWhy | null;
  /** When the entity arrived in Home Assistant, in ISO 8601; null when it has no registry entry. */
  added: string | null;
}

export interface CatalogSensor {
  entity_id: string;
  name: string;
  area_id: string | null;
  slot: HeaderSlot;
}

/** What `zellige/catalog/subscribe` sends: the devices the editor may offer, and the rooms. */
export interface Catalog {
  areas: Array<{ id: string; name: string }>;
  entities: CatalogEntity[];
  sensors: CatalogSensor[];
}
