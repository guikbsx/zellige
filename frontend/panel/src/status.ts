// The indicator of the header: what happens to the last gesture (FR-003, data-model.md). It
// says three things (saving, saved, not saved with a way to try again); the loss of the
// connection and a change elsewhere have their own banners and the indicator keeps quiet.
import { css, html, LitElement, nothing } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { errorKey } from './errors';
import type { SaveStatus } from './saving';
import { editorStyles } from './styles';

/** Asked for by the button « Try again »; the page that holds the status listens. */
export const RETRY = 'zellige-ed-retry';

export class ZelligeEdStatus extends LitElement {
  static override properties = {
    status: { attribute: false },
    localize: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: inline-block;
        font-size: 14px;
      }
      .line {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--ed-muted);
      }
      .saving .dot {
        animation: pulse 1s ease-in-out infinite;
      }
      .saved {
        color: var(--ed-saved);
      }
      .saved .dot {
        background: var(--ed-saved);
      }
      .failed {
        color: var(--ed-danger);
      }
      .failed .dot {
        background: var(--ed-danger);
      }
      .why {
        color: var(--ed-muted);
      }
      .retry {
        min-height: 32px;
        padding: 0 12px;
        border: 1px solid currentColor;
        border-radius: 8px;
        background: none;
        color: var(--ed-text);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      @keyframes pulse {
        50% {
          opacity: 0.3;
        }
      }
    `,
  ];

  declare status?: SaveStatus;

  declare localize?: Localize;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    switch (this.status?.state) {
      case 'saving':
        return this.line('saving', this.text('editor_common_saving'));
      case 'saved':
        return this.line('saved', this.text('editor_common_saved'));
      case 'failed':
        return html`<span class="line failed" role="status">
          <span class="dot"></span>
          <span>${this.text('editor_common_failed')}</span>
          <span class="why">${this.text(errorKey(this.status.code))}</span>
          <button class="retry" type="button" @click=${this.retry}>
            ${this.text('editor_common_retry')}
          </button>
        </span>`;
      default:
        return nothing;
    }
  }

  private line(state: string, words: string) {
    return html`<span class="line ${state}" role="status">
      <span class="dot"></span>
      <span>${words}</span>
    </span>`;
  }

  private retry() {
    this.dispatchEvent(new CustomEvent(RETRY, { bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-status')) {
  customElements.define('zellige-ed-status', ZelligeEdStatus);
}
