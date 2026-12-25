// The way to the row of actions from under the preview (specs/006-home-screens, FR-041): the
// hint of the mockup, which is a button too, for the keys, a phone and an adaptive screen.
import { css } from 'lit';

import { capsulesOf } from '@zellige/shared/draw/row';
import type { Hass } from '@zellige/shared/hass';
import { roomsOf, type Rooms, type Screen } from '@zellige/shared/layout';
import type { PlainKey } from '@zellige/shared/strings';

/**
 * What the button says: a row with no capsule takes no room on the wall, and is to be added.
 * Where there is no row to touch in a preview (`touched` false), it says what it opens.
 */
export function rowLinkText(
  screen: Screen,
  rooms: Rooms | undefined,
  hass: Hass | undefined,
  touched = true,
): PlainKey {
  // Only whether the wall draws a capsule matters, not what it says.
  const row = { actions: screen.actions, areas: roomsOf(screen), place: '' };
  if (capsulesOf(hass, rooms, row, () => '').length === 0) return 'editor_row_add_first';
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
