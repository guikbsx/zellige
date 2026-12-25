// A line of the search (FR-011 to FR-013): its icon, its name, « New », its device, its state and
// what a touch does: add it, or show the tile it already has.
import { css, html, nothing, unsafeCSS, type TemplateResult } from 'lit';

import { WHAT_ICON } from '@zellige/shared/energy/words';
import type { Hass } from '@zellige/shared/hass';
import type { EnergyWhat } from '@zellige/shared/layout';
import { ENERGY_REF } from '../pickers/refs';
import type { Say } from '@zellige/shared/strings';
import { domainWord } from '../screen/words';

import { defaultIcon, isLit } from '../screen/devices';
import { iconSvg } from '../icon';
import { TOUCH_QUERY } from '../phone/layout';
import type { Line } from './filters';

/** Their state is the time they were last used, or whether they are running: it says nothing. */
const NO_STATE = new Set(['scene', 'script', 'button', 'input_button', 'image']);

export interface RowContext {
  hass: Hass | undefined;
  text: Say;
  /** The name of the room, under a line found outside the checked ones. */
  room: (id: string) => string | undefined;
  /** « Salon 2 ». */
  pageName: (page: number) => string;
  selected: { page: number; index: number } | undefined;
  /** Nothing more can be added: a row of actions holds eight. */
  full: boolean;
  add: (entityId: string) => void;
  show: (at: { page: number; index: number }) => void;
}

function stateOf(context: RowContext, line: Line, lit: boolean) {
  const { hass, text } = context;
  if (line.availability === 'unavailable') {
    return html`<span class="state off">${text('editor_search_state_unavailable')}</span>`;
  }
  const state = hass?.states?.[line.entityId];
  if (!state || NO_STATE.has(line.domain)) return nothing;
  const said = hass?.formatEntityState?.(state);
  return said ? html`<span class="state ${lit ? 'on' : ''}">${said}</span>` : nothing;
}

export function renderLine(context: RowContext, line: Line, elsewhere: boolean): TemplateResult {
  const { hass, text, selected } = context;
  const { at, place } = line;
  const tile = {
    col: 0,
    row: 0,
    size: 'small' as const,
    kind: 'entity' as const,
    entity_id: line.entityId,
  };
  const lit = isLit(hass, tile);
  const word = domainWord(tile);
  const sub = [
    elsewhere ? context.room(line.room) : undefined,
    line.entity.device_name ?? (word ? text(word) : undefined),
    place === 'here'
      ? text('editor_search_here')
      : place === 'elsewhere'
        ? text('editor_search_on_page', { page: context.pageName(at!.page) })
        : undefined,
  ]
    .filter(Boolean)
    .join(', ');
  const content = html`<span class="ico ${lit ? 'lit' : ''}"
      >${iconSvg(defaultIcon(hass, tile))}</span
    >
    <span class="text"
      ><span class="title"
        ><span class="name">${line.name}</span>${
          line.isNew ? html`<span class="badge">${text('editor_screen_new')}</span>` : nothing
        }</span
      ><span class="sub">${sub}</span></span
    >
    ${stateOf(context, line, lit)}`;
  const on = at !== undefined && selected?.page === at.page && selected.index === at.index;
  return html`<li class="${place}${on ? ' on' : ''}">
    ${
      place === 'here'
        ? html`<button
            class="row"
            type="button"
            aria-pressed=${on ? 'true' : 'false'}
            @click=${() => context.show(at!)}
          >
            ${content}<span class="done">${iconSvg('ui-check')}</span>
          </button>`
        : html`<div class="row">${content}</div>`
    }
    ${
      place === 'free'
        ? html`<button
            class="plus"
            type="button"
            aria-label=${text('editor_screen_add', { name: line.name })}
            ?disabled=${context.full}
            @click=${() => context.add(line.entityId)}
          >
            ${iconSvg('ui-plus')}
          </button>`
        : place === 'elsewhere'
          ? html`<button
              class="plus show"
              type="button"
              aria-label=${text('editor_search_show', { name: line.name })}
              @click=${() => context.show(at!)}
            >
              ${iconSvg('ui-chevron')}
            </button>`
          : nothing
    }
  </li>`;
}

/** A tile of energy that may be added: the same line, without a device behind it. */
export function renderEnergyLine(
  { text, selected, full, add, show, pageName }: RowContext,
  what: EnergyWhat,
  name: string,
  at: { page: number; index: number } | undefined,
  page: number,
): TemplateResult {
  const here = at?.page === page;
  const on = at !== undefined && selected?.page === at.page && selected.index === at.index;
  return html`<li class="${at ? (here ? 'here' : 'elsewhere') : 'free'}${on ? ' on' : ''}">
    <div class="row">
      <span class="ico">${iconSvg(WHAT_ICON[what])}</span>
      <span class="text"
        ><span class="title"><span class="name">${name}</span></span
        ><span class="sub"
          >${at ? (here ? text('editor_search_here') : text('editor_search_on_page', { page: pageName(at.page) })) : ''}</span
        ></span
      >
    </div>
    <button
      class=${at ? 'plus show' : 'plus'}
      type="button"
      aria-label=${at ? text('editor_search_show', { name }) : text('editor_screen_add', { name })}
      ?disabled=${!at && full}
      @click=${() => (at ? show(at) : add(`${ENERGY_REF}${what}`))}
    >
      ${iconSvg(at ? 'ui-chevron' : 'ui-plus')}
    </button>
  </li>`;
}

export const rowStyles = css`
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 56px;
    border-radius: 12px;
  }
  li.on {
    background: var(--ed-surface);
    box-shadow: inset 0 0 0 1px var(--ed-line);
  }
  li .row {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 12px;
    min-width: 0;
    min-height: 44px;
    padding: 4px 0;
    border: 0;
    border-radius: 12px;
    background: none;
    color: inherit;
    text-align: left;
  }
  li button.row {
    cursor: pointer;
  }
  .ico,
  .done {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--ed-surface);
  }
  .ico.lit {
    background: var(--ed-accent);
    color: var(--ed-on-accent);
  }
  /* Already on the page: quieter, without fading the text below what can be read. */
  li.here .name {
    color: var(--ed-muted);
  }
  li.here .ico {
    background: var(--ed-surface);
    color: var(--ed-muted);
  }
  .done {
    color: var(--ed-saved);
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 8px;
  }
  .name {
    overflow-wrap: anywhere;
    font-size: 15px;
    font-weight: 600;
  }
  .sub {
    display: block;
    overflow-wrap: anywhere;
    color: var(--ed-muted);
    font-size: 12px;
  }
  .badge {
    flex: none;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--ed-accent);
    color: var(--ed-on-accent);
    font-size: 11px;
    font-weight: 700;
  }
  .state {
    flex: none;
    max-width: 30%;
    overflow-wrap: anywhere;
    color: var(--ed-muted);
    font-size: 13px;
    text-align: right;
  }
  .state.on {
    color: var(--ed-text);
    font-weight: 700;
  }
  .state.off {
    color: var(--ed-danger);
  }
  .plus {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--ed-surface);
    cursor: pointer;
  }
  .plus:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  @media ${unsafeCSS(TOUCH_QUERY)} {
    .plus {
      width: 44px;
      min-height: 44px;
    }
  }
`;
