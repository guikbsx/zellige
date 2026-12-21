// What a device shows, on its tile and on its full screen: what was asked of it
// while the answer is on its way.
import { domainOf } from '@zellige/shared/domains';
import type { Hass, HassState, Localize } from '@zellige/shared/hass';
import { iconName } from '@zellige/shared/icons';
import type { Tile } from '@zellige/shared/layout';
import { text, type TextKey } from '@zellige/shared/strings';

import type { Commands, Status } from './commands';
import { templateFor } from './templates';
import { type Context, NOTHING, type View } from './templates/types';

const STATUS_TEXT: Record<Status, TextKey> = {
  sending: 'wall_sending',
  no_reply: 'wall_no_reply',
  failed: 'wall_failed',
};

export interface Shown {
  name: string;
  word: string;
  icon: string;
  unavailable: boolean;
  view: View;
  /** Nothing without a device that answers. */
  context?: Context;
}

export { NOTHING };

export function nameOf(hass: Hass, state: HassState): string {
  const written = hass.formatEntityName?.(state, [{ type: 'device' }, { type: 'entity' }], {
    separator: ' ',
  });
  const friendly = state.attributes.friendly_name as string | undefined;
  // As Home Assistant does for an entity without a name.
  return written || friendly || state.entity_id.split('.')[1]!.replace(/_/g, ' ');
}

interface Device {
  hass: Hass;
  tile: Tile;
  commands: Commands;
  level: number | undefined;
  localize: Localize | undefined;
  /** What the full screen asked for, and where the page is: for the sheets. */
  extra?: Pick<Context, 'data' | 'area' | 'cleans'>;
}

export function shownDevice({ hass, tile, commands, level, localize, extra }: Device): Shown {
  const entityId = tile.entity_id!;
  const domain = domainOf(entityId);
  const { state, status } = commands.view(entityId, hass.states?.[entityId]);
  const drawn = iconName(domain, state?.attributes.device_class as string);
  const name = tile.name || (state && nameOf(hass, state));
  const written = (key: TextKey) => text(localize, key);
  if (!state || state.state === 'unavailable') {
    return {
      name: name || written('wall_missing_device'),
      word: written('wall_unavailable'),
      icon: tile.icon ?? drawn,
      unavailable: true,
      view: NOTHING,
    };
  }
  const context: Context = { hass, entityId, state, level, text: written, ...extra };
  const view = templateFor(domain)(context);
  const word = status ? written(STATUS_TEXT[status]) : view.word;
  // Something is on its way: the word of a plain tile is no longer hidden.
  if (status && view.plain) view.plain = false;
  return {
    name: name!,
    word,
    icon: tile.icon ?? view.icon ?? drawn,
    unavailable: false,
    view,
    context,
  };
}
