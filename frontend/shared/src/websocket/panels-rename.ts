// Twin of custom_components/zellige/websocket/panels_rename.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';

/** `null` takes the name back: the panel is called « Panel N » again. One to 40 characters. */
export function renamePanel(hass: Hass, panelId: string, name: string | null): Promise<null> {
  return call(hass, { type: 'zellige/panels/rename', panel_id: panelId, name });
}
