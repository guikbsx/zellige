// The proposal of a room (US1, FR-016, FR-018, FR-019, FR-057; mockup ED-8): the pages as the
// wall would show them and what they hold; folded under them, one reason by tile and how the
// sizes were chosen (specs/005-simplified-screens). It shows a draft and writes nothing:
// « Validate » only asks the page that holds the draft to create it.
import { css, html, LitElement, nothing, svg, type TemplateResult } from 'lit';

import { geometryOf } from '@zellige/shared/draw/geometry';
import { windowsOf } from '@zellige/shared/draw/pages';
import { nameOf } from '@zellige/shared/draw/shown';
import { formatOf, placesOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, NewScreen, Rooms, Size, Tile } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import { type PlainKey, sayer } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import type { HistoryCoverage, Proposal } from '@zellige/shared/websocket/proposal-get';

import { gridOf } from '../format';
import '../preview';
import { editorStyles } from '../styles';
import { reasonText } from './reasons';
import { placedIn, placedWords } from './rooms';

export const VALIDATE = 'zellige-ed-proposal-validate';
export const CANCEL = 'zellige-ed-proposal-cancel';

/** The rows of « Why these sizes » before « See all ». */
const FIRST_ROWS = 5;

const CELLS: Record<Size, number> = { small: 1, medium: 2, tall: 2, large: 4 };

const SIZE_TEXT: Record<Size, PlainKey> = {
  large: 'editor_create_size_large',
  tall: 'editor_create_size_tall',
  medium: 'editor_create_size_medium',
  small: 'editor_create_size_small',
};

const SIZE_HINT: Record<Size, PlainKey> = {
  large: 'editor_create_size_large_hint',
  tall: 'editor_create_size_tall_hint',
  medium: 'editor_create_size_medium_hint',
  small: 'editor_create_size_small_hint',
};

const SIZES: Size[] = ['large', 'medium', 'small'];

const HISTORY: Record<HistoryCoverage, PlainKey> = {
  complete: 'editor_create_history_complete',
  partial: 'editor_create_history_partial',
  none: 'editor_create_history_none',
};

/** The size as a mockup draws it: a two by two grid, the cells it takes filled in. */
function glyph(size: Size): TemplateResult {
  const filled = CELLS[size];
  return html`<svg class="glyph" viewBox="0 0 22 22" width="22" height="22" aria-hidden="true">
    ${[0, 1, 2, 3].map((cell) => {
      const on = cell < filled;
      return svg`<rect
        x=${(cell % 2) * 12}
        y=${Math.floor(cell / 2) * 12}
        width="10"
        height="10"
        rx="2"
        fill="currentColor"
        opacity=${on ? 1 : 0.2}
        ?data-filled=${on}
      ></rect>`;
    })}
  </svg>`;
}

interface Row {
  ref: string;
  name: string;
  size: Size;
  sentence: string;
}

