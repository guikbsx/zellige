// A line icon of Zellige in the editor, drawn as the wall draws it (the drawing is the one of
// `iconBody`, in the style the installation chose). An element that uses it follows the icons
// of Home Assistant as they arrive with `new IconFollower(this)`.
import { css, html } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { iconBody } from '@zellige/shared/icons';

export const iconSvg = (name: string) =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true">${unsafeSVG(iconBody(name))}</svg>`;

/** What the drawing of an icon is given by the page that holds it. */
export const iconStyles = css`
  svg {
    flex: none;
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;
