// Twin of custom_components/zellige/websocket/panels_restore.py. Every account: the wall itself asks.
import type { Hass } from '../hass';
import { call } from './call';

/** « Le rebrancher »: a deleted panel comes back, with no screen. */
export function restorePanel(hass: Hass, panelId: string): Promise<null> {
  return call(hass, { type: 'zellige/panels/restore', panel_id: panelId });
}
