// A question with two answers, in front of the screen: what a gesture would lose, and the
// choice to go on or to keep what there is (the removal of a page that has tiles). It asks and
// changes nothing itself: the answer is an event.
import { css, html, LitElement } from 'lit';

import { editorStyles } from '../../styles';
import { windowMotion, withMotion } from '../../motion';

export class ZelligeEdConfirm extends LitElement {
  static override properties = {
    heading: { attribute: false },
    body: { attribute: false },
    /** What the two buttons say: the way on, then the way out. */
    yes: { attribute: false },
    no: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(0, 0, 0, 0.4);
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: 12px;
        box-sizing: border-box;
        width: min(440px, 100%);
        padding: 20px;
        border-radius: 16px;
        background: var(--ed-bg);
        color: var(--ed-text);
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      }
      h2 {
        margin: 0;
        font-size: 18px;
      }
      p {
        margin: 0;
        line-height: 1.4;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .confirm {
        color: var(--ed-danger);
      }
    `,
    windowMotion,
  ];

  declare heading?: string;

  declare body?: string;

  declare yes?: string;

  declare no?: string;

  override firstUpdated() {
    this.renderRoot.querySelector<HTMLElement>('.cancel')?.focus();
  }

  protected override render() {
    return html`<div
      class="box"
      data-motion="window"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="title"
      @keydown=${(event: KeyboardEvent) => event.key === 'Escape' && this.answer('zellige-ed-confirm-no')}
    >
      <h2 id="title">${this.heading}</h2>
      <p>${this.body}</p>
      <div class="actions">
        <button
          class="btn cancel"
          type="button"
          @click=${() => this.answer('zellige-ed-confirm-no')}
        >
          ${this.no}
        </button>
        <button
          class="btn confirm"
          type="button"
          @click=${() => this.answer('zellige-ed-confirm-yes')}
        >
          ${this.yes}
        </button>
      </div>
    </div>`;
  }

  private answer(type: string) {
    withMotion('window-out', () =>
      this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true })),
    );
  }
}

if (!customElements.get('zellige-ed-confirm')) {
  customElements.define('zellige-ed-confirm', ZelligeEdConfirm);
}
