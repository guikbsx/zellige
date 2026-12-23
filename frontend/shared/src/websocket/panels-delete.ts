// Twin of custom_components/zellige/websocket/panels_delete.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';

/** Removes a panel, even online: its wall says so, and it does not come back by itself. */
export function deletePanel(hass: Hass, panelId: string): Promise<null> {
  return call(hass, { type: 'zellige/panels/delete', panel_id: panelId });
}
