// The full screen of a plug and of a strip of sockets (specs/008, FR-010): the
// switch in large, beside what the device measures.
import { html, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { flip } from '@zellige/shared/draw/templates/switch';
import { stateWord } from '@zellige/shared/draw/templates/types';
import { iconBody } from '@zellige/shared/icons';
import type { Sibling } from '@zellige/shared/websocket/device-get';

import { touch } from '../touch';
import { measured, type Host } from './pages';

/** The other sockets of the strip, those that are there, in the order of their numbers. */
export function socketsOf(host: Pick<Host, 'hass'>, siblings: Sibling[]): Sibling[] {
  return siblings
    .filter(({ entity_id, group }) => group === 'socket' && host.hass.states?.[entity_id])
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id, undefined, { numeric: true }));
}

function cards(host: Host, siblings: Sibling[], classes: string[]) {
  return classes
    .map((kind) =>
      siblings.find(
        ({ entity_id, group }) =>
          group === 'info' && host.hass.states?.[entity_id]?.attributes.device_class === kind,
      ),
    )
    .filter((found): found is Sibling => !!found)
    .map(({ entity_id, name }) => {
      const { value, unit } = measured(host.hass, host.hass.states![entity_id]!, host.text);
      return html`<div class="measure" role="group" aria-label=${name}>
        <span class="label">${name}</span>
        <span class=${value.length > 6 ? 'value long' : 'value'}
          >${value}${unit ? html`<small> ${unit}</small>` : nothing}</span
        >
      </div>`;
    });
}

/** A switch as it is, or as it was just asked to be. */
function seen({ hass, commands }: Host, id: string) {
  const state = commands.view(id, hass.states![id]).state!;
  return { state, on: state.state === 'on', gone: state.state === 'unavailable' };
}

function socket(host: Host, id: string, name: string, look: string, symbol?: string) {
  const { state, on, gone } = seen(host, id);
  return html`<button
    type="button"
    class=${on ? `${look} on` : look}
    aria-label=${symbol ? name : nothing}
    aria-pressed=${String(on)}
    .disabled=${gone}
    ${touch(() => ({ tap: () => host.send(flip(id, 'switch', !seen(host, id).on)) }))}
  >
    ${
      symbol
        ? html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(symbol))}</svg>`
        : html`<span class="label">${name}</span>`
    }<span class="now">${gone ? host.text('wall_unavailable') : stateWord(host.hass, state)}</span>
  </button>`;
}

export function plugPage(
  host: Host,
  self: { id: string; name: string; icon: string },
  siblings: Sibling[],
) {
  const others = socketsOf(host, siblings);
  if (!others.length) {
    const measures = cards(host, siblings, ['power', 'energy']);
    return html`<div class="plug">
      ${socket(host, self.id, self.name, 'big-switch', self.icon)}
      ${measures.length ? html`<div class="plug-measures">${measures}</div>` : nothing}
    </div>`;
  }
  const state = host.hass.states![self.id]!;
  const own = host.hass.formatEntityName?.(state, [{ type: 'entity' }]) || self.name;
  const measures = cards(host, siblings, ['power']);
  return html`<div class="strip">
    <div class="scroll">
      <div class="sockets">
        ${[{ entity_id: self.id, name: own }, ...others].map(({ entity_id, name }) =>
          socket(host, entity_id, name, 'socket'),
        )}
      </div>
    </div>
    ${measures.length ? html`<div class="strip-measure">${measures}</div>` : nothing}
  </div>`;
}

/** How many of the sockets are on, for the subtitle of the strip. */
export const socketsOn = (host: Host, self: string, siblings: Sibling[]) =>
  [self, ...socketsOf(host, siblings).map(({ entity_id }) => entity_id)].filter(
    (id) => seen(host, id).on,
  ).length;
