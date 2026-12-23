// « Add a device », in the right column of an open screen (FR-023; specs/005-simplified-screens,
// FR-022): the devices of the room that are not placed yet, and folded under them those placed on
// another page. Those of the page in front are in the preview: a search finds them too. The
// search ignores capitals and accents, « New » marks what arrived in the last fourteen days, and
// long lists are cut into pieces of 50.
import { css, html, LitElement, nothing, type TemplateResult, unsafeCSS } from 'lit';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import { NOTHING_ON_ITS_WAY } from '@zellige/shared/draw/commands';
import { nameOf, shownDevice } from '@zellige/shared/draw/shown';
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { Hass, Localize } from '@zellige/shared/hass';
import { iconName } from '@zellige/shared/icons';
import type { Screen, Size, Tile } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import { matches } from '@zellige/shared/search';
import { type PlainKey, type Say, sayer } from '@zellige/shared/strings';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import { iconStyles, iconSvg } from '../icon';
import { srStyles } from '../look';
import { TOUCH_QUERY } from '../phone/layout';
import { placedEntities } from './edits';
import { editorStyles } from '../styles';
import { domainWord } from './words';

export const CHUNK = 50;
const DAY = 24 * 60 * 60 * 1000;
const NEW_FOR = 14 * DAY;

/** A line of the list: a tile that is on a page, or a device that is not placed yet. */
export interface Row {
  key: string;
  name: string;
  /** The icon the device is drawn with. */
  icon: string;
  word: PlainKey | undefined;
  size: Size | undefined;
  entityId: string | undefined;
  /** Where the tile is, when it is placed. */
  at: { page: number; index: number } | undefined;
  isNew: boolean;
  room: string | undefined;
}

export interface Listing {
  onPage: Row[];
  onOther: Row[];
  unplaced: Row[];
}

export interface ListingInput extends Names {
  screen: Screen;
  page: number;
  query: string;
  /** The time that « New » counts from. */
  now: number;
}

/** The name Home Assistant gives a device: what the wall shows when the tile has no name. */
export function homeAssistantName(hass: Hass | undefined, tile: Tile, catalog?: Catalog): string {
  const id = tile.entity_id ?? '';
  const state = hass?.states?.[id];
  if (state) return nameOf(hass!, state);
  return catalog?.entities.find((entity) => entity.entity_id === id)?.name ?? id;
}

export function tileName(hass: Hass | undefined, tile: Tile, catalog?: Catalog): string {
  return tile.name || homeAssistantName(hass, tile, catalog);
}

/**
 * The icon a tile is drawn with when it has none of its own: what the wall draws for it, state
 * included (a lock that is open is not the icon of a lock that is closed).
 */
export function defaultIcon(hass: Hass | undefined, tile: Tile): string {
  if (tile.kind === 'screen') return 'home';
  const id = tile.entity_id ?? '';
  if (!hass?.states?.[id]) return iconName(domainOf(id), undefined);
  const bare: Tile = { ...tile };
  delete bare.icon;
  const { icon } = shownDevice({
    hass,
    tile: bare,
    commands: NOTHING_ON_ITS_WAY,
    level: undefined,
    localize: undefined,
  });
  return icon;
}

/** Whether the wall lights the circle of this tile now: an action never is « on ». */
export function isLit(hass: Hass | undefined, tile: Tile): boolean {
  if (tile.kind !== 'entity' || !hass?.states?.[tile.entity_id ?? '']) return false;
  const { view } = shownDevice({
    hass,
    tile,
    commands: NOTHING_ON_ITS_WAY,
    level: undefined,
    localize: undefined,
  });
  return view.active && !view.go;
}

/** « Show 3 more », for a list cut short. */
export const moreText = (say: Say, count: number): string =>
  count === 1 ? say('editor_screen_more_one') : say('editor_screen_more', { count });

/** What it takes to say what a tile is called. */
export interface Names {
  hass: Hass | undefined;
  catalog: Catalog | undefined;
  /** The screens there are, for the name of the room that a tile leads to. */
  screens: Screen[];
  say: (key: PlainKey) => string;
}

/** The name a tile has in the editor: the one written on it, or the one its device has. */
export function labelOf(tile: Tile, { hass, catalog, screens }: Names): string {
  if (tile.kind === 'entity') return tileName(hass, tile, catalog);
  if (tile.name) return tile.name;
  return screens.find((other) => other.id === tile.screen_id)?.name ?? '';
}

const tileRow = (
  input: ListingInput,
  tile: Tile,
  page: number,
  index: number,
  roomOf: (id: string) => string | undefined,
): Row => {
  return {
    key: `${page}:${index}`,
    name: labelOf(tile, input),
    icon: tile.icon ?? defaultIcon(input.hass, tile),
    word: domainWord(tile),
    size: tile.size,
    entityId: tile.entity_id,
    at: { page, index },
    isNew: false,
    room: tile.entity_id ? roomOf(tile.entity_id) : undefined,
  };
};

