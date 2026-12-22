// The pages of the open screen as tabs. Lot 8 turns it into the full bar of pages (adding,
// ordering, removing); for now it chooses which page the preview and the list show.
import { css, html, LitElement, nothing } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { editorStyles } from '../styles';

export class ZelligeEdTabs extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** What each page is called. */
    labels: { attribute: false },
    page: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      button {
        min-height: 40px;
        padding: 0 16px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      button[aria-selected='true'] {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
    `,
  ];

  declare localize?: Localize;

  declare labels?: string[];

  declare page?: number;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const labels = this.labels ?? [];
    if (labels.length === 0) return nothing;
    return html`<div class="tabs" role="tablist" aria-label=${this.text('editor_screen_pages')}>
      ${labels.map(
        (label, at) =>
          html`<button
            type="button"
            role="tab"
            data-page=${at}
            aria-selected=${at === this.page ? 'true' : 'false'}
            @click=${() => this.choose(at)}
          >
            ${label}
          </button>`,
      )}
    </div>`;
  }

  private choose(page: number) {
    this.dispatchEvent(
      new CustomEvent('zellige-ed-page', { detail: { page }, bubbles: true, composed: true }),
    );
  }
}

if (!customElements.get('zellige-ed-tabs')) {
  customElements.define('zellige-ed-tabs', ZelligeEdTabs);
}
