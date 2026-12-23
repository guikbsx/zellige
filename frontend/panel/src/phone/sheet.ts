// The sheet at the bottom of an open screen on a phone (FR-054; mockup ED-15): it holds what the
// right column holds on a computer, the settings of the tile in front or the move that is on.
// It rests on the bar, takes at most the half of the window and scrolls inside itself, so that
// the preview above it keeps most of the room. It changes nothing: « Close » is an event.
import { css, html, LitElement } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { iconStyles, iconSvg } from '../icon';
import { editorStyles } from '../styles';
import { sheetMotion, withMotion } from '../motion';

export class ZelligeEdSheet extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** What the sheet is about, for a screen reader: the name of the tile. */
    heading: { attribute: false },
    /** A move that is on has its own way out: the sheet then has no « Close ». */
    closable: { attribute: false },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    css`
      :host {
        position: fixed;
        right: 0;
        bottom: calc(var(--ed-bar-h, 0px) + env(safe-area-inset-bottom));
        left: 0;
        z-index: 3;
        display: block;
      }
      section {
        box-sizing: border-box;
        max-height: 50vh;
        max-height: 50dvh;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 0 16px;
        border: 1px solid var(--ed-line);
        border-bottom: 0;
        border-radius: 20px 20px 0 0;
        background: var(--ed-bg);
        box-shadow: 0 -6px 24px rgba(0, 0, 0, 0.14);
      }
      /* Not a padding of the section: what sticks to the bottom must reach it. */
      ::slotted(*) {
        margin-bottom: 16px;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        width: 100%;
        height: 28px;
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
      }
      button.top {
        height: 44px;
        cursor: pointer;
      }
      .grip {
        width: 40px;
        height: 4px;
        border-radius: 2px;
        background: var(--ed-muted);
      }
      .top svg {
        position: absolute;
        top: 12px;
        right: 0;
      }
    `,
    sheetMotion,
  ];

  declare localize?: Localize;

  declare heading?: string;

  declare closable?: boolean;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const grip = html`<span class="grip" aria-hidden="true"></span>`;
    return html`<section data-motion="sheet" role="region" aria-label=${this.heading ?? ''}>
      ${
        this.closable === false
          ? html`<div class="top">${grip}</div>`
          : html`<button
              class="top"
              type="button"
              aria-label=${this.text('editor_phone_close')}
              @click=${this.close}
            >
              ${grip} ${iconSvg('ui-close')}
            </button>`
      }
      <slot></slot>
    </section>`;
  }

  private readonly close = () => {
    withMotion('sheet-down', () =>
      this.dispatchEvent(
        new CustomEvent('zellige-ed-sheet-close', { bubbles: true, composed: true }),
      ),
    );
  };
}

if (!customElements.get('zellige-ed-sheet')) {
  customElements.define('zellige-ed-sheet', ZelligeEdSheet);
}
