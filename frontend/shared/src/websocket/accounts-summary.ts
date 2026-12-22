// Twin of custom_components/zellige/websocket/accounts_summary.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';

export interface AccountsSummary {
  /** An active account without administrator rights, not of the system, exists. */
  has_non_admin: boolean;
}

export function getAccountsSummary(hass: Hass): Promise<AccountsSummary> {
  return call(hass, { type: 'zellige/accounts/summary' });
}
