// The empty screen (US7, FR-013, FR-014; mockup ED-2): a name, a room if wanted, the format,
// the mode, and one page with nothing on it. The editor opens on it, and the devices are added from the list
// of the room, or from « Devices from other rooms » when there is no room.
import { fold } from '@zellige/shared/search';
import type { Format, Mode, NewScreen, Screen } from '@zellige/shared/layout';

import { blankDraft } from '../store/draft';

/** What the window asks for when « Create the screen » is touched. */
export interface Empty {
  name: string;
  areaId: string | null;
  mode: Mode;
  format: Format;
}

export const EMPTY = 'zellige-ed-new-empty';

export const emptyScreen = ({ name, areaId, mode, format }: Empty): NewScreen => ({
  ...blankDraft().screen,
  name: name.trim(),
  area_id: areaId,
  mode,
  // A square screen says none, as every screen made before the formats.
  ...(format === 'square' ? {} : { format }),
});

/** Whether a screen has this name: the server compares them without capitals or accents. */
export const nameTaken = (screens: Screen[], name: string): boolean =>
  screens.some((one) => fold(one.name.trim()) === fold(name.trim()));
