// Twin of custom_components/zellige/websocket/panels_forget.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';

/** If the panel signals itself again, it is a new one with a new number. */
export function forgetPanel(hass: Hass, panelId: string): Promise<null> {
  return call(hass, { type: 'zellige/panels/forget', panel_id: panelId });
}
