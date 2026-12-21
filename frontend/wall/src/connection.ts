// The link to Home Assistant, as the wall shows it (FR-023): the last state,
// greyed, a card that says so with the time of the last state, and a button.
// The wall gets back by itself, from the next `hass` that says it is connected.
import { html, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Hass } from '@zellige/shared/hass';
import { iconBody } from '@zellige/shared/icons';
import type { TextKey } from '@zellige/shared/strings';

import { clockText } from './header';

export class Link {
  /** The time of the last state the wall knows, while the link is down. */
  lostAt: Date | undefined;

  /** True when this `hass` is the one that tells the link has just gone. */
  update(hass: Hass | undefined, now = new Date()): boolean {
    if (hass?.connected === false) {
      if (this.lostAt) return false;
      this.lostAt = now;
      return true;
    }
    this.lostAt = undefined;
    return false;
  }

  /** Asks Home Assistant's connection to try again now. */
  retry(hass: Hass | undefined) {
    // It is trying already; this only skips its wait. The call may fail while
    // Home Assistant is down, and that is not worth a word.
    void Promise.resolve(hass?.connection?.reconnect?.(true)).catch(() => {});
  }
}

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

export function lostCard(
  hass: Hass | undefined,
  link: Link,
  retrying: boolean,
  text: (key: TextKey) => string,
  retry: () => void,
) {
  if (!link.lostAt) return nothing;
  const last = text('wall_connection_last').replace('{time}', clockText(hass, link.lostAt));
  return html`<div class="lost" role="alert">
    <div class="card">
      <span class="badge">${icon('wifi-off')}</span>
      <strong>${text('wall_connection_lost')}</strong>
      <span>${last}</span>
      <span>${text('wall_connection_auto')}</span>
      <button type="button" class="retry" @click=${retry}>
        ${icon('ui-refresh')}${text(retrying ? 'wall_retrying' : 'wall_retry')}
      </button>
    </div>
  </div>`;
}
