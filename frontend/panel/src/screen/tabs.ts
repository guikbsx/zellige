// The pages of the open screen as a selector above the preview (FR-036;
// specs/005-simplified-screens, FR-021): choose one, add one (five at most), change their order by
// dragging a tab or with Shift and the arrows, and the tab « Maison » after them. Taking a page off
// is in the menu « … » (page-menu.ts). It changes nothing itself: each gesture is an event.
import { css, html, LitElement, nothing } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { DragGesture, type DragHandlers } from '../drag';
import { iconSvg } from '../icon';
import { srStyles } from '../look';
import { MAX_PAGES } from '../place';
import { editorStyles } from '../styles';

export class ZelligeEdTabs extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** What each page is called. */
    labels: { attribute: false },
    page: { attribute: false },
    /** The page that a tile being dragged is over. */
    hot: { attribute: false },
    /** The tab « Maison » is there, and whether it is the one in front. */
    home: { attribute: false },
    homeActive: { attribute: false },
    over: { state: true },
  };

  static override styles = [
    editorStyles,
    srStyles,
    css`
      :host {
        display: block;
      }
      .bar {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
      }
      .set {
        display: flex;
        justify-content: center;
        gap: 2px;
        max-width: 100%;
        box-sizing: border-box;
        padding: 4px;
        border-radius: 14px;
        background: var(--ed-surface);
      }
      /* The « + » stays at the end of the row: it is the tabs that wrap, when they must. */
      .tabs {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 2px;
        min-width: 0;
      }
      button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 44px;
        min-height: 44px;
        padding: 0 14px;
        border: 0;
        border-radius: 10px;
        background: none;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      /* Five pages, « Home » and « + » on the row of a phone. */
      @media (max-width: 480px) {
        button {
          min-width: 40px;
          padding: 0 10px;
        }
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
        background: var(--ed-line);
        color: var(--ed-text);
      }
      .add svg {
        flex: none;
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
      }
      .why {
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

  declare home?: boolean;

  declare homeActive?: boolean;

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
    return html`<div class="bar">
      <div class="set">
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
                aria-label=${label}
                aria-selected=${at === this.page && !this.homeActive ? 'true' : 'false'}
                aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight"
                title=${this.text('editor_pages_reorder')}
                @click=${() => this.fire('zellige-ed-page', { page: at })}
              >
                ${at + 1}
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
          title=${this.text('editor_pages_add')}
          ?disabled=${full}
          @click=${() => this.fire('zellige-ed-page-add', {})}
        >
          ${iconSvg('ui-plus')}<span class="sr">${this.text('editor_pages_add')}</span>
        </button>
      </div>
      ${full ? html`<p class="why">${this.text('editor_pages_add_full')}</p>` : nothing}
    </div>`;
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

  // Shift and an arrow move the page of the tab that has the focus (FR-056: nothing is only
  // dragged); the menu « … » has the way for a finger.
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
