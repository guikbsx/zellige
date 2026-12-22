// The device of a screen in Home Assistant (FR-053, tasks.md T188; research.md R21): where the
// button « Open the device » leads.
import type { Hass } from '@zellige/shared/hass';

/** The domain of the integration: a permanent name (contracts/names.md). */
const DOMAIN = 'zellige';

/** The page of Home Assistant that lists what Zellige set up, its devices among it. */
export const INTEGRATION_PATH = `/config/integrations/integration/${DOMAIN}`;

interface RegisteredDevice {
  id?: unknown;
  identifiers?: unknown;
}

const isOf = (device: RegisteredDevice, screenId: string) =>
  Array.isArray(device.identifiers) &&
  device.identifiers.some(
    (pair: unknown) => Array.isArray(pair) && pair[0] === DOMAIN && pair[1] === screenId,
  );

/**
 * The page of the device of a screen. Home Assistant knows the device by an identifier of its
 * own, so it is asked, when the button is pressed and not before: the list of devices of a house
 * is long. If it cannot be found, the page of the integration is the way to it.
 */
export async function devicePath(hass: Hass | undefined, screenId: string): Promise<string> {
  try {
    const devices = await hass?.callWS?.<RegisteredDevice[]>({
      type: 'config/device_registry/list',
    });
    const found = devices?.find((device) => isOf(device, screenId));
    if (typeof found?.id === 'string')
      return `/config/devices/device/${encodeURIComponent(found.id)}`;
  } catch {
    // The list is for the administrators of Home Assistant, which the editor is made for; still,
    // nothing here may keep the button from leading somewhere.
  }
  return INTEGRATION_PATH;
}
