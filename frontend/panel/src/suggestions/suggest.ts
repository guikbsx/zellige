// The suggestions of a screen (FR-049 to FR-052; specs/005-simplified-screens, FR-022 and
// FR-025): a card at the top of the right column that counts them, and the panel that lists them
// in its place, where one action only stands out. A suggestion only proposes: what it
// offers goes through the same gestures as any other change of the screen (an event the open
// screen answers), and « Ignorer » or « Garder » is written to the memory of the editor, never
// to a screen (FR-006). Nothing here commands a device.
import { css, html, LitElement, nothing } from 'lit';

import { ADAPTIVE_PLACES, formatOf, placesOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Screen, Size, Tile } from '@zellige/shared/layout';
import { usefulSizes } from '@zellige/shared/shapes';
import { sayer, type PlainKey, type ValuedKey } from '@zellige/shared/strings';
import { ignoreSuggestion } from '@zellige/shared/websocket/suggestions-ignore';
import { restoreSuggestion } from '@zellige/shared/websocket/suggestions-restore';
import type {
  Suggestion,
  SuggestionKind,
  SuggestionsEvent,
} from '@zellige/shared/websocket/suggestions-subscribe';

import { gridOf } from '../format';
import { iconStyles, iconSvg } from '../icon';
import { iconButtonStyles, srStyles } from '../look';
import { agoText } from '../panels/presence';
import { tileFor, whereIs } from '../pickers/refs';
import { firstFree, type Spot } from '../place';
import { go } from '../route';
import { tileName } from '../screen/devices';
import { tilesOf } from '../screen/edits';
import { sizeWord } from '../screen/words';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';

/** What the open screen is told to draw in dashes: the device looked at, in the size shown. */
export interface Aim {
  entityId: string;
  size: Size;
}

/** The suggestions that wait, for one screen or for all of them. */
export const waiting = (event: SuggestionsEvent | undefined, screenId?: string): Suggestion[] =>
  (event?.suggestions ?? []).filter((one) => !screenId || one.screen_id === screenId);

/**
 * The first free place of a size, from the first page: the server's answer on the stored copy.
 * On an adaptive screen, the end of the first page with room for it, which has no place.
 */
export function placeFor(screen: Screen, size: Size): { page: number; spot?: Spot } | undefined {
  const adaptive = formatOf(screen) === 'adaptive';
  for (let page = 0; page < screen.pages.length; page += 1) {
    const tiles = tilesOf(screen, page);
    if (adaptive) {
      if (placesOf([...tiles, { size }]) <= ADAPTIVE_PLACES) return { page };
      continue;
    }
    const spot = firstFree(gridOf(screen), tiles, size);
    if (spot) return { page, spot };
  }
  return undefined;
}

const TAGS: Record<SuggestionKind, PlainKey> = {
  new_device: 'editor_screen_new',
  unreachable: 'editor_suggest_tag_unreachable',
  gone: 'editor_suggest_tag_gone',
};

const keyOf = (one: Suggestion) => `${one.kind}:${one.entity_id}`;

// The card says how the count is made, as the mockup ED-3 does: « 1 new device, 1 unreachable ».
const KIND_COUNTS: Record<SuggestionKind, [one: ValuedKey, many: ValuedKey]> = {
  new_device: ['editor_suggest_banner_new_one', 'editor_suggest_banner_new_many'],
  unreachable: ['editor_suggest_banner_unreachable_one', 'editor_suggest_banner_unreachable_many'],
  gone: ['editor_suggest_banner_gone_one', 'editor_suggest_banner_gone_many'],
};

