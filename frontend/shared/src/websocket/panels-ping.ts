// Twin of custom_components/zellige/websocket/panels_ping.py. Open to every connected account:
// the wall runs with an account that has no administrator rights.
import type { Hass } from '../hass';
import { call } from './call';

/**
 * Says that the panel `panelId` is there and shows `screenId` (or none: `null`). Rejects with
 * `not_loaded` while Zellige is not set up, and `limit_reached` when fifty panels are known.
 */
export function pingPanel(hass: Hass, panelId: string, screenId: string | null): Promise<null> {
  return call(hass, { type: 'zellige/panels/ping', panel_id: panelId, screen_id: screenId });
}
