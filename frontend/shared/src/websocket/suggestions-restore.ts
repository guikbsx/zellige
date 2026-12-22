// Twin of custom_components/zellige/websocket/suggestions_restore.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';
import type { SuggestionName } from './suggestions-ignore';

/** Takes the mark off: the suggestion comes back if its situation still holds. */
export function restoreSuggestion(hass: Hass, one: SuggestionName): Promise<null> {
  return call(hass, {
    type: 'zellige/suggestions/restore',
    screen_id: one.screen_id,
    kind: one.kind,
    entity_id: one.entity_id,
  });
}
