// The settings of the tile in front, in the right column of an open screen (FR-025;
// specs/005-simplified-screens, FR-022): its icon and its name, the name written on it, its size,
// its icon, and the way to take it off the screen. It changes nothing itself: each gesture goes
// up as an event, and the screen turns it into a change of the page (`zellige-ed-patch`,
// `-resize`, `-icon`, `-remove`, `-tile-close`).
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import { GRIDS, type Grid } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Screen, Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { iconStyles, iconSvg } from '../icon';
import { iconButtonStyles, srStyles } from '../look';
import '../pickers/size';
import { shapesOf, sizeOptions } from '../place';
import { editorStyles } from '../styles';
import { defaultIcon, homeAssistantName, isLit, labelOf } from './devices';
import { iconWord } from './words';

export class ZelligeEdTile extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    catalog: { attribute: false },
    screens: { attribute: false },
    tiles: { attribute: false },
    index: { attribute: false },
    again: { attribute: false },
    home: { attribute: false },
    compact: { attribute: false },
    grid: { attribute: false },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 16px;
        min-width: 0;
      }
      :host([hidden]) {
        display: none;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .round {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 44px;
        height: 44px;
        border: 1px solid var(--ed-line);
        border-radius: 50%;
      }
      .round.on {
        border-color: transparent;
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        overflow-wrap: anywhere;
        font-size: 18px;
        font-weight: 700;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .field > span {
        font-size: 13px;
        color: var(--ed-muted);
      }
      .field input {
        min-height: 44px;
        padding: 0 12px;
        border: 0;
        border-radius: 12px;
        background: var(--ed-surface);
        color: inherit;
        font: inherit;
        font-size: 15px;
      }
      .field input:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .hint {
        margin: -8px 0 0;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.4;
      }
      .btn.action {
        justify-content: flex-start;
        gap: 12px;
        min-height: 48px;
        padding: 0 14px;
        border: 0;
        border-radius: 12px;
        font-weight: 400;
        font-size: 15px;
        text-align: left;
      }
      .btn.action .what {
        flex: 1;
      }
      .chevron {
        display: inline-flex;
        color: var(--ed-muted);
      }
      .btn.action .chevron svg {
        width: 18px;
        height: 18px;
      }
      .btn.remove {
        align-self: center;
        margin-top: auto;
        border: 0;
        background: none;
        color: var(--ed-danger);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare catalog?: Catalog | undefined;

  declare screens?: Screen[];

  /** The tiles of the page, and which one is in front (-1: none). */
  declare tiles?: Tile[];

  declare index?: number;

  /** Moves when a gesture was refused: the fields go back to what is saved. */
  declare again?: number;

  /** The tiles are those of the page « Maison »: what « Tout éteindre » turns off depends on it. */
  declare home?: boolean;

  /** The tile is shown in the sheet of a phone: shorter, with the way to remove it on top. */
  declare compact?: boolean;

  /** The grid of the page: the square one when not said. */
  declare grid?: Grid;

  readonly icons = new IconFollower(this);

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const tile = this.tiles?.[this.index ?? -1];
    if (!tile) return nothing;
    const tiles = this.tiles!;
    const index = this.index!;
    const options = sizeOptions(this.grid ?? GRIDS.square, tiles, index, shapesOf(tile, this.hass));
    const names = tiles.map((one) =>
      labelOf(one, {
        hass: this.hass,
        catalog: this.catalog,
        screens: this.screens ?? [],
        say: (key) => this.text(key),
      }),
    );
    const home = tile.kind === 'entity' ? homeAssistantName(this.hass, tile, this.catalog) : '';
    const icon = tile.icon ?? defaultIcon(this.hass, tile);
    const iconText = iconWord(icon);
    return html`<div class="head">
        <span class="round ${isLit(this.hass, tile) ? 'on' : ''}">${iconSvg(icon)}</span>
        <h2>${names[index]}</h2>
        ${
          // The sheet of a phone has its own way out.
          this.compact
            ? nothing
            : html`<button
                class="icon-btn close"
                type="button"
                title=${this.text('wall_close')}
                @click=${() => this.ask('zellige-ed-tile-close')}
              >
                ${iconSvg('ui-close')}<span class="sr">${this.text('wall_close')}</span>
              </button>`
        }
      </div>
      ${
        tile.kind === 'entity'
          ? html`<label class="field">
              <span>${this.text('editor_tile_name')}</span>
              <input
                type="text"
                .value=${live(tile.name ?? '')}
                placeholder=${home}
                maxlength="100"
                @change=${(event: Event) => this.rename((event.target as HTMLInputElement).value)}
              />
            </label>`
          : nothing
      }
      <zellige-ed-size
        .localize=${this.localize}
        .tile=${tile}
        .options=${options}
        .names=${names}
        .again=${this.again}
        .says=${tile.kind === 'lights_off' ? '' : undefined}
      ></zellige-ed-size>
      ${
        // What « All lights off » turns off depends on the page: it is its one line.
        tile.kind === 'lights_off'
          ? html`<p class="hint">
              ${this.text(this.home ? 'editor_home_off_house' : 'editor_home_off_room')}
            </p>`
          : nothing
      }
      <button class="btn action change" type="button" @click=${() => this.ask('zellige-ed-icon')}>
        <span class="what">${this.text('editor_tile_icon')}</span>
        <span class="sr icon-name">${iconText ? this.text(iconText) : icon}</span>
        ${iconSvg(icon)} <span class="chevron">${iconSvg('ui-chevron')}</span>
      </button>
      <button
        class="btn action move"
        type="button"
        @click=${() => this.ask('zellige-ed-move-start')}
      >
        <span class="what">${this.text('editor_drag_start')}</span>
        <span class="chevron">${iconSvg('ui-chevron')}</span>
      </button>
      <button class="btn remove" type="button" @click=${() => this.ask('zellige-ed-remove')}>
        ${this.text('editor_tile_remove')}
      </button>`;
  }

  private rename(value: string) {
    this.ask('zellige-ed-patch', { name: value.trim() || undefined });
  }

  private ask(type: string, detail: unknown = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-tile')) {
  customElements.define('zellige-ed-tile', ZelligeEdTile);
}
