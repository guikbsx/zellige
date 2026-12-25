// The cameras and the images (docs/produit/domaines.md): no thumbnail in the
// grid, the tile says what the device is doing, and a touch shows the picture
// whole on its full screen.
import { domainOf } from '../../domains';
import type { HassState } from '../../hass';

import { stateWord, type Template, type View } from './types';

export const image: Template = ({ hass, state, text }) => {
  const recording = state.state === 'recording';
  const view: View = {
    word: stateWord(hass, state),
    active: recording || state.state === 'streaming',
    tap: 'sheet',
    circle: 'sheet',
    action: { label: text('wall_show'), icon: 'image' },
    sheet: true,
  };
  // What records fills the tile with the warning colour; what only streams lights its circle.
  if (recording) {
    view.danger = true;
    view.dot = true;
  } else {
    view.unlit = true;
  }
  return view;
};

/** How often a camera is asked for a new still, in milliseconds. */
export const REFRESH = 5000;

/** The address Home Assistant gives the picture, with something new to ask again. */
export function pictureUrl(state: HassState, now = Date.now()): string | undefined {
  const url = state.attributes.entity_picture;
  if (typeof url !== 'string' || !url) return undefined;
  // A camera changes all the time; an image when its state, the time it was made, changes.
  const stamp = domainOf(state.entity_id) === 'camera' ? now : state.state;
  return `${url}${url.includes('?') ? '&' : '?'}zellige=${encodeURIComponent(String(stamp))}`;
}
