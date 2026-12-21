import { css, html, LitElement, type PropertyValues } from 'lit';

import type { Hass, Localize, PanelInfo } from '@zellige/shared/hass';
import { loadStrings, text, type TextKey } from '@zellige/shared/strings';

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
  };

  static override styles = css`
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
    header {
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
    h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 500;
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
  `;

  declare hass?: Hass;

  declare narrow?: boolean;

  declare panel?: PanelInfo;

  declare private localize: Localize | undefined;

  declare private size: string | undefined;

  private language: string | undefined;

  private resizes: ResizeObserver | undefined;

  override connectedCallback() {
    super.connectedCallback();
    // Also reports the size once, as soon as the panel is laid out.
    this.resizes = new ResizeObserver(() => this.measure());
    this.resizes.observe(this);
  }

  override disconnectedCallback() {
    this.resizes?.disconnect();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('hass')) {
      void this.loadTexts();
    }
  }

  protected override updated() {
    if (this.hass?.themes?.darkMode === true) {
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
      <header>
        ${this.narrow ? this.renderMenuButton() : ''}
        <h1>${this.text('title')}</h1>
      </header>
      <p>${this.text('installed')}</p>
      <dl>
        ${this.renderLine('version', this.panel?.config?.version)}
        ${this.renderLine('browser', browserName(navigator.userAgent))}
        ${this.renderLine('size', this.size)}
      </dl>
    `;
  }

  private renderLine(label: TextKey, value: string | undefined) {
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

  private text(key: TextKey) {
    return text(this.localize, key);
  }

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
