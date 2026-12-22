import { css, html, LitElement, nothing, type PropertyValues } from 'lit';

import { clockText } from '@zellige/shared/draw/clock';
import { installFont } from '@zellige/shared/draw/font';
import '@zellige/shared/draw/page';
import { pagesOf } from '@zellige/shared/draw/pages';
import { pageStyles } from '@zellige/shared/draw/styles';
import type { Hass, Localize, PanelInfo } from '@zellige/shared/hass';
import { setIcons } from '@zellige/shared/icons';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';
import { loadStrings, sayer, type PlainKey } from '@zellige/shared/strings';
import { Subscription } from '@zellige/shared/subscription';
import { DEFAULT_COLOR, isDark, themeTokens } from '@zellige/shared/theme';
import { haDarkMode } from '@zellige/shared/theme/ha-mode';
import { LAYOUT_SUBSCRIBE, type LayoutEvent } from '@zellige/shared/websocket/layout-subscribe';
import { ROOMS_SUBSCRIBE } from '@zellige/shared/websocket/rooms-subscribe';

import { browserName } from './browser';

// Chrome 67 has no toggleAttribute, which Lit calls for `?attr` bindings: none
// of those here.
export class ZelligePanel extends LitElement {
  static override properties = {
    hass: { attribute: false },
    narrow: { attribute: false },
    panel: { attribute: false },
    localize: { state: true },
    size: { state: true },
    layout: { state: true },
    rooms: { state: true },
  };

  static override styles = [
    pageStyles,
    css`
      :host {
        /* Neutral colours: the Citron theme arrives with the wall display. */
        --background: #f5f5f5;
        --foreground: #212121;
        display: block;
        box-sizing: border-box;
        min-height: 100vh;
        padding: 16px;
        background: var(--background);
        color: var(--foreground);
        color-scheme: light;
        font-family: system-ui, Roboto, sans-serif;
      }
      :host([dark]) {
        --background: #111111;
        --foreground: #e1e1e1;
        color-scheme: dark;
      }
      .top {
        display: flex;
        align-items: center;
      }
      button {
        width: 48px;
        height: 48px;
        margin: 0 8px 0 -12px;
        padding: 12px;
        border: 0;
        border-radius: 50%;
        background: none;
        color: inherit;
        cursor: pointer;
      }
      /* The page drawn below styles every h1 of this tree: this one takes its own back. */
      .top h1 {
        margin: 0;
        overflow: visible;
        text-overflow: clip;
        white-space: normal;
        font-size: 24px;
        font-weight: 500;
        letter-spacing: normal;
        line-height: 48px;
      }
      p {
        line-height: 1.5;
      }
      dt {
        margin-top: 12px;
        font-size: 14px;
        font-weight: 500;
      }
      dd {
        margin: 0;
        line-height: 1.5;
        /* A user agent is one long line. */
        word-break: break-word;
      }
      /* The drawing the screens are edited on: a page of 480 × 480, as the wall draws it. */
      .preview {
        position: relative;
        width: 480px;
        height: 480px;
        margin-top: 24px;
        overflow: hidden;
        background: var(--paper);
        color: var(--ink);
        font-family: Onest, system-ui, Roboto, sans-serif;
      }
    `,
  ];

  declare hass?: Hass;

  declare narrow?: boolean;

  declare panel?: PanelInfo;

  declare private localize: Localize | undefined;

  declare private size: string | undefined;

  declare private layout: Layout | undefined;

  declare private rooms: Rooms | undefined;

  private readonly layoutFeed = new Subscription<LayoutEvent>(LAYOUT_SUBSCRIBE, (event) => {
    this.layout = event.layout;
  });

  private readonly roomsFeed = new Subscription<Rooms>(ROOMS_SUBSCRIBE, (rooms) => {
    this.rooms = rooms;
  });

  private language: string | undefined;

  private resizes: ResizeObserver | undefined;

  override connectedCallback() {
    super.connectedCallback();
    installFont(this.ownerDocument);
    // Also reports the size once, as soon as the panel is laid out.
    this.resizes = new ResizeObserver(() => this.measure());
    this.resizes.observe(this);
  }

  override disconnectedCallback() {
    this.resizes?.disconnect();
    this.layoutFeed.stop();
    this.roomsFeed.stop();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('hass')) {
      this.layoutFeed.update(this.hass);
      this.roomsFeed.update(this.hass);
      void this.loadTexts();
    }
    if (changed.has('hass') || changed.has('layout')) {
      setIcons(this.layout?.settings.icons ?? 'zellige', this.hass);
    }
  }

  protected override updated() {
    if (haDarkMode(this.hass)) {
      this.setAttribute('dark', '');
    } else {
      this.removeAttribute('dark');
    }
    if (this.hass?.language) {
      document.documentElement.lang = this.hass.language;
    }
  }

  protected override render() {
    return html`
      <div class="top">
        ${this.narrow ? this.renderMenuButton() : ''}
        <h1>${this.text('title')}</h1>
      </div>
      <p>${this.text('installed')}</p>
      <dl>
        ${this.renderLine('version', this.panel?.config?.version)}
        ${this.renderLine('browser', browserName(navigator.userAgent))}
        ${this.renderLine('size', this.size)}
      </dl>
      ${this.renderPreview()}
    `;
  }

  // Provisional: the first screen as the wall draws it, to weigh the drawing in the script of
  // the editor. The preview of the screen being edited replaces it.
  private renderPreview() {
    const screen: Screen | undefined = this.layout?.screens[0];
    const page = screen && pagesOf(this.layout!, screen, screen)[0];
    if (!screen || !page) return nothing;
    const tokens = themeTokens(
      isDark(screen.mode, this.hass?.states),
      this.layout!.settings.color || DEFAULT_COLOR,
    );
    const style = Object.entries(tokens)
      .map(([name, value]) => `${name}:${value}`)
      .join(';');
    return html`<div class="preview" style=${style}>
      <zellige-page
        .hass=${this.hass}
        .localize=${this.localize}
        .rooms=${this.rooms}
        .screens=${this.layout!.screens}
        .page=${page}
        .head=${{ name: screen.name, phrase: '', time: clockText(this.hass, new Date()) }}
        .readonly=${true}
      ></zellige-page>
    </div>`;
  }

  private renderLine(label: PlainKey, value: string | undefined) {
    return html`<div>
      <dt>${this.text(label)}</dt>
      <dd>${value || '—'}</dd>
    </div>`;
  }

  private measure() {
    const { width, height } = this.getBoundingClientRect();
    this.size = `${Math.round(width)} × ${Math.round(height)} px`;
  }

  private renderMenuButton() {
    return html`
      <button type="button" aria-label=${this.text('menu')} @click=${this.openSidebar}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
          <path stroke-width="2" d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      </button>
    `;
  }

  private readonly text = sayer(() => this.localize);

  private async loadTexts() {
    const hass = this.hass;
    const language = hass?.language;
    if (!hass?.loadBackendTranslation || !language || language === this.language) {
      return;
    }
    this.language = language;
    const localize = await loadStrings(hass);
    // A newer language may have been asked for while this one was loading.
    if (this.language === language) {
      this.localize = localize;
    }
  }

  // Home Assistant passes this event on, out of the iframe.
  private openSidebar() {
    this.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-panel')) {
  customElements.define('zellige-panel', ZelligePanel);
}
