// Twin of custom_components/zellige/websocket/device_get.py. Open to every account.
import type { Hass } from '../hass';

export interface Sibling {
  entity_id: string;
  /** Its own name, without that of the device. */
  name: string;
  /**
   * A setting of the device, a measure of it, one more light of a strip, or one more
   * socket of a power strip.
   */
  group: 'settings' | 'info' | 'segment' | 'socket';
  /** The switch of a plug itself, among its settings. */
  main?: boolean;
}

export interface Player {
  entity_id: string;
  name: string;
}

export interface Device {
  entities: Sibling[];
  /** The players that can play together with this one; none for anything else. */
  players: Player[];
}

/** The other entities of the device of this one. Rejects when the command fails. */
export async function getDevice(hass: Hass, entityId: string): Promise<Device> {
  const result = await hass.callWS?.<Partial<Device>>({
    type: 'zellige/device/get',
    entity_id: entityId,
  });
  return { entities: result?.entities ?? [], players: result?.players ?? [] };
}
