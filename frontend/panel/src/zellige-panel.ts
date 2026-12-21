import { css, html, LitElement, type PropertyValues } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import { loadStrings, text, type TextKey } from '@zellige/shared/strings';

// Chrome 67 has no toggleAttribute, which Lit calls for `?attr` bindings: none
// of those here.
export class ZelligePanel extends LitElement {
  static override properties = {
    hass: { attribute: false },
    narrow: { attribute: false },
    localize: { state: true },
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
  `;

  declare hass?: Hass;

  declare narrow?: boolean;

  declare private localize: Localize | undefined;

  private language: string | undefined;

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
    `;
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
