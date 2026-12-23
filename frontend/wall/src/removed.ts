// What a panel shows once an administrator has deleted it (specs/006-home-screens, FR-050): it
// stays out until someone plugs it back on the spot.
import { html } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { iconBody } from '@zellige/shared/icons';
import type { Say } from '@zellige/shared/strings';

export const removedView = (text: Say, replug: () => void) =>
  html`<div class="removed">
    <span class="removed-icon"
      ><svg viewBox="0 0 24 24" aria-hidden="true">${unsafeSVG(iconBody('tablet'))}</svg></span
    >
    <h1>${text('wall_removed_title')}</h1>
    <p>${text('wall_removed_hint')}</p>
    <button type="button" class="replug" @click=${replug}>${text('wall_removed_replug')}</button>
  </div>`;