export function listing(input: ListingInput): Listing {
  const { screen, page, catalog, query, now, hass } = input;
  const areas = new Map((catalog?.areas ?? []).map((area) => [area.id, area.name]));
  const byId = new Map((catalog?.entities ?? []).map((entity) => [entity.entity_id, entity]));
  const roomOf = (id: string) => {
    const area = byId.get(id)?.area_id;
    return area ? areas.get(area) : undefined;
  };
  const found = (row: Row) =>
    matches(query, row.name, row.word ? input.say(row.word) : '', row.entityId, row.room);

  const onPage: Row[] = [];
  const onOther: Row[] = [];
  screen.pages.forEach((one, at) => {
    one.tiles.forEach((tile, index) => {
      const row = tileRow(input, tile, at, index, roomOf);
      if (found(row)) (at === page ? onPage : onOther).push(row);
    });
  });

  const placed = placedEntities(screen);
  // The devices of the room of the screen: the others are found with « Devices from other rooms »,
  // which is the whole list of a screen that has no room.
  const inScope = (entity: CatalogEntity) =>
    entity.area_id !== null && roomsOf(screen).includes(entity.area_id);
  const unplaced = (catalog?.entities ?? [])
    .filter((entity) => !placed.has(entity.entity_id) && inScope(entity))
    .filter((entity) => domainOf(entity.entity_id) in DOMAINS)
    .map((entity): Row => {
      const tile: Tile = {
        col: 0,
        row: 0,
        size: 'small',
        kind: 'entity',
        entity_id: entity.entity_id,
      };
      const state = hass?.states?.[entity.entity_id];
      return {
        key: entity.entity_id,
        name: state && hass ? nameOf(hass, state) : entity.name,
        icon: defaultIcon(hass, tile),
        word: domainWord(tile),
        size: undefined,
        entityId: entity.entity_id,
        at: undefined,
        isNew: entity.added !== null && now - Date.parse(entity.added) < NEW_FOR,
        room: roomOf(entity.entity_id),
      };
    })
    .filter(found)
    .sort((one, other) => one.name.localeCompare(other.name, hass?.language));
  return { onPage, onOther, unplaced };
}

