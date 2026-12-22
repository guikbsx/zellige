// Twin of custom_components/zellige/websocket/catalog_subscribe.py (lot 3 of the editor, specs/
// 003-editor/contracts/websocket.md). Administrators only. The first event comes at once, the
// next ones with each change of the registers, grouped over one second.
export const CATALOG_SUBSCRIBE = { type: 'zellige/catalog/subscribe' } as const;

export interface CatalogArea {
  id: string;
  name: string;
}

/** Why a device of level 2 is not in level 1; `null` at level 1. */
export type CatalogWhy = 'hand' | 'config' | 'hidden' | 'secondary' | 'no_area';

export interface CatalogEntity {
  entity_id: string;
  /** The name of the register: the editor writes the one `hass` gives as soon as it has the state. */
  name: string;
  /** The room of the entity, or else the one of its device. */
  area_id: string | null;
  device_id: string | null;
  device_name: string | null;
  /** Level 3 is never sent. */
  level: 1 | 2;
  why: CatalogWhy | null;
  /** When the entity entered the register, as an ISO date. */
  added: string;
}

export type CatalogSlot = 'temperature' | 'humidity' | 'third';

export interface CatalogSensor {
  entity_id: string;
  name: string;
  area_id: string | null;
  slot: CatalogSlot;
}

/** What the editor knows of the devices of the house: computed by the server, never stored. */
export interface Catalog {
  areas: CatalogArea[];
  entities: CatalogEntity[];
  sensors: CatalogSensor[];
}
