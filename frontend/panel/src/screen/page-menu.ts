// The menu « … » of the page in front (specs/005-simplified-screens, FR-021): take the page off,
// asking first when it has tiles, never the last; and move it, which is the way for a finger
// (the tabs have the drag and the keys). It changes nothing itself: each gesture is an event.
import { css, html, LitElement, nothing } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import '../dashboards/window';
import { iconSvg } from '../icon';
import { iconButtonStyles, srStyles } from '../look';
import { editorStyles } from '../styles';
import './pages/confirm';
import { menuMotion, withMotion } from '../motion';

export class ZelligeEdPageMenu extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** What each page is called. */
    labels: { attribute: false },
    page: { attribute: false },
    /** How many tiles each page has. */
    counts: { attribute: false },
    hass: { attribute: false },
    /** The screen that can be made a dashboard; none for a proposal that is not created. */
    screen: { attribute: false },
    open: { state: true },
    making: { state: true },
    asking: { state: true },
  };

  static override styles = [
    editorStyles,
    iconButtonStyles,
    srStyles,
    css`
      :host {
        position: relative;
        display: inline-block;
      }
      .menu {
        position: absolute;
        top: calc(100% + 4px);
        right: 0;
        z-index: 6;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        width: max-content;
        max-width: 280px;
        padding: 6px;
        border: 1px solid var(--ed-line);
        border-radius: 14px;
        background: var(--ed-bg);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
      }
      .menu button {
        min-height: 44px;
        padding: 0 12px;
        border: 0;
        border-radius: 8px;
        background: none;
        font-size: 14px;
        text-align: left;
        cursor: pointer;
      }
      .menu button:hover:enabled {
        background: var(--ed-surface);
      }
      .menu button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .menu .delete {
        color: var(--ed-danger);
      }
      .why {
        margin: 0;
        padding: 0 12px 8px;
        color: var(--ed-muted);
        font-size: 12px;
        line-height: 1.4;
      }
    `,
    menuMotion,
  ];

  declare localize?: Localize;

  declare hass?: Hass | undefined;

  declare screen?: { id: string; name: string } | undefined;

  declare private making: boolean;

  declare labels?: string[];

  declare page?: number;

  declare counts?: number[];

  declare private open: boolean;

  /** The page that the question « Delete it? » is about. */
  declare private asking: number | undefined;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.open = false;
    this.making = false;
  }

  override disconnectedCallback() {
    this.watchOutside(false);
    super.disconnectedCallback();
  }

  protected override render() {
    const labels = this.labels ?? [];
    const asked = this.asking === undefined ? undefined : labels[this.asking];
    return html`<button
        class="icon-btn opener"
        type="button"
        aria-haspopup="menu"
        aria-expanded=${this.open ? 'true' : 'false'}
        title=${this.text('editor_pages_more')}
        @click=${this.toggle}
      >
        ${iconSvg('ui-more')}<span class="sr">${this.text('editor_pages_more')}</span>
      </button>
      ${this.open ? this.renderMenu(labels.length) : nothing}
      ${
        this.making && this.screen
          ? html`<zellige-ed-dashboard-window
              .hass=${this.hass}
              .localize=${this.localize}
              .screenId=${this.screen.id}
              .name=${this.screen.name}
              @zellige-ed-dashboard-close=${this.made}
            ></zellige-ed-dashboard-window>`
          : nothing
      }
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

  private renderMenu(total: number) {
    const at = this.page ?? 0;
    const last = total <= 1;
    const move = (to: number) => () => {
      this.close(true);
      this.fire('zellige-ed-page-move', { from: at, to });
    };
    return html`<div
      class="menu"
      data-motion="menu"
      role="menu"
      aria-label=${this.text('editor_pages_more')}
      @keydown=${this.onKey}
    >
      ${
        last
          ? nothing
          : html`<button
                class="left"
                type="button"
                role="menuitem"
                ?disabled=${at <= 0}
                @click=${move(at - 1)}
              >
                ${this.text('editor_pages_left')}
              </button>
              <button
                class="right"
                type="button"
                role="menuitem"
                ?disabled=${at >= total - 1}
                @click=${move(at + 1)}
              >
                ${this.text('editor_pages_right')}
              </button>`
      }
      ${
        this.screen
          ? html`<button class="dashboard" type="button" role="menuitem" @click=${this.make}>
              ${this.text('editor_dashboard_make')}
            </button>`
          : nothing
      }
      <button class="delete" type="button" role="menuitem" ?disabled=${last} @click=${this.ask}>
        ${this.text('editor_pages_delete')}
      </button>
      ${last ? html`<p class="why">${this.text('editor_pages_delete_last')}</p>` : nothing}
    </div>`;
  }

  private items(): HTMLButtonElement[] {
    return Array.from(
      this.renderRoot.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:enabled'),
    );
  }

  private readonly toggle = () => {
    if (this.open) {
      this.dismiss(false);
      return;
    }
    this.open = true;
    this.watchOutside(true);
    void this.updateComplete.then(() => this.items()[0]?.focus());
  };

  // Folded back when the person puts it away, not when a choice takes its place.
  private dismiss(back: boolean) {
    withMotion('menu-out', () => this.close(back));
  }

  private close(back: boolean) {
    this.open = false;
    this.watchOutside(false);
    if (back) this.renderRoot.querySelector<HTMLElement>('.opener')?.focus();
  }

  // A touch anywhere else closes the menu. On the click and not on the press: the movement
  // freezes the page for a moment, and what was pressed would never get its click.
  private watchOutside(on: boolean) {
    const method = on ? 'addEventListener' : 'removeEventListener';
    this.ownerDocument[method]('click', this.onOutside as EventListener, true);
  }

  private readonly onOutside = (event: Event) => {
    if (!event.composedPath().includes(this)) this.dismiss(false);
  };

  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.dismiss(true);
      return;
    }
    if (event.key === 'Tab') {
      this.dismiss(false);
      return;
    }
    const way = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (way === 0) return;
    event.preventDefault();
    const items = this.items();
    const from = items.indexOf((this.renderRoot as ShadowRoot).activeElement as HTMLButtonElement);
    items[(from + way + items.length) % items.length]?.focus();
  };

  private readonly make = () => {
    this.close(false);
    this.making = true;
  };

  private readonly made = () => {
    this.making = false;
    this.renderRoot.querySelector<HTMLElement>('.opener')?.focus();
  };

  private readonly ask = () => {
    const page = this.page ?? 0;
    this.close(true);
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

  private fire(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-page-menu')) {
  customElements.define('zellige-ed-page-menu', ZelligeEdPageMenu);
}