export class ZelligeEdDevices extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    screen: { attribute: false },
    catalog: { attribute: false },
    screens: { attribute: false },
    page: { attribute: false },
    selected: { attribute: false },
    query: { state: true },
    otherOpen: { state: true },
    limits: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    srStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
      }
      h2 {
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }
      .search {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 12px;
      }
      .search > svg {
        color: var(--ed-muted);
      }
      .search input {
        flex: 1;
        min-width: 0;
        min-height: 44px;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        font-size: 14px;
      }
      .search input:focus-visible {
        outline: none;
      }
      .search:focus-within {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .section > h3 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 6px 0 0;
        font-size: 13px;
        font-weight: 500;
        color: var(--ed-muted);
      }
      .section > h3 button {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 8px;
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        font-size: inherit;
        font-weight: inherit;
        color: inherit;
        cursor: pointer;
      }
      .section > h3 button svg {
        width: 16px;
        height: 16px;
        margin-left: auto;
      }
      .section > h3 button[aria-expanded='true'] svg {
        transform: rotate(90deg);
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 52px;
        border-radius: 10px;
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
        border-radius: 10px;
        background: none;
        text-align: left;
        cursor: pointer;
      }
      .row > svg {
        color: var(--ed-muted);
      }
      .name {
        display: block;
        overflow-wrap: anywhere;
        font-size: 15px;
      }
      .sub {
        display: block;
        overflow-wrap: anywhere;
        color: var(--ed-muted);
        font-size: 12px;
      }
      .text {
        flex: 1;
        min-width: 0;
      }
      .where,
      .badge {
        flex: none;
        color: var(--ed-muted);
        font-size: 12px;
      }
      .badge {
        padding: 2px 8px;
        border-radius: 8px;
        background: var(--ed-surface);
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
      @media ${unsafeCSS(TOUCH_QUERY)} {
        .plus {
          width: 44px;
          min-height: 44px;
        }
      }
      .more,
      .others {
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
      .picks {
        display: flex;
        flex-wrap: wrap;
        gap: 0 20px;
        margin-top: 4px;
      }
      .none {
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare screen?: Screen;

  declare catalog?: Catalog | undefined;

  /** Every screen of the installation. */
  declare screens?: Screen[];

  declare page?: number;

  /** The tile in front, if there is one. */
  declare selected?: { page: number; index: number } | undefined;

  declare private query: string;

  declare private otherOpen: boolean;

  declare private limits: Record<string, number>;

  readonly icons = new IconFollower(this);

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.query = '';
    this.otherOpen = false;
    this.limits = {};
  }

  protected override render() {
    const { screen } = this;
    if (!screen) return nothing;
    const found = listing({
      hass: this.hass,
      screen,
      page: this.page ?? 0,
      catalog: this.catalog,
      screens: this.screens ?? [],
      query: this.query,
      now: Date.now(),
      say: (key) => this.text(key),
    });
    const searching = this.query.trim() !== '';
    const total = found.onPage.length + found.onOther.length + found.unplaced.length;
    return html`<h2>${this.text('editor_screen_add_title')}</h2>
      <label class="search">
        ${iconSvg('ui-search')}
        <input
          type="search"
          .value=${this.query}
          placeholder=${this.text('editor_screen_search')}
          aria-label=${this.text('editor_screen_search')}
          @input=${(event: Event) => {
            this.query = (event.target as HTMLInputElement).value;
            this.limits = {};
          }}
        />
      </label>
      ${searching ? this.renderSection('on_page', 'editor_screen_on_page', found.onPage) : nothing}
      ${this.renderSection('unplaced', 'editor_screen_unplaced', found.unplaced)}
      ${
        !searching && roomsOf(screen).length > 0 && this.catalog && found.unplaced.length === 0
          ? html`<p class="none">
              ${this.text(
                roomsOf(screen).length > 1
                  ? 'editor_screen_all_placed_rooms'
                  : 'editor_screen_all_placed',
              )}
            </p>`
          : nothing
      }
      ${
        found.onOther.length
          ? this.renderSection('on_other', 'editor_screen_on_other', found.onOther)
          : nothing
      }
      ${
        searching && total === 0
          ? html`<p class="none">${this.text('editor_screen_search_none')}</p>`
          : nothing
      }
      ${
        roomsOf(screen).length === 0
          ? html`<p class="none">${this.text('editor_empty_list_hint')}</p>`
          : nothing
      }
      <div class="picks">
        ${(['scene', 'device'] as const).map(
          (kind) =>
            html`<button
              class="others"
              type="button"
              data-picker=${kind}
              @click=${() => this.dispatch('zellige-ed-picker', { kind })}
            >
              ${this.text(kind === 'scene' ? 'editor_scene_title' : 'editor_screen_other_rooms')}
            </button>`,
        )}
      </div>`;
  }

  // The list of the devices to add has the title of the panel: only the other two have one.
  private renderSection(id: string, title: PlainKey, rows: Row[]): TemplateResult | typeof nothing {
    const collapsible = id === 'on_other';
    // A search opens what it found, wherever it is.
    const open = !collapsible || this.otherOpen || this.query.trim() !== '';
    const limit = this.limits[id] ?? CHUNK;
    const shown = rows.slice(0, limit);
    return html`<section class="section" aria-label=${this.text(title)}>
      ${
        id === 'unplaced'
          ? nothing
          : html`<h3>
              ${
                collapsible
                  ? html`<button
                      type="button"
                      aria-expanded=${open ? 'true' : 'false'}
                      @click=${() => {
                        this.otherOpen = !this.otherOpen;
                      }}
                    >
                      ${this.text(title)} <span class="count">${rows.length}</span>
                      ${iconSvg('ui-chevron')}
                    </button>`
                  : html`${this.text(title)} <span class="count">${rows.length}</span>`
              }
            </h3>`
      }
      ${
        open
          ? html`<ul>
                ${shown.map((row) => this.renderRow(row))}
              </ul>
              ${
                rows.length > limit
                  ? html`<button
                      class="more"
                      type="button"
                      @click=${() => {
                        this.limits = { ...this.limits, [id]: limit + CHUNK };
                      }}
                    >
                      ${moreText(this.text, Math.min(CHUNK, rows.length - limit))}
                    </button>`
                  : nothing
              }`
          : nothing
      }
    </section>`;
  }

  private renderRow(row: Row) {
    const { at } = row;
    const on =
      at !== undefined && this.selected?.page === at.page && this.selected.index === at.index;
    // Where it is, for a tile of another page; a device to add is of the room of the screen.
    const where =
      at !== undefined && at.page !== (this.page ?? 0)
        ? this.text('editor_screen_page_name', {
            name: this.screen?.name ?? '',
            number: at.page + 1,
          })
        : '';
    // The names of the devices of several rooms need their room to be told apart (FR-011).
    const room = this.screen && roomsOf(this.screen).length > 1 ? row.room : undefined;
    const line = html`${iconSvg(row.icon)}
      <span class="text"
        ><span class="name">${row.name}</span>${
          room ? html`<span class="sub">${room}</span>` : nothing
        }</span
      >
      ${where ? html`<span class="where">${where}</span>` : nothing}
      ${row.isNew ? html`<span class="badge new">${this.text('editor_screen_new')}</span>` : nothing}`;
    return html`<li class=${on ? 'on' : ''}>
      ${
        at
          ? html`<button
              class="row"
              type="button"
              aria-pressed=${on ? 'true' : 'false'}
              @click=${() => this.dispatch('zellige-ed-pick', at)}
            >
              ${line}
            </button>`
          : html`<div class="row">${line}</div>`
      }
      ${
        row.entityId && !at
          ? html`<button
              class="plus"
              type="button"
              aria-label=${this.text('editor_screen_add', { name: row.name })}
              @click=${() => this.dispatch('zellige-ed-add', { entityId: row.entityId })}
            >
              ${iconSvg('ui-plus')}
            </button>`
          : nothing
      }
    </li>`;
  }

  private dispatch(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-devices')) {
  customElements.define('zellige-ed-devices', ZelligeEdDevices);
}
