// Twin of custom_components/zellige/websocket/layout_save.py. Administrators only.
import type { Hass } from '../hass';
import type { Layout } from '../layout';

export async function saveLayout(hass: Hass, layout: Layout): Promise<void> {
  await hass.callWS?.({ type: 'zellige/layout/save', layout });
}
