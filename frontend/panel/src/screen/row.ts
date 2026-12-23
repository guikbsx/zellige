// The row of actions above the tiles (specs/006-home-screens, FR-001 to FR-005 and FR-041;
// mockup « Actions-editeur »): the actions chosen, in their order, with a grip to move each and a
// cross to take it off; under them, what goes with the rooms of the screen. It changes nothing
// itself: each gesture gives the whole row as it would be (`zellige-ed-row-set`).
import { css, html, LitElement, nothing } from 'lit';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Format, Rooms, RowAction } from '@zellige/shared/layout';
import { matches } from '@zellige/shared/search';
import { sayer } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { MAX_ACTIONS, rowOf, shownCount, targetsOf } from '../foundations';
import { iconStyles, iconSvg } from '../icon';
import { iconButtonStyles, srStyles } from '../look';
import { editorStyles } from '../styles';
import {
  actionIcon,
  actionKey,
  actionName,
  actionWord,
  offersOf,
  type RowInput,
} from './row-offers';

export const ROW_SET = 'zellige-ed-row-set';
export const ROW_CLOSE = 'zellige-ed-row-close';

/** More offers than this, and they are searched. */
const SEARCHED_FROM = 8;

/** The offers shown before « Show the next », so that a house full of scripts stays short. */
const CHUNK = 8;

