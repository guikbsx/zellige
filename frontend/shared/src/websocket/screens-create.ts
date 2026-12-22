// Twin of custom_components/zellige/websocket/screens_create.py. Administrators only.
import type { Hass } from '../hass';
import type { NewScreen } from '../layout';
import { call } from './call';

export interface ScreensCreateResult {
  /** Drawn from the name by the server; it never changes. */
  id: string;
  rev: number;
}

/** Rejects with `name_taken` or `invalid_screen` (the message says where). */
export function createScreen(hass: Hass, screen: NewScreen): Promise<ScreensCreateResult> {
  return call(hass, { type: 'zellige/screens/create', screen });
}
