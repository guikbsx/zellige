// The pages of the open screen as tabs, and what is done with them (FR-036; mockups ED-3, ED-9):
// choose one, add one (five at most), take one off (asking first when it has tiles, never the
// last), change their order by dragging a tab or with Shift and the arrows, and the tab
// « Maison » after them. It changes nothing itself: each gesture goes up as an event.
import { css, html, LitElement, nothing, unsafeCSS } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { DragGesture, type DragHandlers } from '../drag';
import { iconSvg } from '../icon';
import { MAX_PAGES } from '../place';
import { TOUCH_QUERY } from '../phone/layout';
import { editorStyles } from '../styles';
import './pages/confirm';

export class ZelligeEdTabs extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** What each page is called. */
    labels: { attribute: false },
    page: { attribute: false },
    /** The page that a tile being dragged is over. */
    hot: { attribute: false },
    /** How many tiles each page has. */
    counts: { attribute: false },
    /** The tab « Maison » is there, and whether it is the one in front. */
    home: { attribute: false },
    homeActive: { attribute: false },
    asking: { state: true },
    over: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      .bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      button {
        min-height: 44px;
        padding: 0 16px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      button.hot {
        outline: 3px solid var(--ed-accent-edge);
        outline-offset: 2px;
      }
      button[aria-selected='true'] {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      .delete {
        color: var(--ed-danger);
      }
      .shift {
        display: none;
        gap: 6px;
      }
      .shift svg {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .flip {
        display: inline-flex;
        transform: scaleX(-1);
      }
      @media ${unsafeCSS(TOUCH_QUERY)} {
        .shift {
          display: inline-flex;
        }
      }
      .why {
        flex-basis: 100%;
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
      }
    `,
  ];

  declare localize?: Localize;

  declare labels?: string[];

  declare page?: number;

  declare hot?: number | undefined;

  declare counts?: number[];

  declare home?: boolean;

  declare homeActive?: boolean;

  /** The page that the question « Delete it? » is about. */
  declare private asking: number | undefined;

  /** The tab that a tab dragged by the pointer is over. */
  declare private over: number | undefined;

  private readonly text = sayer(() => this.localize);

  private gesture: DragGesture | undefined;

  private host: HTMLElement | undefined;

  /** The tab that gets the focus again once the pages are drawn in their new order. */
  private refocus: number | undefined;

  private from = -1;

  private readonly handlers: DragHandlers = {
    grab: (target) => {
      const tab = (target as Element | null)?.closest?.<HTMLElement>('button[data-page]');
      return tab ? Number(tab.dataset['page']) : undefined;
    },
    start: (index) => {
      this.from = index;
    },
    move: (at) => {
      this.over = this.pageAt(at.x, at.y);
    },
    drop: (at) => {
      const to = this.pageAt(at.x, at.y);
      this.over = undefined;
      if (to !== undefined && to !== this.from)
        this.fire('zellige-ed-page-move', { from: this.from, to });
    },
    cancel: () => {
      this.over = undefined;
    },
  };

  override disconnectedCallback() {
    this.gesture?.disconnect();
    this.gesture = undefined;
    this.host = undefined;
    super.disconnectedCallback();
  }

  protected override updated() {
    const tabs = this.renderRoot.querySelector<HTMLElement>('.tabs');
    if (tabs !== this.host) {
      this.gesture?.disconnect();
      this.host = tabs ?? undefined;
      this.gesture = tabs ? new DragGesture(tabs, this.handlers) : undefined;
    }
    if (this.refocus !== undefined) {
      this.renderRoot.querySelector<HTMLElement>(`button[data-page="${this.refocus}"]`)?.focus();
      this.refocus = undefined;
    }
  }

  protected override render() {
    const labels = this.labels ?? [];
    if (labels.length === 0) return nothing;
    const full = labels.length >= MAX_PAGES;
    const last = labels.length <= 1;
    const reason = full ? 'editor_pages_add_full' : last ? 'editor_pages_delete_last' : undefined;
    const asked = this.asking === undefined ? undefined : labels[this.asking];
    return html`<div class="bar">
        <div
          class="tabs"
          role="tablist"
          aria-label=${this.text('editor_screen_pages')}
          @keydown=${this.onKey}
        >
          ${labels.map(
            (label, at) =>
              html`<button
                type="button"
                role="tab"
                data-page=${at}
                class=${at === this.hot || (this.over === at && this.from !== at) ? 'hot' : ''}
                aria-selected=${at === this.page && !this.homeActive ? 'true' : 'false'}
                aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight"
                title=${this.text('editor_pages_reorder')}
                @click=${() => this.fire('zellige-ed-page', { page: at })}
              >
                ${label}
              </button>`,
          )}
          ${
            this.home
              ? html`<button
                  type="button"
                  role="tab"
                  data-home
                  aria-selected=${this.homeActive ? 'true' : 'false'}
                  @click=${() => this.fire('zellige-ed-page-home', {})}
                >
                  ${this.text('wall_home')}
                </button>`
              : nothing
          }
        </div>
        <button
          class="add"
          type="button"
          ?disabled=${full}
          @click=${() => this.fire('zellige-ed-page-add', {})}
        >
          ${this.text('editor_pages_add')}
        </button>
        ${
          this.homeActive
            ? nothing
            : html`<button class="delete" type="button" ?disabled=${last} @click=${this.ask}>
                ${this.text('editor_pages_delete')}
              </button>`
        }
        ${last || this.homeActive ? nothing : this.renderShift()}
        ${reason ? html`<p class="why">${this.text(reason)}</p>` : nothing}
      </div>
      ${
        asked === undefined
          ? nothing
          : html`<zellige-ed-confirm
              .heading=${this.text('editor_pages_delete_title', { page: asked })}
              .body=${this.text(
                (this.counts?.[this.asking!] ?? 0) === 1
                  ? 'editor_pages_delete_one'
                  : 'editor_pages_delete_many',
                { count: this.counts?.[this.asking!] ?? 0 },
              )}
              .yes=${this.text('editor_pages_delete_yes')}
              .no=${this.text('editor_pages_keep')}
              @zellige-ed-confirm-yes=${this.accept}
              @zellige-ed-confirm-no=${this.keep}
            ></zellige-ed-confirm>`
      }`;
  }

  /** The page whose tab is under a point of the window (for a tile that is dragged onto it). */
  pageAt(x: number, y: number): number | undefined {
    for (const button of this.renderRoot.querySelectorAll<HTMLElement>('button[data-page]')) {
      const box = button.getBoundingClientRect();
      if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
        return Number(button.dataset['page']);
      }
    }
    return undefined;
  }

  private readonly ask = () => {
    const page = this.page ?? 0;
    // A page with nothing on it goes without a question.
    if ((this.counts?.[page] ?? 0) === 0) this.fire('zellige-ed-page-remove', { page });
    else this.asking = page;
  };

  private readonly accept = (event: Event) => {
    event.stopPropagation();
    const page = this.asking;
    this.asking = undefined;
    if (page !== undefined) this.fire('zellige-ed-page-remove', { page });
  };

  private readonly keep = (event: Event) => {
    event.stopPropagation();
    this.asking = undefined;
  };

  // Shift and an arrow move the page of the tab that has the focus (FR-056: nothing is only dragged).
  // The way for a finger, which has no Shift key, to change the order of the pages: two buttons
  // that move the page in front. A computer has the keys, and does not see them.
  private renderShift() {
    const at = this.page ?? 0;
    const total = this.labels?.length ?? 0;
    const shift = (to: number) => () => {
      this.refocus = undefined;
      this.fire('zellige-ed-page-move', { from: at, to });
    };
    return html`<span class="shift">
      <button
        type="button"
        aria-label=${this.text('editor_pages_left')}
        title=${this.text('editor_pages_left')}
        ?disabled=${at <= 0}
        @click=${shift(at - 1)}
      >
        ${iconSvg('ui-back')}
      </button>
      <button
        type="button"
        aria-label=${this.text('editor_pages_right')}
        title=${this.text('editor_pages_right')}
        ?disabled=${at >= total - 1}
        @click=${shift(at + 1)}
      >
        <span class="flip">${iconSvg('ui-back')}</span>
      </button>
    </span>`;
  }

  private readonly onKey = (event: KeyboardEvent) => {
    const way = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const tab = (event.target as Element).closest<HTMLElement>('button[data-page]');
    if (!event.shiftKey || way === 0 || !tab) return;
    event.preventDefault();
    const from = Number(tab.dataset['page']);
    const to = from + way;
    if (to < 0 || to >= (this.labels?.length ?? 0)) return;
    this.refocus = to;
    this.fire('zellige-ed-page-move', { from, to });
  };

  private fire(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-tabs')) {
  customElements.define('zellige-ed-tabs', ZelligeEdTabs);
}
