// Twin of custom_components/zellige/websocket/panels_forget.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';

/** @deprecated Since 0.4.0 the server deletes it, as `deletePanel` does. */
export function forgetPanel(hass: Hass, panelId: string): Promise<null> {
  return call(hass, { type: 'zellige/panels/forget', panel_id: panelId });
}
