// The picture of a camera or of an image, whole. A camera is asked again for a
// still every few seconds; the live stream is no business of a wall (FR-013).
import { domainOf } from '@zellige/shared/domains';

import { pictureUrl, REFRESH } from '@zellige/shared/draw/templates/image';
import type { Sheet } from '@zellige/shared/draw/templates/types';

export const imageSheet: Sheet = ({ entityId, state, text }) => {
  const url = pictureUrl(state);
  if (!url || state.state === 'unavailable') return { groups: [], help: [text('wall_no_picture')] };
  const name = (state.attributes.friendly_name as string | undefined) ?? entityId;
  return {
    groups: [],
    picture: { url, label: name, refresh: domainOf(entityId) === 'camera' ? REFRESH : 0 },
  };
};
