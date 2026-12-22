// What the commands that write share: a failure Home Assistant reports is passed on
// as it is, with its `code` (`conflict`, `name_taken`...), for the caller to test.
import type { Hass } from '../hass';

/** Rejects at once without a connection: a write must never look as if it was made. */
export function call<T>(hass: Hass, message: Record<string, unknown>): Promise<T> {
  if (!hass.callWS) return Promise.reject(new Error('No connection to Home Assistant'));
  return hass.callWS<T>(message);
}
