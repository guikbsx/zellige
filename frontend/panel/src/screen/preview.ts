// The preview of an open screen with the layer that selects (FR-002, FR-024): the page the
// wall draws, read-only, and above each tile a button that picks it. Touching a gauge or the
// round icon of a tile only selects it: the page below never hears the touch, and nothing
// here sends a command (constitution III; SC-005).
import { css, html, LitElement, nothing } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, Mode, Rooms, Screen } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import '../preview';
import { editorStyles } from '../styles';
import { boxOf, styleOfBox } from './grid';

export class ZelligeEdStage extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    rooms: { attribute: false },
    layout: { attribute: false },
    screen: { attribute: false },
    index: { attribute: false },
    mode: { attribute: false },
    selected: { attribute: false },
    names: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
        width: 100%;
        max-width: 480px;
      }
      .stage {
        position: relative;
      }
      .layer {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
      .hit {
        position: absolute;
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 5%;
        background: transparent;
        cursor: pointer;
        touch-action: manipulation;
      }
      .hit:hover {
        background: rgba(128, 128, 128, 0.14);
      }
      .hit[aria-pressed='true'] {
        outline: 3px solid var(--ed-text);
        outline-offset: 2px;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare rooms?: Rooms;

  declare layout?: Layout;

  declare screen?: Screen;

  /** The page drawn, from 0. */
  declare index?: number;

  /** Light or dark, as the toggle of the editor asks; nothing: the mode of the screen. */
  declare mode?: Mode | undefined;

  /** The tile in front, by its place in the page. */
  declare selected?: number | undefined;

  /** What each tile of the page is called, in the same order. */
  declare names?: string[];

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const { screen } = this;
    if (!screen) return nothing;
    const page = this.index ?? 0;
    // The toggle changes what is looked at, never the screen: a copy is drawn.
    const shown = this.mode ? { ...screen, mode: this.mode } : screen;
    const tiles = screen.pages[page]?.tiles ?? [];
    return html`<div class="stage">
      <zellige-ed-preview
        .hass=${this.hass}
        .localize=${this.localize}
        .rooms=${this.rooms}
        .layout=${this.layout}
        .screen=${shown}
        .index=${page}
      ></zellige-ed-preview>
      <div class="layer">
        ${tiles.map(
          (tile, at) =>
            html`<button
              class="hit"
              type="button"
              style=${styleOfBox(boxOf(tile, tile.size))}
              aria-label=${this.text('editor_screen_select', { name: this.names?.[at] ?? '' })}
              aria-pressed=${this.selected === at ? 'true' : 'false'}
              @click=${() => this.pick(page, at)}
            ></button>`,
        )}
      </div>
    </div>`;
  }

  private pick(page: number, index: number) {
    this.dispatchEvent(
      new CustomEvent('zellige-ed-pick', {
        detail: { page, index },
        bubbles: true,
        composed: true,
      }),
    );
  }
}

if (!customElements.get('zellige-ed-stage')) {
  customElements.define('zellige-ed-stage', ZelligeEdStage);
}
