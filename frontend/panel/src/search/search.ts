// « Add a device », in the right column of an open screen and in the « Devices » of a phone, and
// the choice of an action of the row (specs/007-search-dashboards-motion, FR-001 to FR-017): a
// field, the button of the filters, their chips, a line of types, then what they find by room.
// The filters of « Add a device » live as long as the screen is open: `zellige-panel` keeps what
// is given to it here.
import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import { energyOf } from '@zellige/shared/energy/data';
import { offered } from '@zellige/shared/energy/tile';
import { WHAT_NAME } from '@zellige/shared/energy/words';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { EnergyWhat, Screen } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import { iconStyles, iconSvg } from '../icon';
import { ENERGY_REF, whereIs } from '../pickers/refs';
import { srStyles } from '../look';
import { CHUNK, moreText } from '../screen/devices';
import { domainWord } from '../screen/words';
import { editorStyles } from '../styles';
import {
  activeCount,
  buildLines,
  chips,
  clearFilters,
  type Filters,
  type Found,
  initialFilters,
  lacksScreenRooms,
  type Line,
  proposals,
  removeChip,
  search,
  takeProposal,
  withScreenRooms,
} from './filters';
import './panel';
import { renderEnergyLine, renderLine, type RowContext, rowStyles } from './rows';
import { Translated } from './translated';
import { chipName, domainPlural, type Naming } from './words';

/** What was checked for a screen: the page keeps it while the screen is open. */
export const FILTERS_KEPT = 'zellige-ed-filters';

/** The search as a choice among some entities only, for the row of actions (FR-015). */
export interface Choice {
  allowed: (entity: CatalogEntity) => boolean;
  /** Nothing more can be added. */
  full: boolean;
}

/** The lines a choice shows before « Show the next », to leave room to what is around it. */
const CHOICE_CHUNK = 8;

/** A house has hundreds of them: folded in their room until looked for (FR-030). */
const READINGS = ['sensor', 'binary_sensor'];

export interface KeptFilters {
  screenId: string;
  filters: Filters;
}

const funnel = html`<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
  <circle cx="15" cy="7" r="2" />
  <circle cx="9" cy="17" r="2" />
</svg>`;