/** The row moved: the action at `from` goes to `to`. */
export function moved(row: RowAction[], from: number, to: number): RowAction[] {
  const next = [...row];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export class ZelligeEdRow extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    catalog: { attribute: false },
    rooms: { attribute: false },
    areas: { attribute: false },
    actions: { attribute: false },
    format: { attribute: false },
    compact: { attribute: false },
    query: { state: true },
    limit: { state: true },
    dragging: { state: true },
    announcement: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      .head {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        font-size: 18px;
        font-weight: 700;
      }
      p {
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.4;
      }
      h3 {
        margin: 6px 0 0;
        color: var(--ed-muted);
        font-size: 13px;
        font-weight: 500;
      }
      ul {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        min-height: 48px;
      }
      .chosen li {
        padding: 4px 4px 4px 0;
        border: 2px solid transparent;
        border-radius: 16px;
        background: var(--ed-surface);
      }
      .chosen li.over {
        border-color: var(--ed-accent-edge);
      }
      .grip {
        cursor: grab;
        /* A finger on the grip moves the action, not the page. */
        touch-action: none;
        color: var(--ed-muted);
      }
      .text {
        flex: 1;
        min-width: 0;
      }
      .name {
        overflow-wrap: anywhere;
        font-size: 15px;
      }
      .chosen .name {
        display: block;
        font-weight: 600;
      }
      .sub {
        color: var(--ed-muted);
        font-size: 13px;
      }
      .note {
        display: block;
        color: var(--ed-notice-text);
        font-size: 12px;
      }
      li > svg {
        flex: none;
      }
      .offers .add {
        border-radius: 50%;
        background: var(--ed-surface);
      }
      .add:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }
      .more {
        align-self: flex-start;
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .search {
        box-sizing: border-box;
        width: 100%;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 12px;
        background: none;
        color: inherit;
        font: inherit;
        font-size: 14px;
      }
      summary {
        min-height: 44px;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
        line-height: 44px;
        cursor: pointer;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare catalog?: Catalog | undefined;

  declare rooms?: Rooms | undefined;

  /** The rooms of the screen: none, the whole house. */
  declare areas?: readonly string[];

  /** The row as it is written: `null` or absent, the one of its own accord. */
  declare actions?: RowAction[] | null | undefined;

  declare format?: Format;

  /** In the sheet of a phone, which has its own heading and way out. */
  declare compact?: boolean;

  declare private query: string;

  declare private limit: number;

  /** The action held by its grip, and where it would go. */
  declare private dragging: { from: number; to: number } | undefined;

  declare private announcement: string;

  /** The grip that gets the focus again once the row is drawn in its new order. */
  private refocus: number | undefined;

  readonly icons = new IconFollower(this);

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.query = '';
    this.limit = CHUNK;
    this.announcement = '';
  }

  private get row(): RowAction[] {
    const lights = targetsOf({ kind: 'lights' }, this.rooms, this.hass?.states, this.areas ?? []);
    return rowOf(this.actions, lights.length > 0);
  }

  private get input(): RowInput {
    return {
      hass: this.hass,
      catalog: this.catalog,
      rooms: this.rooms,
      areas: this.areas ?? [],
      row: this.row,
    };
  }

  protected override updated() {
    if (this.refocus === undefined) return;
    this.renderRoot.querySelectorAll<HTMLElement>('.grip')[this.refocus]?.focus();
    this.refocus = undefined;
  }

  protected override render() {
    const input = this.input;
    const square = (this.format ?? 'square') === 'square';
    return html`<div class="head">
        <h2>${this.text('editor_row_title')}</h2>
        ${
          this.compact
            ? nothing
            : html`<button
                class="icon-btn close"
                type="button"
                title=${this.text('wall_close')}
                @click=${() => this.fire(ROW_CLOSE, {})}
              >
                ${iconSvg('ui-close')}<span class="sr">${this.text('wall_close')}</span>
              </button>`
        }
      </div>
      <p>${this.text(square ? 'editor_row_limit_square' : 'editor_row_limit_wide')}</p>
      ${this.renderChosen(input)} ${this.renderOffers(input)}
      <div class="sr" role="status" aria-live="polite">${this.announcement}</div>`;
  }

  private renderChosen(input: RowInput) {
    const { row, areas } = input;
    if (row.length === 0) return html`<p class="none">${this.text('editor_row_none')}</p>`;
    // An action with nothing to act on has no capsule: it takes none of the places shown.
    let shown = 0;
    const most = shownCount(this.format ?? 'square');
    const notes = row.map((action) => {
      if (targetsOf(action, this.rooms, this.hass?.states, areas).length === 0) {
        return this.text('editor_row_idle');
      }
      shown += 1;
      return shown > most ? this.text('editor_row_not_shown') : '';
    });
    return html`<ul class="chosen" aria-label=${this.text('editor_row_chosen')}>
      ${row.map((action, at) => {
        const name = actionName(input, action, this.text);
        return html`<li class=${this.dragging?.to === at ? 'over' : ''}>
          <button
            class="icon-btn grip"
            type="button"
            aria-label=${this.text('editor_row_move', { name })}
            aria-keyshortcuts="ArrowUp ArrowDown"
            @keydown=${(event: KeyboardEvent) => this.onKey(event, at)}
            @pointerdown=${(event: PointerEvent) => this.grab(event, at)}
            @pointermove=${this.drag}
            @pointerup=${this.drop}
            @pointercancel=${this.lose}
          >
            ${iconSvg('ui-grip')}
          </button>
          ${iconSvg(actionIcon(this.hass, action))}
          <span class="text">
            <span class="name">${name}</span>
            <span class="sub">${this.text(actionWord(action, areas))}</span>
            ${notes[at] ? html`<span class="note">${notes[at]}</span>` : nothing}
          </span>
          <button
            class="icon-btn remove"
            type="button"
            aria-label=${this.text('editor_row_remove', { name })}
            @click=${() => this.set(row.filter((_, index) => index !== at))}
          >
            ${iconSvg('ui-close')}
          </button>
        </li>`;
      })}
    </ul>`;
  }

  private renderOffers(input: RowInput) {
    const found = offersOf(input);
    const { row, areas } = input;
    const full = row.length >= MAX_ACTIONS;
    const total = found.near.length + found.elsewhere.length;
    const query = total > SEARCHED_FROM ? this.query : '';
    const wanted = ({ action }: { action: RowAction }) =>
      matches(
        query,
        actionName(input, action, this.text),
        this.text(actionWord(action, areas)),
        action.entity_id,
      );
    const near = found.near.filter(wanted);
    const elsewhere = found.elsewhere.filter(wanted);
    // A search shows all it finds.
    const limit = query !== '' ? near.length : this.limit;
    const heading =
      areas.length === 0
        ? 'editor_row_offered_house'
        : areas.length === 1
          ? 'editor_row_offered_room'
          : 'editor_row_offered_rooms';
    return html`${full ? html`<p class="full">${this.text('editor_row_full')}</p>` : nothing}
    ${
      total > SEARCHED_FROM
        ? html`<input
            class="search"
            type="search"
            .value=${this.query}
            placeholder=${this.text('editor_row_search')}
            aria-label=${this.text('editor_row_search')}
            @input=${(event: Event) => (this.query = (event.target as HTMLInputElement).value)}
          />`
        : nothing
    }
    ${
      near.length > 0
        ? html`<h3>${this.text(heading)}</h3>
            ${this.renderList(input, near.slice(0, limit), 'near', full)}
            ${
              near.length > limit
                ? html`<button class="more" type="button" @click=${() => (this.limit += CHUNK)}>
                    ${this.text('editor_screen_more', {
                      count: Math.min(CHUNK, near.length - limit),
                    })}
                  </button>`
                : nothing
            }`
        : nothing
    }
    ${
      elsewhere.length > 0
        ? html`<details ?open=${query !== ''}>
            <summary>${this.text('editor_row_elsewhere')} (${elsewhere.length})</summary>
            ${this.renderList(input, elsewhere, 'elsewhere', full)}
          </details>`
        : nothing
    }`;
  }

  private renderList(
    input: RowInput,
    list: Array<{ action: RowAction }>,
    where: 'near' | 'elsewhere',
    full: boolean,
  ) {
    return html`<ul class="offers ${where}">
      ${list.map(({ action }) => {
        const name = actionName(input, action, this.text);
        return html`<li data-action=${actionKey(action)}>
          ${iconSvg(actionIcon(this.hass, action))}
          <span class="text">
            <span class="name">${name}</span>
            <span class="sub">· ${this.text(actionWord(action, input.areas))}</span>
          </span>
          <button
            class="icon-btn add"
            type="button"
            aria-label=${this.text('editor_screen_add', { name })}
            ?disabled=${full}
            @click=${() => this.set([...input.row, action])}
          >
            ${iconSvg('ui-plus')}
          </button>
        </li>`;
      })}
    </ul>`;
  }

  private set(actions: RowAction[]) {
    this.fire(ROW_SET, { actions });
  }

  private shift(from: number, to: number) {
    const { row } = this;
    const action = row[from];
    if (!action || to < 0 || to >= row.length || to === from) return;
    this.announcement = this.text('editor_order_moved', {
      name: actionName(this.input, action, this.text),
      position: to + 1,
      total: row.length,
    });
    this.set(moved(row, from, to));
  }

  private onKey(event: KeyboardEvent, at: number) {
    const way = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (way === 0) return;
    event.preventDefault();
    this.refocus = Math.min(Math.max(at + way, 0), this.row.length - 1);
    this.shift(at, at + way);
  }

  private grab(event: PointerEvent, from: number) {
    const grip = event.currentTarget as HTMLElement;
    try {
      grip.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is gone: the drag goes on without the capture.
    }
    this.dragging = { from, to: from };
  }

  private readonly drag = (event: PointerEvent) => {
    const { dragging } = this;
    if (!dragging) return;
    const lines = Array.from(this.renderRoot.querySelectorAll('.chosen li'));
    const under = lines.findIndex((line) => {
      const box = line.getBoundingClientRect();
      return event.clientY >= box.top && event.clientY <= box.bottom;
    });
    if (under >= 0 && under !== dragging.to) this.dragging = { ...dragging, to: under };
  };

  private readonly drop = () => {
    const { dragging } = this;
    this.dragging = undefined;
    if (dragging) this.shift(dragging.from, dragging.to);
  };

  private readonly lose = () => {
    this.dragging = undefined;
  };

  private fire(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-row')) {
  customElements.define('zellige-ed-row', ZelligeEdRow);
}
