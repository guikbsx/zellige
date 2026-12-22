// What a route shows until the lot that fills it arrives: a clear sentence and the way back,
// never a blank page. The lot that writes a view takes its route out of `views.ts`.
import { css, html, LitElement } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { go } from './route';
import { editorStyles } from './styles';

export class ZelligeEdSoon extends LitElement {
  static override properties = {
    localize: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
        max-width: 560px;
      }
      p {
        margin: 0 0 16px;
        line-height: 1.5;
      }
    `,
  ];

  declare localize?: Localize;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    return html`<p>${this.text('editor_common_soon')}</p>
      <button class="btn" type="button" @click=${() => go(this, { view: 'list' })}>
        ${this.text('editor_common_back')}
      </button>`;
  }
}

if (!customElements.get('zellige-ed-soon')) {
  customElements.define('zellige-ed-soon', ZelligeEdSoon);
}
