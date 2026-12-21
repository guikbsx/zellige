// The wall. Empty for now: the first story of the wall display draws the screens.
import { css, html, LitElement } from 'lit';

export class ZelligeWall extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-height: 100vh;
      background: #111210;
    }
  `;

  protected override render() {
    return html``;
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-wall')) {
  customElements.define('zellige-wall', ZelligeWall);
}
