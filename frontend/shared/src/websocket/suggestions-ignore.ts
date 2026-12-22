// Twin of custom_components/zellige/websocket/suggestions_ignore.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';
import type { Suggestion } from './suggestions-subscribe';

/** What names a suggestion; the mark goes in the memory of the editor, never in a screen. */
export type SuggestionName = Pick<Suggestion, 'screen_id' | 'kind' | 'entity_id'>;

/** « Ignorer » and « Garder »: asking twice changes nothing. */
export function ignoreSuggestion(hass: Hass, one: SuggestionName): Promise<null> {
  return call(hass, {
    type: 'zellige/suggestions/ignore',
    screen_id: one.screen_id,
    kind: one.kind,
    entity_id: one.entity_id,
  });
}
