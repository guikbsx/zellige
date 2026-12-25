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
}

/** The other entities of the device of this one. Rejects when the command fails. */
export async function getDevice(hass: Hass, entityId: string): Promise<Sibling[]> {
  const result = await hass.callWS?.<{ entities: Sibling[] }>({
    type: 'zellige/device/get',
    entity_id: entityId,
  });
  return result?.entities ?? [];
}