export class ZelligeEdSearch extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    screen: { attribute: false },
    catalog: { attribute: false },
    page: { attribute: false },
    selected: { attribute: false },
    filters: { attribute: false },
    choice: { attribute: false },
    own: { state: true },
    panelOpen: { state: true },
    limit: { state: true },
    unfolded: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    srStyles,
    rowStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      h2 {
        margin: 0;
        font-size: 17px;
        font-weight: 700;
      }
      .where {
        margin: 2px 0 0;
        color: var(--ed-muted);
        font-size: 12px;
      }
      .bar {
        display: flex;
        gap: 8px;
      }
      .search {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 10px;
        min-width: 0;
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
      .filters {
        position: relative;
        flex: none;
        width: 46px;
        min-height: 46px;
        padding: 0;
        border: 1px solid var(--ed-line);
        border-radius: 12px;
        background: none;
        cursor: pointer;
      }
      .filters[aria-expanded='true'] {
        background: var(--ed-text);
        color: var(--ed-bg);
      }
      .number {
        position: absolute;
        top: -8px;
        right: -8px;
        min-width: 20px;
        height: 20px;
        border-radius: 10px;
        background: var(--ed-accent);
        color: var(--ed-on-accent);
        font-size: 12px;
        font-weight: 700;
        line-height: 20px;
      }
      .proposals {
        padding: 8px 12px;
        border-radius: 14px;
        background: var(--ed-surface);
      }
      .proposals h3 {
        margin: 0;
        color: var(--ed-muted);
        font-size: 12px;
        font-weight: 500;
      }
      .proposals button {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        text-align: left;
        cursor: pointer;
      }
      .proposals .kind {
        color: var(--ed-muted);
      }
      .proposals b {
        flex: 1;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
      .chip,
      .type {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 6px;
        min-height: 44px;
        padding: 0 16px;
        border: 1px solid var(--ed-line);
        border-radius: 999px;
        background: none;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .chip {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      .link {
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        color: var(--ed-muted);
        font-size: 14px;
        text-decoration: underline;
        cursor: pointer;
      }
      .types {
        display: flex;
        gap: 8px;
        overflow-x: auto;
        padding: 3px;
        margin: -3px;
      }
      .type[aria-pressed='true'] {
        border-color: var(--ed-text);
        background: var(--ed-text);
        color: var(--ed-bg);
      }
      .type .count {
        font-weight: 500;
      }
      section > h3 {
        margin: 6px 0;
        color: var(--ed-muted);
        font-size: 13px;
        font-weight: 600;
      }
      .none {
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
      .others {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 4px 12px;
        padding: 4px 14px;
        border-radius: 14px;
        background: var(--ed-surface);
        font-size: 14px;
      }
      .others button,
      .more {
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
      }
      .more {
        align-self: flex-start;
        color: var(--ed-muted);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare screen?: Screen;

  declare catalog?: Catalog | undefined;

  declare page?: number;

  /** The tile in front, if there is one. */
  declare selected?: { page: number; index: number } | undefined;

  /** What the page kept for this screen. */
  declare filters?: Filters | undefined;

  /** Absent for « Add a device ». */
  declare choice?: Choice | undefined;

  /** What was checked here; until then, the rooms of the screen. */
  declare private own: Filters | undefined;

  declare private panelOpen: boolean;

  declare private limit: number;

  /** The rooms whose sensors and detectors are shown. */
  declare private unfolded: string[];

  readonly icons = new IconFollower(this);

  private readonly translated = new Translated(this);

  private readonly text = sayer(() => this.localize);

  private built: { key: unknown[]; lines: Line[] } | undefined;

  private screenId: string | undefined;

  constructor() {
    super();
    this.panelOpen = false;
    this.limit = CHUNK;
    this.unfolded = [];
  }

  protected override willUpdate() {
    if (this.screen?.id !== this.screenId) {
      this.screenId = this.screen?.id;
      this.own = undefined;
      this.panelOpen = false;
      this.limit = this.chunk;
      this.unfolded = [];
    }
    this.translated.load(this.hass, this.catalog);
  }

  private get chunk() {
    return this.choice ? CHOICE_CHUNK : CHUNK;
  }

  private current(screen: Screen): Filters {
    return this.own ?? this.filters ?? this.loose(initialFilters(screen, this.catalog));
  }

  // A scene or a script often has no room: a choice for the rooms of a screen keeps them.
  private loose(filters: Filters): Filters {
    if (!this.choice || filters.rooms.length === 0 || filters.rooms.includes('')) return filters;
    return { ...filters, rooms: [...filters.rooms, ''] };
  }

  /** Built when the house, the screen or the page changes, not at every letter. */
  private linesOf(screen: Screen, catalog: Catalog | undefined): Line[] {
    const allowed = this.choice?.allowed;
    const key = [catalog, screen, this.page, this.hass?.states, this.localize, allowed];
    if (!this.built || key.some((one, at) => one !== this.built!.key[at])) {
      this.built = {
        key,
        lines: buildLines({
          hass: this.hass,
          catalog,
          screen,
          page: this.page ?? 0,
          now: Date.now(),
          ...(allowed ? { allowed } : {}),
          // Both words: « plug » and « switches » each find one.
          domainName: (domain) => {
            const word = domainWord({ entity_id: `${domain}.x`, kind: 'entity' } as never);
            return `${domainPlural(this.text, domain)} ${word ? this.text(word) : ''}`;
          },
        }),
      };
    }
    return this.built.lines;
  }

  protected override render() {
    const { screen } = this;
    if (!screen) return nothing;
    const catalog = this.catalog ? this.translated.apply(this.catalog) : undefined;
    const rooms = roomsOf(screen);
    // A choice is under a heading of its own.
    const title = this.choice ? nothing : html`<h2>${this.text('editor_screen_add_title')}</h2>`;
    if (!catalog) {
      return html`${title}
        <p class="none">${this.text('editor_common_loading')}</p>`;
    }
    const lines = this.linesOf(screen, catalog);
    const filters = this.current(screen);
    const found = search(lines, filters, {
      catalog,
      screen,
      language: this.hass?.language,
    });
    const naming: Naming = {
      text: this.text,
      catalog,
      lines,
      translated: this.translated,
    };
    const active = activeCount(filters, catalog, lines);
    const results = found.count + found.elsewhere.length;
    const checked = rooms.length > 0 && !lacksScreenRooms(filters, screen, catalog);
    return html`${
        this.choice
          ? nothing
          : html`<div>
              ${title}
              <p class="where">
                ${this.text(
                  !checked
                    ? 'editor_search_screen'
                    : rooms.length > 1
                      ? 'editor_search_screen_rooms'
                      : 'editor_search_screen_room',
                  { name: screen.name },
                )}
              </p>
            </div>`
      }
      <div class="bar">
        <label class="search">
          ${iconSvg('ui-search')}
          <input
            type="search"
            .value=${filters.query}
            placeholder=${
              found.total === 1
                ? this.text('editor_search_among_one')
                : this.text('editor_search_among_many', { count: found.total })
            }
            aria-label=${
              found.total === 1
                ? this.text('editor_search_among_one')
                : this.text('editor_search_among_many', { count: found.total })
            }
            @input=${(event: Event) =>
              this.set({ ...filters, query: (event.target as HTMLInputElement).value })}
            @keydown=${(event: KeyboardEvent) => {
              if (event.key !== 'Escape' || !filters.query) return;
              event.preventDefault();
              event.stopPropagation();
              this.set({ ...filters, query: '' });
            }}
          />
        </label>
        <button
          class="filters"
          type="button"
          aria-expanded=${this.panelOpen ? 'true' : 'false'}
          aria-label=${
            active
              ? this.text('editor_search_filters_active', { count: active })
              : this.text('editor_search_filters')
          }
          @click=${() => {
            this.panelOpen = !this.panelOpen;
          }}
        >
          ${funnel}${
            active ? html`<span class="number" aria-hidden="true">${active}</span>` : nothing
          }
        </button>
      </div>
      ${this.renderProposals(filters, naming)} ${this.renderChips(screen, filters, naming)}
      ${
        this.panelOpen
          ? html`<zellige-ed-filter-panel
              .localize=${this.localize}
              .catalog=${catalog}
              .lines=${lines}
              .filters=${filters}
              .translated=${this.translated}
              .results=${results}
              .without=${this.choice ? 'places' : undefined}
              @zellige-ed-filters-change=${(event: CustomEvent<Filters>) => this.set(event.detail)}
              @zellige-ed-filters-close=${() => this.closePanel()}
              @keydown=${(event: KeyboardEvent) => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                event.stopPropagation();
                this.closePanel();
              }}
            ></zellige-ed-filter-panel>`
          : html`${this.renderTypes(found, filters)} ${this.renderList(found, filters, naming)}`
      }
      <div class="sr" role="status" aria-live="polite">
        ${
          results === 1
            ? this.text('editor_search_results_one')
            : this.text('editor_search_results_many', { count: results })
        }
      </div>`;
  }

  private renderProposals(filters: Filters, naming: Naming) {
    const found = proposals(filters, naming.catalog, naming.lines as Line[], (domain) =>
      domainPlural(this.text, domain),
    );
    if (found.length === 0) return nothing;
    return html`<div class="proposals">
      <h3>${this.text('editor_search_filter_by')}</h3>
      ${found.map(
        (one) =>
          html`<button
            type="button"
            @click=${() => {
              this.set(takeProposal(filters, one, naming.catalog));
              this.focusOn('.search input');
            }}
          >
            <span class="kind">${this.text(`editor_search_kind_${one.kind}`)}</span>
            <b>${one.name}</b>
            ${iconSvg('ui-plus')}
          </button>`,
      )}
    </div>`;
  }

  private renderChips(screen: Screen, filters: Filters, naming: Naming) {
    const { catalog, lines } = naming;
    const on = chips(filters, catalog, lines);
    const lacks = lacksScreenRooms(filters, screen, catalog);
    if (on.length === 0 && !lacks) return nothing;
    return html`<div class="chips">
      ${repeat(
        on,
        (chip) => `${chip.field}:${chip.floor ?? chip.values[0]}`,
        (chip) => {
          const name = chipName(naming, chip);
          return html`<button
            class="chip"
            type="button"
            aria-label=${this.text('editor_search_remove_filter', { name })}
            @click=${() => {
              this.set(removeChip(filters, chip));
              this.focusOn('.filters');
            }}
          >
            ${name} ${iconSvg('ui-close')}
          </button>`;
        },
      )}
      ${
        on.length
          ? html`<button
              class="link clear"
              type="button"
              @click=${() => {
                this.set(clearFilters(filters));
                this.focusOn('.filters');
              }}
            >
              ${this.text('editor_search_clear')}
            </button>`
          : nothing
      }
      ${
        lacks
          ? html`<button
              class="link back-rooms"
              type="button"
              @click=${() => {
                this.set(this.loose(withScreenRooms(filters, screen, catalog)));
                this.focusOn('.filters');
              }}
            >
              ${this.text(
                roomsOf(screen).length > 1
                  ? 'editor_search_screen_rooms_back'
                  : 'editor_search_screen_room_back',
              )}
            </button>`
          : nothing
      }
    </div>`;
  }

  private renderTypes(found: Found, filters: Filters) {
    const types = [...found.types];
    // The one picked stays, to be taken off, even when nothing is left of it.
    if (filters.type && !types.some((one) => one.domain === filters.type)) {
      types.push({ domain: filters.type, count: 0 });
    }
    return html`<div class="types" role="group" aria-label=${this.text('editor_search_types')}>
      ${types.map(
        ({ domain, count }) =>
          html`<button
            class="type"
            type="button"
            data-type=${domain ?? ''}
            aria-pressed=${filters.type === domain ? 'true' : 'false'}
            @click=${() => this.set({ ...filters, type: domain })}
          >
            ${domain ? domainPlural(this.text, domain) : this.text('editor_search_all')}
            <span class="count">${count}</span>
          </button>`,
      )}
    </div>`;
  }

  /**
   * The tiles of the Energy dashboard of Home Assistant. It is asked for only by who unfolds
   * them or looks for them by name.
   */
  private renderEnergy(filters: Filters, context: RowContext) {
    const { hass, screen } = this;
    if (!hass || !screen || filters.type || filters.domains.length || filters.classes.length) {
      return nothing;
    }
    const query = filters.query.trim().toLocaleLowerCase();
    const title = this.text('editor_search_energy');
    const named = (what: EnergyWhat) => this.text(WHAT_NAME[what]);
    const matches = (what: EnergyWhat) =>
      `${title} ${named(what)}`.toLocaleLowerCase().includes(query);
    if (query && !(Object.keys(WHAT_NAME) as EnergyWhat[]).some(matches)) return nothing;
    const open = query !== '' || this.unfolded.indexOf(ENERGY_REF) >= 0;
    const energy = open ? energyOf(hass, () => this.requestUpdate()) : undefined;
    const pages = screen.pages.map((one) => one.tiles);
    const whats = energy ? offered(energy).filter(matches) : [];
    return html`<section aria-label=${title}>
      <button
        class="more energy"
        type="button"
        aria-expanded=${open ? 'true' : 'false'}
        @click=${() => {
          this.unfolded = open
            ? this.unfolded.filter((one) => one !== ENERGY_REF)
            : [...this.unfolded, ENERGY_REF];
        }}
      >
        ${title}
      </button>
      ${
        !open || energy === undefined
          ? nothing
          : energy
            ? html`<ul>
                ${whats.map((what) =>
                  renderEnergyLine(
                    context,
                    what,
                    named(what),
                    whereIs(pages, `${ENERGY_REF}${what}`),
                    this.page ?? 0,
                  ),
                )}
              </ul>`
            : html`<p class="none">${this.text('editor_search_energy_none')}</p>`
      }
    </section>`;
  }

  private renderList(found: Found, filters: Filters, naming: Naming): TemplateResult {
    const { catalog, lines } = naming;
    const roomName = (id: string) =>
      id ? catalog.areas.find((area) => area.id === id)?.name : this.text('editor_search_no_room');
    const context: RowContext = {
      hass: this.hass,
      text: this.text,
      room: roomName,
      pageName: (page) =>
        this.text('editor_screen_page_name', {
          name: this.screen?.name ?? '',
          number: page + 1,
        }),
      selected: this.selected,
      full: this.choice?.full ?? false,
      add: (entityId) => this.dispatch('zellige-ed-add', { entityId }),
      show: (at) => this.dispatch('zellige-ed-pick', at),
    };
    const nothingAtAll = found.count === 0 && found.elsewhere.length === 0 && found.others === 0;
    const inRooms = chips(filters, catalog, lines).filter((chip) => chip.field === 'rooms');

    let room = this.limit;
    const take = (all: Line[]) => {
      const shown = all.slice(0, room);
      room -= shown.length;
      return shown;
    };
    // Looked for by a word or by a kind, they are lines like the others.
    const folds =
      !filters.query.trim() && !filters.type && !filters.domains.length && !filters.classes.length;
    const folded = (line: Line) => folds && !line.at && READINGS.indexOf(line.domain) >= 0;
    let total = 0;
    const rows = (lines: Line[], elsewhere: boolean) =>
      html`<ul>
        ${repeat(
          lines,
          (line) => line.entityId,
          (line) => renderLine(context, line, elsewhere),
        )}
      </ul>`;
    const section = (label: string, id: string, all: Line[], elsewhere: boolean) => {
      const plain = all.filter((line) => !folded(line));
      const readings = all.filter(folded);
      const open = this.unfolded.indexOf(id) >= 0;
      total += plain.length + (open ? readings.length : 0);
      const shown = take(plain);
      // The fold comes after the last of the other lines of the room.
      const fold = readings.length > 0 && shown.length === plain.length;
      if (!fold && shown.length === 0) return nothing;
      return html`<section aria-label=${label}>
        <h3>${label} (${all.length})</h3>
        ${rows(shown, elsewhere)}
        ${
          fold
            ? html`<button
                  class="more readings"
                  type="button"
                  aria-expanded=${open ? 'true' : 'false'}
                  @click=${() => {
                    this.unfolded = open
                      ? this.unfolded.filter((one) => one !== id)
                      : [...this.unfolded, id];
                  }}
                >
                  ${this.text('editor_search_readings', { count: readings.length })}
                </button>
                ${open ? rows(take(readings), elsewhere) : nothing}`
            : nothing
        }
      </section>`;
    };

    return html`${
      nothingAtAll
        ? html`<p class="none empty">${this.text('editor_search_nothing')}</p>
            ${
              chips(filters, catalog, lines).length || filters.type
                ? html`<button
                    class="more"
                    type="button"
                    @click=${() => this.set(clearFilters(filters))}
                  >
                    ${this.text('editor_search_clear')}
                  </button>`
                : nothing
            }`
        : found.count === 0 && inRooms.length > 0
          ? html`<p class="none empty">
              ${this.text('editor_search_nothing_in', {
                rooms: inRooms.map((chip) => chipName(naming, chip)).join(', '),
              })}
            </p>`
          : found.count === 0
            ? html`<p class="none empty">${this.text('editor_search_nothing')}</p>`
            : nothing
    }
    ${
      // Looked for by name, the energy comes first; else it waits after the rooms.
      this.choice || !filters.query.trim() ? nothing : this.renderEnergy(filters, context)
    }
    ${found.groups.map((group) =>
      section(roomName(group.room) ?? group.room, group.room, group.lines, false),
    )}
    ${section(this.text('editor_search_elsewhere'), '*', found.elsewhere, true)}
    ${this.choice || filters.query.trim() ? nothing : this.renderEnergy(filters, context)}
    ${
      total > this.limit
        ? html`<button
            class="more next"
            type="button"
            @click=${() => {
              this.limit += this.chunk;
            }}
          >
            ${moreText(this.text, Math.min(this.chunk, total - this.limit))}
          </button>`
        : nothing
    }
    ${
      !filters.query.trim() && found.others > 0
        ? html`<div class="others">
            <span>
              ${
                found.others === 1
                  ? this.text('editor_search_others_one')
                  : this.text('editor_search_others_many', { count: found.others })
              }
            </span>
            <button
              class="show-all"
              type="button"
              @click=${() => this.set({ ...filters, rooms: [] })}
            >
              ${this.text('editor_search_show_all')}
            </button>
          </div>`
        : nothing
    }`;
  }

  private set(filters: Filters) {
    this.own = filters;
    this.limit = this.chunk;
    const screenId = this.screen?.id ?? '';
    this.dispatch(FILTERS_KEPT, { screenId, filters } satisfies KeptFilters);
  }

  private closePanel() {
    this.panelOpen = false;
    this.focusOn('.filters');
  }

  // Once drawn: what was touched may be gone.
  private focusOn(selector: string) {
    void this.updateComplete.then(() =>
      this.renderRoot.querySelector<HTMLElement>(selector)?.focus(),
    );
  }

  private dispatch(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-search')) {
  customElements.define('zellige-ed-search', ZelligeEdSearch);
}