export class ZelligeEdSuggest extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    screen: { attribute: false },
    screenId: { attribute: false },
    banner: { attribute: false },
    sizes: { state: true },
    looked: { state: true },
    aside: { state: true },
    failed: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    css`
      :host {
        display: block;
      }
      .card {
        display: flex;
        align-items: center;
        gap: 12px;
        box-sizing: border-box;
        width: 100%;
        padding: 14px;
        border: 0;
        border-radius: 14px;
        background: var(--ed-surface);
        text-align: left;
        cursor: pointer;
      }
      .card .dot {
        flex: none;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--ed-accent);
      }
      .card .words {
        flex: 1;
        min-width: 0;
      }
      .card strong {
        display: block;
        font-size: 14px;
        font-weight: 600;
      }
      .card .detail {
        display: block;
        color: var(--ed-muted);
        font-size: 13px;
      }
      .card svg {
        color: var(--ed-muted);
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      h2 {
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }
      p {
        margin: 8px 0;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      article {
        display: grid;
        gap: 8px;
        margin-top: 10px;
        padding: 14px;
        border-radius: 14px;
        background: var(--ed-surface);
      }
      article p {
        margin: 0;
      }
      .name {
        font-weight: 600;
      }
      .tag {
        margin-left: 8px;
        padding: 2px 8px;
        border-radius: 8px;
        background: var(--ed-line);
        color: var(--ed-text);
        font-size: 12px;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .actions .btn {
        background: transparent;
      }
      .actions .btn.primary {
        background: var(--ed-accent);
      }
      .more {
        margin-top: 12px;
        padding: 0;
        border: 0;
        background: none;
        color: var(--ed-muted);
      }
      .aside {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 8px;
      }
      [role='alert'] {
        color: var(--ed-danger);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  /** The copy of the screen that is open: where a device would go is worked out on it. */
  declare screen?: Screen;

  declare screenId?: string;

  /** The banner, or the panel. */
  declare banner?: boolean;

  /** The size each new device is shown in, when it is not the one proposed. */
  declare private sizes: Record<string, Size>;

  /** The card that the pointer or the focus is on: its place is the one drawn. */
  declare private looked: string | undefined;

  declare private aside: boolean;

  declare private failed: boolean;

  // What the open screen was last told to draw, so that it hears only a change.
  private told: string | undefined;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.sizes = {};
    this.aside = false;
    this.failed = false;
  }

  private get live(): Suggestion[] {
    return waiting(this.state?.suggestions, this.screenId);
  }

  private get kept(): Suggestion[] {
    return (this.state?.suggestions?.ignored ?? []).filter(
      (one) => one.screen_id === this.screenId,
    );
  }

  protected override render() {
    return this.banner ? this.renderBanner() : this.renderPanel();
  }

  private renderBanner() {
    const count = this.live.length;
    if (!count) return nothing;
    const detail = (Object.keys(KIND_COUNTS) as SuggestionKind[])
      .map((kind) => ({ kind, count: this.live.filter((one) => one.kind === kind).length }))
      .filter((one) => one.count > 0)
      .map((one) => this.text(KIND_COUNTS[one.kind][one.count === 1 ? 0 : 1], { count: one.count }))
      .join(', ');
    return html`<button class="card" type="button" @click=${() => this.open('suggestions')}>
      <span class="dot" aria-hidden="true"></span>
      <span class="words">
        <strong>
          ${this.text(count === 1 ? 'editor_suggest_banner_one' : 'editor_suggest_banner_many', {
            count,
          })}
        </strong>
        <span class="detail">${detail}</span>
      </span>
      ${iconSvg('ui-chevron')}
    </button>`;
  }

  private renderPanel() {
    const { screen } = this;
    if (!screen) return nothing;
    const { live, kept } = this;
    const first = this.drawnCard();
    return html`<aside>
      <header>
        <h2>${this.text('editor_suggest_title')}</h2>
        <button
          class="icon-btn close"
          type="button"
          title=${this.text('editor_suggest_close')}
          @click=${() => this.open('screen')}
        >
          ${iconSvg('ui-close')}<span class="sr">${this.text('editor_suggest_close')}</span>
        </button>
      </header>
      ${
        live.length
          ? live.map((one) => this.renderCard(one, screen, first === keyOf(one)))
          : html`<p>${this.text('editor_suggest_none')}</p>`
      }
      ${kept.length ? this.renderKept(kept) : nothing}
      ${this.failed ? html`<p role="alert">${this.text('editor_panels_failed')}</p>` : nothing}
    </aside>`;
  }

  /** The card whose place is drawn: the one looked at, else the first new device. */
  private drawnCard(): string | undefined {
    const news = this.live.filter((one) => one.kind === 'new_device');
    const one = news.find((other) => keyOf(other) === this.looked) ?? news[0];
    return one && keyOf(one);
  }

  private renderCard(one: Suggestion, screen: Screen, forward: boolean) {
    const found = this.tileOf(screen, one.entity_id);
    const name = this.nameOf(one.entity_id, found?.tile);
    const page = this.pageName(screen, found?.page ?? 0);
    const actions: Array<[PlainKey, () => void, boolean?]> = [];
    let lines: string[];
    if (one.kind === 'new_device') {
      const size = this.sizeOf(one);
      const place = placeFor(screen, size);
      lines = [
        one.since ? this.text('editor_suggest_new_since', { ago: this.ago(one.since) }) : '',
        place
          ? this.text(place.spot ? 'editor_suggest_place' : 'editor_suggest_place_end', {
              size: this.text(sizeWord(size)).toLowerCase(),
              page: this.pageName(screen, place.page),
            })
          : this.text('editor_suggest_no_place'),
      ];
      // One action only stands out on the panel: adding the device whose place is drawn.
      actions.push(['editor_suggest_add', () => this.add(one, place?.page), forward]);
      if (this.shapesFor(one).length > 1)
        actions.push(['editor_suggest_size', () => this.cycle(one)]);
      actions.push(['editor_suggest_ignore', () => this.mark(ignoreSuggestion, one)]);
    } else {
      lines = [
        one.kind === 'gone'
          ? this.text('editor_suggest_gone', { page })
          : this.text('editor_suggest_unreachable', { ago: this.ago(one.since), page }),
      ];
      if (found) actions.push(['editor_suggest_remove', () => this.dropTile(one)]);
      actions.push(['editor_suggest_keep', () => this.mark(ignoreSuggestion, one)]);
    }
    return html`<article
      aria-label=${name}
      @pointerenter=${() => (this.looked = keyOf(one))}
      @focusin=${() => (this.looked = keyOf(one))}
    >
      <div>
        <span class="name">${name}</span><span class="tag">${this.text(TAGS[one.kind])}</span>
      </div>
      ${lines.filter(Boolean).map((line) => html`<p>${line}</p>`)}
      <div class="actions">
        ${actions.map(
          ([label, run, primary]) =>
            html`<button class="btn ${primary ? 'primary' : ''}" type="button" @click=${run}>
              ${this.text(label)}
            </button>`,
        )}
      </div>
    </article>`;
  }

  private renderKept(kept: Suggestion[]) {
    const count = kept.length;
    return html`<button
        class="btn more"
        type="button"
        aria-expanded=${this.aside ? 'true' : 'false'}
        @click=${() => (this.aside = !this.aside)}
      >
        ${this.text(count === 1 ? 'editor_suggest_ignored_one' : 'editor_suggest_ignored_many', {
          count,
        })}
      </button>
      ${
        this.aside
          ? kept.map(
              (one) =>
                html`<div class="aside">
                  <span
                    ><span class="name">${this.nameOf(one.entity_id)}</span
                    ><span class="tag">${this.text(TAGS[one.kind])}</span></span
                  >
                  <button
                    class="btn"
                    type="button"
                    @click=${() => this.mark(restoreSuggestion, one)}
                  >
                    ${this.text('editor_suggest_restore')}
                  </button>
                </div>`,
            )
          : nothing
      }`;
  }

  protected override updated() {
    if (this.banner || !this.screen) return;
    const drawn = this.drawnCard();
    const one = this.live.find((other) => keyOf(other) === drawn);
    const aim: Aim | undefined = one && { entityId: one.entity_id, size: this.sizeOf(one) };
    const signature = aim ? `${aim.entityId}:${aim.size}` : '';
    if (signature === this.told) return;
    this.told = signature;
    this.dispatchEvent(
      new CustomEvent('zellige-ed-suggest-aim', { detail: aim, bubbles: true, composed: true }),
    );
  }

  private open(view: 'screen' | 'suggestions') {
    go(this, { view, id: this.screenId ?? '' });
  }

  private sizeOf(one: Suggestion): Size {
    return this.sizes[keyOf(one)] ?? one.size ?? 'small';
  }

  /** The sizes the server offers for a new device that also serve it (FR-033). */
  private shapesFor(one: Suggestion): Size[] {
    const useful = usefulSizes(this.hass, one.entity_id);
    return (one.sizes ?? []).filter((size) => useful.includes(size));
  }

  private cycle(one: Suggestion) {
    const all = this.shapesFor(one);
    this.sizes = {
      ...this.sizes,
      [keyOf(one)]: all[(all.indexOf(this.sizeOf(one)) + 1) % all.length] ?? 'small',
    };
  }

  private tileOf(screen: Screen, entityId: string) {
    const at = whereIs(
      screen.pages.map((one) => one.tiles),
      entityId,
    );
    return at && { page: at.page, tile: tilesOf(screen, at.page)[at.index]! };
  }

  private nameOf(entityId: string, tile?: Tile) {
    return tileName(
      this.hass,
      tile ?? tileFor(entityId, 'small', { col: 0, row: 0 }),
      this.state?.catalog,
    );
  }

  private pageName(screen: Screen, page: number) {
    return this.text('editor_screen_page_name', { name: screen.name, number: page + 1 });
  }

  // The server's clock and the browser's differ by seconds at most: a count of days is safe.
  private ago(since: string | null) {
    const seconds = since ? (Date.now() - Date.parse(since)) / 1000 : 0;
    return agoText(Math.max(0, Math.round(seconds)), this.text);
  }

  private add(one: Suggestion, page: number | undefined) {
    this.dispatchEvent(
      new CustomEvent('zellige-ed-add', {
        detail: { entityId: one.entity_id, size: this.sizeOf(one), page },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private dropTile(one: Suggestion) {
    this.dispatchEvent(
      new CustomEvent('zellige-ed-suggest-remove', {
        detail: { entityId: one.entity_id },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private async mark(write: typeof ignoreSuggestion, one: Suggestion) {
    this.failed = false;
    try {
      await write(this.hass!, one);
    } catch {
      this.failed = true;
    }
  }
}

if (!customElements.get('zellige-ed-suggest')) {
  customElements.define('zellige-ed-suggest', ZelligeEdSuggest);
}
