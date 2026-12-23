// The way to the row of actions from under the preview (specs/006-home-screens, FR-041): the
// hint of the mockup, which is a button too, for the keys, a phone and an adaptive screen.
import { css } from 'lit';

import type { States } from '@zellige/shared/hass';
import type { Rooms, Screen } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import type { PlainKey } from '@zellige/shared/strings';

import { rowOf, targetsOf } from '../foundations';

/**
 * What the button says: a row with no capsule takes no room on the wall, and is to be added.
 * Where there is no row to touch in a preview (`touched` false), it says what it opens.
 */
export function rowLinkText(
  screen: Screen,
  rooms: Rooms | undefined,
  states: States | undefined,
  touched = true,
): PlainKey {
  const areas = roomsOf(screen);
  const reaches = (kind: 'lights') => targetsOf({ kind }, rooms, states, areas).length > 0;
  const shown = rowOf(screen.actions, reaches('lights')).some(
    (action) => targetsOf(action, rooms, states, areas).length > 0,
  );
  if (!shown) return 'editor_row_add_first';
  return touched ? 'editor_row_open' : 'editor_row_choose';
}

export const rowLinkStyles = css`
  .row-link {
    min-height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--ed-muted);
    font-size: 13px;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }
  .row-link:hover {
    color: var(--ed-text);
  }
`;
