// Twin of custom_components/zellige/websocket/suggestions_subscribe.py. Administrators only.
import type { Size } from '../layout';

export const SUGGESTIONS_SUBSCRIBE = { type: 'zellige/suggestions/subscribe' } as const;

export type SuggestionKind = 'new_device' | 'unreachable' | 'gone';

/** A page of the screen and, on a grid, a place; on an adaptive screen, the end of the page. */
export interface SuggestionPlace {
  page: number;
  col?: number;
  row?: number;
}

/**
 * What the server found for a screen. It only proposes (FR-006, FR-050): the editor says the
 * words, and a gesture of the administrator is what changes a screen.
 */
export interface Suggestion {
  screen_id: string;
  kind: SuggestionKind;
  entity_id: string;
  /** `new_device`: when it arrived; `unreachable`: when the outage began; `gone`: `null`. */
  since: string | null;
  /** `new_device` only: the size to offer, those that fit, and the first place of the first. */
  size?: Size;
  sizes?: Size[];
  /** `null`: no place left, the window « page full » asks what to do. */
  place?: SuggestionPlace | null;
}

/** A suggestion set aside with « Ignorer » or « Garder », and when. */
export interface IgnoredSuggestion extends Suggestion {
  marked_at: string;
}

export interface SuggestionsEvent {
  suggestions: Suggestion[];
  ignored: IgnoredSuggestion[];
}
