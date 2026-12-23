// A question that asks for a yes before something that cannot be undone or that the person
// should read first (mockup ED-12): a title, some lines, two buttons. It decides nothing: the
// page that opened it listens to the answer and closes it by taking it out of its template.
import { css, html, LitElement, nothing } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { windowStyles } from '../create/new-screen';
import { editorStyles } from '../styles';
import { withMotion } from '../motion';

export const YES = 'zellige-ed-ask-yes';
export const NO = 'zellige-ed-ask-no';

export class ZelligeEdAsk extends LitElement {
  static override properties = {
    localize: { attribute: false },
    heading: { attribute: false },
    lines: { attribute: false },
    yes: { attribute: false },
    danger: { attribute: false },
    busy: { attribute: false },
    failure: { attribute: false },
    option: { attribute: false },
  };

  static override styles = [
    editorStyles,
    windowStyles,
    css`
      :host {
        display: contents;
      }
      dialog {
        width: min(480px, calc(100vw - 32px));
      }
      h2 {
        font-size: 20px;
      }
      p {
        margin: 8px 0 0;
        color: var(--ed-muted);
        line-height: 1.5;
      }
      .check {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 44px;
        margin-top: 12px;
        line-height: 1.4;
        cursor: pointer;
      }
      .check input {
        flex: none;
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--ed-accent-edge);
      }
      .failure {
        color: var(--ed-danger);
      }
      .row {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 20px;
      }
      .btn.danger {
        border-color: var(--ed-danger);
        color: var(--ed-danger);
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    `,
  ];

  declare localize?: Localize;

  declare heading?: string;

  declare lines?: string[];

  /** The label of the button that says yes. */
  declare yes?: string;

  /** Yes is the dangerous answer: the button is drawn as one. */
  declare danger?: boolean;

  declare busy?: boolean;

  /** The sentence for a yes that was refused. */
  declare failure?: string | undefined;

  /** A choice beside the answer, never checked when the question comes. */
  declare option?: string | undefined;

  private readonly text = sayer(() => this.localize);

  protected override firstUpdated() {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog && !dialog.open) dialog.showModal();
  }

  protected override render() {
    return html`<dialog
      data-motion="window"
      role="alertdialog"
      aria-labelledby="title"
      aria-describedby="lines"
      @cancel=${this.onCancel}
    >
      <div class="sheet">
        <h2 id="title">${this.heading}</h2>
        <div id="lines">${this.lines?.map((line) => html`<p>${line}</p>`)}</div>
        ${
          this.option
            ? html`<label class="check">
                <input type="checkbox" />
                <span>${this.option}</span>
              </label>`
            : nothing
        }
        ${this.failure ? html`<p class="failure" role="alert">${this.failure}</p>` : nothing}
        <div class="row">
          <button class="btn" type="button" ?disabled=${this.busy} @click=${this.no}>
            ${this.text('editor_create_cancel')}
          </button>
          <button
            class=${this.danger ? 'btn danger' : 'btn primary'}
            type="button"
            ?disabled=${this.busy}
            @click=${this.ok}
          >
            ${this.yes}
          </button>
        </div>
      </div>
    </dialog>`;
  }

  private readonly ok = () => {
    const option = this.renderRoot.querySelector<HTMLInputElement>('.check input');
    const detail = { option: !!option?.checked };
    withMotion('window-out', () => this.dispatchEvent(new CustomEvent(YES, { detail })));
  };

  private readonly no = () =>
    withMotion('window-out', () => this.dispatchEvent(new CustomEvent(NO)));

  // Escape would close the window and leave the page as it was: the page decides.
  private readonly onCancel = (event: Event) => {
    event.preventDefault();
    if (!this.busy) this.no();
  };
}

if (!customElements.get('zellige-ed-ask')) {
  customElements.define('zellige-ed-ask', ZelligeEdAsk);
}
