// The two ways out of a panel (specs/006-home-screens, FR-050 and FR-051): « Delete », even
// online, after a yes that says what the wall will show; « Unlink », which sends it back to the
// list of the screens at once, known as before. One button by element, with its own question.
import { css, html, LitElement, nothing } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';
import { deletePanel } from '@zellige/shared/websocket/panels-delete';
import { dissociatePanel } from '@zellige/shared/websocket/panels-dissociate';
import type { WallPanel } from '@zellige/shared/websocket/panels-subscribe';

import '../settings/ask';
import { editorStyles } from '../styles';
import { nameOfPanel } from './presence';

export class ZelligeEdPanelAction extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    kind: { attribute: false },
    panel: { attribute: false },
    screenName: { attribute: false },
    asking: { state: true },
    busy: { state: true },
    failed: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
      }
      .btn {
        min-height: 44px;
      }
      .btn.delete {
        border: 0;
        background: none;
        color: var(--ed-danger);
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      p {
        margin: 0;
        color: var(--ed-danger);
        font-size: 14px;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare kind?: 'delete' | 'dissociate';

  declare panel?: WallPanel;

  /** What the screen the panel shows is called, when it shows one. */
  declare screenName?: string | undefined;

  declare private asking: boolean;

  declare private busy: boolean;

  declare private failed: boolean;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.asking = false;
    this.busy = false;
    this.failed = false;
  }

  protected override render() {
    const { panel } = this;
    if (!panel) return nothing;
    const name = nameOfPanel(panel, this.text);
    const remove = this.kind === 'delete';
    return html`<button
        class="btn ${remove ? 'delete' : 'dissociate'}"
        type="button"
        aria-label=${this.text(
          remove ? 'editor_panels_delete_named' : 'editor_panels_dissociate_named',
          { name },
        )}
        ?disabled=${this.busy || this.hass?.connected === false}
        @click=${() => (remove ? (this.asking = true) : void this.run(dissociatePanel))}
      >
        ${this.text(remove ? 'editor_panels_delete' : 'editor_panels_dissociate')}
      </button>
      ${
        this.failed && !this.asking
          ? html`<p role="alert">${this.text('editor_panels_failed')}</p>`
          : nothing
      }
      ${this.asking ? this.renderQuestion(name) : nothing}`;
  }

  private renderQuestion(name: string) {
    const { screenName } = this;
    const lines = [
      this.text('editor_panels_delete_says'),
      ...(screenName ? [this.text('editor_panels_delete_keeps', { screen: screenName })] : []),
    ];
    return html`<zellige-ed-ask
      .localize=${this.localize}
      .heading=${this.text('editor_panels_delete_title', { name })}
      .lines=${[lines.join(' ')]}
      .yes=${this.text('editor_panels_delete')}
      .danger=${true}
      .busy=${this.busy}
      .failure=${this.failed ? this.text('editor_panels_failed') : undefined}
      @zellige-ed-ask-yes=${() => void this.run(deletePanel)}
      @zellige-ed-ask-no=${() => (this.asking = false)}
    ></zellige-ed-ask>`;
  }

  private async run(command: (hass: Hass, panelId: string) => Promise<null>) {
    const { hass, panel } = this;
    if (!hass || !panel || this.busy) return;
    this.busy = true;
    this.failed = false;
    try {
      await command(hass, panel.id);
      this.asking = false;
    } catch {
      this.failed = true;
    } finally {
      this.busy = false;
    }
  }
}

if (!customElements.get('zellige-ed-panel-action')) {
  customElements.define('zellige-ed-panel-action', ZelligeEdPanelAction);
}
