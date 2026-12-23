// The panel of the filters (FR-006, FR-007): it takes the place of the list, one section by filter,
// each choice with the number of lines it would give. It holds no filter itself: every touch gives
// the filters as they would be.
import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';

import type { Localize } from '@zellige/shared/hass';
import { fold } from '@zellige/shared/search';
import { sayer } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { iconStyles, iconSvg } from '../icon';
import { srStyles } from '../look';
import { editorStyles } from '../styles';
import { labelColor } from './colors';
import {
  choiceCounts,
  clearFilters,
  type Field,
  type Filters,
  floorState,
  type Line,
  roomSections,
  toggle,
  toggleFloor,
} from './filters';
import type { Translated } from './translated';
import { domainPlural, type Naming, SECTION_TITLES, valueName } from './words';

/** Past this, the devices are searched. */
const SEARCHED_FROM = 8;

/** The order the sections are listed in. */
const FIELDS: Field[] = [
  'rooms',
  'places',
  'domains',
  'classes',
  'devices',
  'integrations',
  'labels',
  'states',
];

/** Lists that may be long: a choice that would give nothing is left out. */
const LEFT_OUT = new Set<Field>(['domains', 'classes', 'devices', 'integrations']);

export class ZelligeEdFilterPanel extends LitElement {
  static override properties = {
    localize: { attribute: false },
    catalog: { attribute: false },
    lines: { attribute: false },
    filters: { attribute: false },
    translated: { attribute: false },
    results: { attribute: false },
    without: { attribute: false },
    open: { state: true },
    device: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    srStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
      }
      section {
        border-bottom: 1px solid var(--ed-hairline);
      }
      h3 {
        margin: 0;
        font-size: 15px;
      }
      h3 button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 52px;
        padding: 0;
        border: 0;
        background: none;
        font-weight: 700;
        text-align: left;
        cursor: pointer;
      }
      .summary {
        min-width: 0;
        overflow-wrap: anywhere;
        color: var(--ed-muted);
        font-size: 13px;
        font-weight: 500;
      }
      h3 button svg {
        margin-left: auto;
        color: var(--ed-muted);
      }
      h3 button[aria-expanded='true'] svg {
        transform: rotate(90deg);
      }
      ul {
        margin: 0;
        padding: 0 0 8px;
        list-style: none;
      }
      label {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 44px;
        cursor: pointer;
      }
      .room label {
        padding-left: 28px;
      }
      .floor {
        font-weight: 700;
      }
      .floorless {
        display: flex;
        align-items: center;
        min-height: 44px;
      }
      input[type='checkbox'] {
        flex: none;
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--ed-accent-edge);
      }
      input:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .name {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .count {
        color: var(--ed-muted);
        font-size: 13px;
      }
      label.none {
        color: var(--ed-muted);
        cursor: default;
      }
      .dot {
        flex: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
      }
      .find {
        box-sizing: border-box;
        width: 100%;
        min-height: 44px;
        margin-bottom: 4px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 12px;
        background: none;
        color: inherit;
        font: inherit;
      }
      .foot {
        position: sticky;
        bottom: calc(var(--ed-bar-h, 0px) + env(safe-area-inset-bottom));
        display: flex;
        gap: 10px;
        padding: 12px 0;
        background: var(--ed-bg);
      }
      .foot .btn {
        min-height: 48px;
      }
      .foot .primary {
        flex: 1;
      }
    `,
  ];

  declare localize?: Localize;

  declare catalog?: Catalog;

  declare lines?: Line[];

  declare filters?: Filters;

  declare translated?: Translated;

  /** How many lines the list would show: what the button says. */
  declare results?: number;

  /** A filter that means nothing where the search is used. */
  declare without?: Field | undefined;

  declare private open: Set<Field>;

  declare private device: string;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.open = new Set(['rooms']);
    this.device = '';
  }

  protected override render() {
    const { catalog, filters, lines, translated } = this;
    if (!catalog || !filters || !lines || !translated) return nothing;
    const naming: Naming = { text: this.text, catalog, lines, translated };
    const results = this.results ?? 0;
    return html`${FIELDS.filter((field) => field !== this.without).map((field) =>
        this.renderSection(naming, filters, field),
      )}
      <div class="foot">
        <button class="btn reset" type="button" @click=${() => this.change(clearFilters(filters))}>
          ${this.text('editor_search_reset')}
        </button>
        <button class="btn primary show-results" type="button" @click=${() => this.close()}>
          ${
            results === 1
              ? this.text('editor_search_show_results_one')
              : this.text('editor_search_show_results_many', { count: results })
          }
        </button>
      </div>`;
  }

  private renderSection(naming: Naming, filters: Filters, field: Field) {
    const counts = choiceCounts(naming.lines, filters, naming.catalog, field);
    const checked = filters[field] as string[];
    let values = [...counts.keys()];
    if (LEFT_OUT.has(field)) {
      values = values.filter((value) => counts.get(value)! > 0 || checked.includes(value));
    }
    // Nothing to choose from: no section.
    if (values.length === 0) return nothing;
    const open = this.open.has(field);
    const summary = checked.map((value) => valueName(naming, field, value)).join(', ');
    return html`<section data-field=${field}>
      <h3>
        <button
          type="button"
          aria-expanded=${open ? 'true' : 'false'}
          @click=${() => this.unfold(field)}
        >
          ${this.text(SECTION_TITLES[field])}
          <span class="summary">${summary}</span>
          ${iconSvg('ui-chevron')}
        </button>
      </h3>
      ${open ? this.renderChoices(naming, filters, field, values, counts) : nothing}
    </section>`;
  }

  private renderChoices(
    naming: Naming,
    filters: Filters,
    field: Field,
    values: string[],
    counts: Map<string, number>,
  ) {
    if (field === 'rooms') return this.renderRooms(naming, filters, counts);
    const named = values.map((value) => ({ value, name: valueName(naming, field, value) }));
    if (field === 'classes' || field === 'devices') {
      named.sort((one, other) => one.name.localeCompare(other.name));
    }
    if (field === 'domains') {
      named.sort((one, other) =>
        domainPlural(this.text, one.value).localeCompare(domainPlural(this.text, other.value)),
      );
    }
    const searched = field === 'devices' && named.length > SEARCHED_FROM;
    const query = searched ? fold(this.device.trim()) : '';
    return html`${
        searched
          ? html`<input
              class="find"
              type="search"
              .value=${this.device}
              placeholder=${this.text('editor_search_find_device')}
              aria-label=${this.text('editor_search_find_device')}
              @input=${(event: Event) => {
                this.device = (event.target as HTMLInputElement).value;
              }}
            />`
          : nothing
      }
      <ul>
        ${repeat(
          named.filter((one) => fold(one.name).includes(query)),
          (one) => one.value,
          (one) => {
            const color =
              field === 'labels'
                ? labelColor(
                    naming.catalog.labels.find((label) => label.id === one.value)?.color ?? null,
                  )
                : undefined;
            return html`<li>
              ${this.renderChoice(
                one.value,
                one.name,
                counts.get(one.value)!,
                (filters[field] as string[]).includes(one.value),
                () => this.change(toggle(filters, field, one.value)),
                color,
              )}
            </li>`;
          },
        )}
      </ul>`;
  }

  private renderRooms(naming: Naming, filters: Filters, counts: Map<string, number>) {
    const sections = roomSections(naming.catalog);
    // In a house with floors, the rooms without one say so: they are not of the floor above.
    const floored = sections.some(({ floor }) => floor);
    const room = (id: string) =>
      this.renderChoice(
        id,
        valueName(naming, 'rooms', id),
        counts.get(id) ?? 0,
        filters.rooms.includes(id),
        () => this.change(toggle(filters, 'rooms', id)),
      );
    return html`<ul>
      ${sections.map(({ floor, rooms }) => {
        const list = rooms.map(
          (one) => html`<li class=${floored ? 'room' : ''}>${room(one.id)}</li>`,
        );
        if (!floor) {
          return floored
            ? [html`<li class="floor floorless">${this.text('editor_search_no_floor')}</li>`, list]
            : list;
        }
        const count = rooms.reduce((sum, one) => sum + (counts.get(one.id) ?? 0), 0);
        const state = floorState(filters, rooms);
        return html`<li class="floor">
            ${this.renderChoice(
              floor.id,
              floor.name,
              count,
              state === 'all',
              () => this.change(toggleFloor(filters, rooms)),
              undefined,
              state === 'some',
            )}
          </li>
          ${list}`;
      })}
      <li>${room('')}</li>
    </ul>`;
  }

  private renderChoice(
    value: string,
    name: string,
    count: number,
    checked: boolean,
    change: () => void,
    color?: string,
    some = false,
  ): TemplateResult {
    // Nothing would come of it, and there is nothing to take off.
    const none = count === 0 && !checked && !some;
    return html`<label class=${none ? 'none' : ''}>
      <input
        type="checkbox"
        data-value=${value}
        .checked=${checked}
        .indeterminate=${some}
        ?disabled=${none}
        @change=${change}
      />
      ${color ? html`<span class="dot" style="background:${color}"></span>` : nothing}
      <span class="name">${name}</span>
      <span class="count">${count}</span>
    </label>`;
  }

  private unfold(field: Field) {
    const open = new Set(this.open);
    if (!open.delete(field)) open.add(field);
    this.open = open;
  }

  private change(filters: Filters) {
    this.dispatchEvent(new CustomEvent('zellige-ed-filters-change', { detail: filters }));
  }

  private close() {
    this.dispatchEvent(new CustomEvent('zellige-ed-filters-close'));
  }
}

if (!customElements.get('zellige-ed-filter-panel')) {
  customElements.define('zellige-ed-filter-panel', ZelligeEdFilterPanel);
}
