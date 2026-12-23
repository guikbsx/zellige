// Twin of custom_components/zellige/websocket/panels_dissociate.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';

/** Sends a panel back to the list of screens; it stays known. */
export function dissociatePanel(hass: Hass, panelId: string): Promise<null> {
  return call(hass, { type: 'zellige/panels/dissociate', panel_id: panelId });
}
