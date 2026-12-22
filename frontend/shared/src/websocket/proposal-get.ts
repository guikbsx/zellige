// Twin of custom_components/zellige/websocket/proposal_get.py. Administrators only.
import type { Hass } from '../hass';
import type { Format, NewScreen } from '../layout';
import { call } from './call';

/** What the editor writes a sentence for; the server sends no text. */
export type ReasonCode =
  | 'adjusted_often'
  | 'state_glance'
  | 'toggle_only'
  | 'domain_shape'
  | 'large_limit'
  | 'scene'
  | 'lights_off';

export interface Reason {
  /** An entity id, or `lights_off`. */
  ref: string;
  code: ReasonCode;
  /** The number the sentence is about (gestures in 30 days, lights); null when it has none. */
  count: number | null;
}

/** How much of the last 30 days the sizes come from. */
export type HistoryCoverage = 'complete' | 'partial' | 'none';

/**
 * A screen that does not exist yet, as `zellige/screens/create` takes it: the proposal
 * always has a room, and its own "Home" page is empty.
 */
export type ProposedScreen = NewScreen & {
  area_id: string;
  remind_lights: boolean;
  home: null;
};

export interface Proposal {
  screen: ProposedScreen;
  /** The level 1 devices that did not fit in five pages. */
  unplaced: string[];
  /** One per tile. */
  reasons: Reason[];
  history: HistoryCoverage;
  /** For "12 appareils, 2 pages". */
  summary: { devices: number; pages: number; by_domain: Record<string, number> };
}

/** The two answers that are errors: the room is gone, or it has no device. */
export type ProposalErrorCode = 'not_found' | 'empty_area';

/**
 * The screen a room would make in a format, from how its devices were used. Nothing is kept.
 * Rejects with `{ code }` of a `ProposalErrorCode` when there is no proposal.
 */
export function getProposal(
  hass: Hass,
  areaId: string,
  format: Format = 'square',
): Promise<Proposal> {
  const which = format === 'square' ? {} : { format };
  return call(hass, { type: 'zellige/proposal/get', area_id: areaId, ...which });
}