export class ZelligeEdProposal extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    rooms: { attribute: false },
    layout: { attribute: false },
    catalog: { attribute: false },
    proposal: { attribute: false },
    screen: { attribute: false },
    busy: { type: Boolean },
    failure: { attribute: false },
    plain: { attribute: false },
    all: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
        max-width: 960px;
        margin: 0 auto;
        padding: 8px 0 24px;
      }
      header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin-bottom: 20px;
      }
      .back {
        display: grid;
        width: 44px;
        height: 44px;
        place-items: center;
        border: 0;
        border-radius: 50%;
        background: none;
        cursor: pointer;
      }
      h1 {
        margin: 0;
        font-size: 28px;
        font-weight: 700;
      }
      .badge {
        padding: 2px 10px;
        border-radius: 999px;
        background: var(--ed-surface);
        color: var(--ed-muted);
        font-size: 13px;
        font-weight: 600;
      }
      .choices {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-left: auto;
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .failure {
        margin: 0 0 16px;
        padding: 10px 14px;
        border: 1px solid var(--ed-danger);
        border-radius: 10px;
        color: var(--ed-danger);
      }
      .summary {
        margin-bottom: 20px;
      }
      h2 {
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }
      p {
        margin: 4px 0 0;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      .unplaced {
        margin-bottom: 20px;
        padding: 12px 16px;
        border-radius: 12px;
        background: var(--ed-notice-bg);
      }
      .unplaced p {
        margin: 0;
        color: var(--ed-notice-text);
      }
      /* A page of its own size, not one stretched to the width of the window. */
      .pages {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 420px));
        justify-content: center;
        align-items: start;
        gap: 24px;
        margin-bottom: 24px;
      }
      figure {
        margin: 0;
      }
      /* A portrait page is not as wide as its column: it would be twice as high as the window. */
      figure.tall {
        justify-self: center;
        width: min(340px, 100%);
      }
      /* Framed, so that a dark page stands out of a dark editor. */
      zellige-ed-preview {
        --ed-frame-radius: 16px;
        border-radius: 16px;
        box-shadow: 0 0 0 1px var(--ed-line);
      }
      figcaption {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 8px;
        margin-top: 8px;
        font-size: 14px;
      }
      figcaption span {
        color: var(--ed-muted);
      }
      .why {
        padding: 0 16px;
        border-radius: 16px;
        background: var(--ed-surface);
      }
      .why summary {
        display: flex;
        align-items: center;
        min-height: 56px;
        cursor: pointer;
      }
      .why[open] {
        padding-bottom: 16px;
      }
      .how {
        margin-top: 20px;
      }
      dl {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 8px 12px;
        margin: 12px 0;
        font-size: 14px;
      }
      dt {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
      }
      dd {
        margin: 0;
        color: var(--ed-muted);
      }
      .glyph {
        flex: none;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 14px;
      }
      td {
        padding: 6px 8px 6px 0;
        border-top: 1px solid var(--ed-hairline);
        vertical-align: middle;
      }
      td:first-child {
        width: 28px;
      }
      td.size {
        white-space: nowrap;
        color: var(--ed-muted);
      }
      .more {
        margin-top: 8px;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare rooms?: Rooms;

  declare layout?: Layout;

  declare catalog?: Catalog;

  /** What the server proposed: the reasons, what did not fit, how good the history was. */
  declare proposal?: Proposal;

  /** The draft: the proposal with what was chosen, and later with what was retouched. */
  declare screen?: NewScreen;

  /** The creation is on its way. */
  declare busy: boolean;

  /** The text of what went wrong with the creation, when something did. */
  declare failure?: PlainKey | undefined;

  /** No « Touch up first »: the draft is not one the editor of the screen can take (lot 9). */
  declare plain?: boolean;

  declare private all: boolean;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.busy = false;
    this.all = false;
  }

  protected override render() {
    const { proposal, screen } = this;
    if (!proposal || !screen) return nothing;
    return html`<header>
        <button
          class="back"
          type="button"
          aria-label=${this.text('editor_common_back')}
          ?disabled=${this.busy}
          @click=${this.cancel}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
          >
            <path
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M15 5l-7 7 7 7"
            />
          </svg>
        </button>
        <h1>${screen.name}</h1>
        <span class="badge">${this.text('editor_create_proposal')}</span>
        <div class="choices">
          <button class="btn" type="button" ?disabled=${this.busy} @click=${this.cancel}>
            ${this.text('editor_create_cancel')}
          </button>
          ${this.renderTouchUp()}
          <button
            class="btn primary"
            type="button"
            ?disabled=${this.busy || this.hass?.connected === false}
            @click=${this.validate}
          >
            ${this.busy ? this.text('editor_common_saving') : this.text('editor_create_validate')}
          </button>
        </div>
      </header>
      ${
        this.failure
          ? html`<p class="failure" role="alert">${this.text(this.failure)}</p>`
          : nothing
      }
      ${this.renderSummary(proposal, screen)} ${this.renderUnplaced(proposal)}
      ${this.renderPages(screen)} ${this.renderWhy(proposal, screen)}`;
  }

  /** « Touch up first »: the draft goes to the editor of the screen, and comes back (lot 7). */
  protected renderTouchUp(): TemplateResult | typeof nothing {
    if (this.plain) return nothing;
    return html`<button
      class="btn"
      type="button"
      ?disabled=${this.busy}
      @click=${() =>
        this.dispatchEvent(
          new CustomEvent('zellige-ed-proposal-touch-up', { bubbles: true, composed: true }),
        )}
    >
      ${this.text('editor_screen_touch_up')}
    </button>`;
  }

  private renderSummary({ summary }: Proposal, screen: NewScreen) {
    const devices =
      summary.devices === 1
        ? this.text('editor_create_devices_one', { count: 1 })
        : this.text('editor_create_devices_many', { count: summary.devices });
    const pages =
      summary.pages === 1
        ? this.text('editor_list_pages_one', { count: 1 })
        : this.text('editor_list_pages_many', { count: summary.pages });
    const { catalog } = this;
    const area = roomsOf(screen)[0];
    const what = catalog && area ? placedWords(this.text, placedIn(catalog, area)).join(', ') : '';
    return html`<section class="summary">
      <h2>${devices}, ${pages}</h2>
      ${what ? html`<p>${this.text('editor_create_placed', { what })}</p>` : nothing}
    </section>`;
  }

  private renderHow({ history }: Proposal) {
    return html`<section class="how">
      <h2>${this.text('editor_create_sizes_title')}</h2>
      <dl>
        ${SIZES.map(
          (size) =>
            html`<dt>${glyph(size)} ${this.text(SIZE_TEXT[size])}</dt>
              <dd>${this.text(SIZE_HINT[size])}</dd>`,
        )}
      </dl>
      <p class="history">${this.text(HISTORY[history])}</p>
    </section>`;
  }

  private renderUnplaced({ unplaced }: Proposal) {
    if (unplaced.length === 0) return nothing;
    const names = unplaced.map((entityId) => this.nameOfRef(entityId)).join(', ');
    return html`<section class="unplaced">
      <p>
        ${
          unplaced.length === 1
            ? this.text('editor_create_unplaced_one', { count: 1, names })
            : this.text('editor_create_unplaced_many', { count: unplaced.length, names })
        }
      </p>
    </section>`;
  }

  // One figure by page the panel shows: an adaptive page may take several windows, at the size
  // of a small one, and its cells have no places to count.
  private renderPages(screen: NewScreen) {
    // The previews draw a screen that has an identifier: the draft has none until it is created.
    const drawn = { ...screen, id: 'proposal' };
    const adaptive = formatOf(screen) === 'adaptive';
    const { columns, rows } = gridOf(screen);
    const box = geometryOf(formatOf(screen));
    const tall = box.height > box.width;
    const shown = screen.pages.flatMap((page, index) =>
      windowsOf({ key: `${index}`, kind: 'screen', screen: drawn, ...page }, box).map(
        ({ tiles }, window) => ({ index, window, tiles }),
      ),
    );
    return html`<div class="pages">
      ${shown.map(
        ({ index, window, tiles }, at) =>
          html`<figure class=${tall ? 'tall' : ''}>
            <zellige-ed-preview
              .hass=${this.hass}
              .localize=${this.localize}
              .rooms=${this.rooms}
              .layout=${this.layout}
              .screen=${drawn}
              .index=${index}
              .windowAt=${window}
            ></zellige-ed-preview>
            <figcaption>
              <strong>${screen.name} ${at + 1}</strong>
              <span
                >${this.pageCaption(
                  tiles.length,
                  adaptive ? undefined : columns * rows - placesOf(tiles),
                )}</span
              >
            </figcaption>
          </figure>`,
      )}
    </div>`;
  }

  private pageCaption(tiles: number, free: number | undefined) {
    const count =
      tiles === 1
        ? this.text('editor_create_page_tiles_one', { count: 1 })
        : this.text('editor_create_page_tiles_many', { count: tiles });
    if (free === undefined) return count;
    if (free <= 0) return `${count}, ${this.text('editor_create_page_full')}`;
    const places =
      free === 1
        ? this.text('editor_create_page_free_one', { count: 1 })
        : this.text('editor_create_page_free_many', { count: free });
    return `${count}, ${places}`;
  }

  private rowsOf({ reasons }: Proposal, screen: NewScreen): Row[] {
    const tiles = screen.pages.flatMap((page) => page.tiles);
    const found: Row[] = [];
    for (const reason of reasons) {
      const tile: Tile | undefined = tiles.find((one) =>
        reason.ref === 'lights_off' ? one.kind === 'lights_off' : one.entity_id === reason.ref,
      );
      // A reason whose tile left the draft says nothing about it.
      if (!tile) continue;
      found.push({
        ref: reason.ref,
        name: this.nameOfRef(reason.ref),
        size: tile.size,
        sentence: reasonText(this.text, reason),
      });
    }
    return found;
  }

  private renderWhy(proposal: Proposal, screen: NewScreen) {
    const rows = this.rowsOf(proposal, screen);
    const shown = this.all ? rows : rows.slice(0, FIRST_ROWS);
    return html`<details class="why">
      <summary><h2>${this.text('editor_create_why_title')}</h2></summary>
      <table>
        <tbody>
          ${shown.map(
            (row) =>
              html`<tr>
                <td>${glyph(row.size)}</td>
                <td>${row.name}</td>
                <td class="size">${this.text(SIZE_TEXT[row.size])}</td>
                <td>${row.sentence}</td>
              </tr>`,
          )}
        </tbody>
      </table>
      ${
        rows.length > FIRST_ROWS
          ? html`<button class="btn more" type="button" @click=${() => (this.all = !this.all)}>
              ${
                this.all
                  ? this.text('editor_create_why_less')
                  : this.text('editor_create_why_all', { count: rows.length })
              }
            </button>`
          : nothing
      }
      ${this.renderHow(proposal)}
    </details>`;
  }

  /** What Home Assistant calls the device, else the registry, else the id. */
  private nameOfRef(ref: string): string {
    if (ref === 'lights_off') return this.text('wall_lights_off');
    const state = this.hass?.states?.[ref];
    if (this.hass && state) return nameOf(this.hass, state);
    const registered = this.catalog?.entities.find((entity) => entity.entity_id === ref)?.name;
    return registered || ref.split('.')[1]!.replace(/_/g, ' ');
  }

  private readonly cancel = () => {
    if (!this.busy) this.dispatchEvent(new CustomEvent(CANCEL));
  };

  private readonly validate = () => {
    if (!this.busy && this.hass?.connected !== false) this.dispatchEvent(new CustomEvent(VALIDATE));
  };
}

if (!customElements.get('zellige-ed-proposal')) {
  customElements.define('zellige-ed-proposal', ZelligeEdProposal);
}
