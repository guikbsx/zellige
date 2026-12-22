// What the two choices of a device share (mockup ED-12): a window over the screen with a search,
// the devices that fit, each with « + », or « Already on Salon 1 » and « Show » when it is placed
// (FR-030), and long lists cut into pieces of 50. A device is added with the event the list of
// the room already sends, so that the screen puts it where it puts the others.
import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
} from 'lit';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import { nameOf } from '@zellige/shared/draw/shown';
import { domainOf } from '@zellige/shared/domains';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Tile } from '@zellige/shared/layout';
import { matches } from '@zellige/shared/search';
import { type PlainKey, sayer } from '@zellige/shared/strings';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import { iconStyles, iconSvg } from '../icon';
import { CHUNK, defaultIcon } from '../screen/devices';
import { domainWord } from '../screen/words';
import { editorStyles } from '../styles';
import { whereIs } from './refs';

/** A line of a choice: what it adds, what it is called, and the line under its name. */
export interface Candidate {
  ref: string;
  name: string;
  sub: string;
  icon: string;
}

export abstract class ZelligeEdPickList extends LitElement {
  static override properties: PropertyDeclarations = {
    hass: { attribute: false },
    localize: { attribute: false },
    catalog: { attribute: false },
    /** The tiles of each page of the screen, and what each page is called. */
    pages: { attribute: false },
    labels: { attribute: false },
    query: { state: true },
    limit: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(0, 0, 0, 0.4);
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: 12px;
        box-sizing: border-box;
        width: min(560px, 100%);
        height: min(640px, 100%);
        padding: 20px;
        border-radius: 16px;
        background: var(--ed-bg);
        color: var(--ed-text);
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      h2 {
        margin: 0;
        font-size: 18px;
      }
      .search {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
      }
      .search input {
        flex: 1;
        min-width: 0;
        min-height: 44px;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
      }
      .search input:focus-visible {
        outline: none;
      }
      .search:focus-within {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      ul {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 4px;
        min-height: 0;
        margin: 0;
        padding: 0;
        overflow-y: auto;
        list-style: none;
      }
      /* A name keeps room to be read: when the badge and the button do not fit beside it, they
         go to the next line, never a word in pieces. */
      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 8px;
        padding: 4px 4px 4px 8px;
        border-radius: 10px;
      }
      li:hover {
        background: var(--ed-surface);
      }
      .text {
        display: flex;
        flex: 1 1 9rem;
        flex-direction: column;
        min-width: 0;
      }
      .name,
      .sub {
        overflow-wrap: break-word;
      }
      .name {
        font-size: 14px;
        font-weight: 600;
      }
      .sub {
        color: var(--ed-muted);
        font-size: 12px;
      }
      .placed {
        flex: none;
        margin-left: auto;
        padding: 2px 8px;
        border-radius: 8px;
        background: var(--ed-line);
        font-size: 12px;
      }
      .plus,
      .show {
        flex: none;
        min-width: 44px;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .plus svg {
        margin: auto;
      }
      .more {
        align-self: flex-start;
      }
      .none {
        margin: 0;
        color: var(--ed-muted);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare catalog?: Catalog | undefined;

  declare pages?: Tile[][];

  declare labels?: string[];

  declare protected query: string;

  declare protected limit: number;

  readonly icons = new IconFollower(this);

  protected readonly text = sayer(() => this.localize);

  protected abstract readonly heading: PlainKey;

  protected abstract readonly searching: PlainKey;

  protected abstract readonly nothingFound: PlainKey;

  /** Everything the choice can add, in the order to show it; the search is applied after. */
  protected abstract candidates(catalog: Catalog): Candidate[];

  /** What to say when there is nothing to choose from at all. */
  protected empty(): PlainKey {
    return this.nothingFound;
  }

  constructor() {
    super();
    this.query = '';
    this.limit = CHUNK;
  }

  /** The tabs of a choice that has some, between the title and the search. */
  protected tabs(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** The line of a device of the catalog: its name, what it is, in which room. */
  protected entityLine(catalog: Catalog, entity: CatalogEntity): Candidate {
    const tile: Tile = {
      col: 0,
      row: 0,
      size: 'small',
      kind: 'entity',
      entity_id: entity.entity_id,
    };
    const word = domainWord(tile);
    const room = catalog.areas.find((area) => area.id === entity.area_id)?.name;
    const state = this.hass?.states?.[entity.entity_id];
    return {
      ref: entity.entity_id,
      name: state && this.hass ? nameOf(this.hass, state) : entity.name,
      sub: [word ? this.text(word) : domainOf(entity.entity_id), room].filter(Boolean).join(' · '),
      icon: defaultIcon(this.hass, tile),
    };
  }

  protected sorted(lines: Candidate[]): Candidate[] {
    return lines.sort((one, other) => one.name.localeCompare(other.name, this.hass?.language));
  }

  override firstUpdated() {
    this.renderRoot.querySelector<HTMLInputElement>('input')?.focus();
  }

  protected override render() {
    const { catalog } = this;
    const every = catalog ? this.candidates(catalog) : [];
    const found = every.filter((one) => matches(this.query, one.name, one.sub, one.ref));
    return html`<div
      class="box"
      role="dialog"
      aria-modal="true"
      aria-labelledby="title"
      @keydown=${(event: KeyboardEvent) => event.key === 'Escape' && this.close()}
    >
      <header>
        <h2 id="title">${this.text(this.heading)}</h2>
        <button class="btn close" type="button" @click=${() => this.close()}>
          ${this.text('wall_close')}
        </button>
      </header>
      ${this.tabs()}
      <label class="search">
        ${iconSvg('ui-search')}
        <input
          type="search"
          .value=${this.query}
          placeholder=${this.text(this.searching)}
          aria-label=${this.text(this.searching)}
          @input=${(event: Event) => {
            this.query = (event.target as HTMLInputElement).value;
            this.limit = CHUNK;
          }}
        />
      </label>
      <ul>
        ${found.slice(0, this.limit).map((one) => this.renderLine(one))}
      </ul>
      ${
        found.length > this.limit
          ? html`<button
              class="btn more"
              type="button"
              @click=${() => {
                this.limit += CHUNK;
              }}
            >
              ${this.text('editor_screen_more', {
                count: Math.min(CHUNK, found.length - this.limit),
              })}
            </button>`
          : nothing
      }
      ${
        !catalog
          ? html`<p class="none">${this.text('editor_common_loading')}</p>`
          : found.length === 0
            ? html`<p class="none">
                ${this.text(every.length === 0 ? this.empty() : this.nothingFound)}
              </p>`
            : nothing
      }
    </div>`;
  }

  private renderLine(one: Candidate) {
    const at = whereIs(this.pages ?? [], one.ref);
    return html`<li>
      ${iconSvg(one.icon)}
      <span class="text">
        <span class="name">${one.name}</span>
        <span class="sub">${one.sub}</span>
      </span>
      ${
        at
          ? html`<span class="placed">
                ${this.text('editor_pick_placed', { page: this.labels?.[at.page] ?? '' })}
              </span>
              <button
                class="show"
                type="button"
                aria-label=${this.text('editor_pick_show_named', { name: one.name })}
                @click=${() => {
                  this.ask('zellige-ed-pick', at);
                  this.close();
                }}
              >
                ${this.text('editor_pick_show')}
              </button>`
          : html`<button
              class="plus"
              type="button"
              aria-label=${this.text('editor_screen_add', { name: one.name })}
              @click=${() => this.ask('zellige-ed-add', { entityId: one.ref })}
            >
              ${iconSvg('ui-plus')}
            </button>`
      }
    </li>`;
  }

  private close() {
    this.ask('zellige-ed-picker-close', {});
  }

  private ask(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}
