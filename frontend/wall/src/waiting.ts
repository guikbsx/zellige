// The page of a panel that has no screen yet, or whose screen is being changed:
// the screens that exist, to touch one (FR-026).
import { html, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { iconBody } from '@zellige/shared/icons';
import type { Screen } from '@zellige/shared/layout';

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

export function choices(
  screens: Screen[],
  current: string | undefined,
  choose: (id: string) => void,
  label: string,
) {
  if (screens.length === 0) return nothing;
  return html`<div class="list" role="group" aria-label=${label}>
    ${repeat(
      screens,
      (screen) => screen.id,
      (screen) =>
        html`<button
          type="button"
          class=${screen.id === current ? 'choice current' : 'choice'}
          aria-current=${screen.id === current ? 'true' : nothing}
          @click=${() => choose(screen.id)}
        >
          <span class="label">${screen.name}</span>
          ${screen.id === current ? icon('ui-check') : icon('ui-chevron')}
        </button>`,
    )}
  </div>`;
}
