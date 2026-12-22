// The settings of the tile in front, on the right of an open screen (FR-025; mockup ED-3):
// the device, the name shown on its tile, its size, its icon, and the way to take it off the
// page. It changes nothing itself: each gesture goes up as an event, and the screen turns it
// into a change of the page (`zellige-ed-patch`, `-resize`, `-icon`, `-remove`).
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import { GRIDS, type Grid } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Screen, Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { iconStyles, iconSvg } from '../icon';
import '../pickers/size';
import { allowedSizes, sizeOptions } from '../place';
import { editorStyles } from '../styles';
import { defaultIcon, homeAssistantName, labelOf } from './devices';
import { domainWord, iconWord, pressWord } from './words';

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
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 16px;
        min-width: 0;
      }
      h2 {
        margin: 0;
        font-size: 16px;
      }
      .none {
        margin: 0;
        color: var(--ed-muted);
        line-height: 1.4;
      }
      .device {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .device strong {
        overflow-wrap: anywhere;
      }
      .device span {
        color: var(--ed-muted);
        font-size: 12px;
        word-break: break-all;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .field > span {
        font-size: 13px;
        font-weight: 600;
        color: var(--ed-muted);
      }
      .field input {
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        color: inherit;
        font: inherit;
      }
      .field input:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .hint {
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.35;
      }
      .icon {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .icon svg {
        width: 28px;
        height: 28px;
      }
      .icon-name {
        flex: 1;
        min-width: 0;
        font-weight: 600;
      }
      .remove {
        color: var(--ed-danger);
      }
      /* In the sheet of a phone: the device and « Remove » on one line, then the size. */
      .head {
        display: flex;
        align-items: flex-start;
        gap: 12px;
      }
      .head .device {
        flex: 1;
      }
      .head .remove {
        flex: none;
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
    if (!tile) {
      return html`<h2>${this.text('editor_tile_title')}</h2>
        <p class="none">${this.text('editor_tile_none')}</p>`;
    }
    const tiles = this.tiles!;
    const index = this.index!;
    const options = sizeOptions(this.grid ?? GRIDS.square, tiles, index, allowedSizes(tile));
    const names = tiles.map((one) =>
      labelOf(one, {
        hass: this.hass,
        catalog: this.catalog,
        screens: this.screens ?? [],
        say: (key) => this.text(key),
      }),
    );
    const home = tile.kind === 'entity' ? homeAssistantName(this.hass, tile, this.catalog) : '';
    const word = domainWord(tile);
    const icon = tile.icon ?? defaultIcon(this.hass, tile);
    const iconText = iconWord(icon);
    const device = html`<div class="device">
      <strong>${names[index]}</strong>
      <span>${tile.entity_id ?? (word ? this.text(word) : '')}</span>
    </div>`;
    const remove = html`<button
      class="btn remove"
      type="button"
      @click=${() => this.ask('zellige-ed-remove')}
    >
      ${this.text('editor_tile_remove')}
    </button>`;
    const name =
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
            <p class="hint">${this.text('editor_tile_name_hint')}</p>
          </label>`
        : nothing;
    const size = html`<zellige-ed-size
        .localize=${this.localize}
        .tile=${tile}
        .options=${options}
        .names=${names}
        .again=${this.again}
        .compact=${this.compact}
      ></zellige-ed-size>
      <p class="hint">${this.text(pressWord(tile))}</p>
      ${
        tile.kind === 'lights_off'
          ? html`<p class="hint">
              ${this.text(this.home ? 'editor_home_off_house' : 'editor_home_off_room')}
            </p>`
          : nothing
      }`;
    const looks = html`<div class="field">
      <span>${this.text('editor_tile_icon')}</span>
      <div class="icon">
        ${iconSvg(icon)}
        <span class="icon-name">${iconText ? this.text(iconText) : icon}</span>
        <button class="btn change" type="button" @click=${() => this.ask('zellige-ed-icon')}>
          ${this.text('editor_tile_icon_change')}
        </button>
      </div>
    </div>`;
    const move = html`<button
      class="btn move"
      type="button"
      @click=${() => this.ask('zellige-ed-move-start')}
    >
      ${this.text('editor_drag_start')}
    </button>`;
    // The sheet of a phone has the title of its own and gives the first line to what the tile is.
    return this.compact
      ? html`<div class="head">${device} ${remove}</div>
          ${size} ${name} ${looks} ${move}`
      : html`<h2>${this.text('editor_tile_title')}</h2>
          ${device} ${name} ${size} ${looks} ${move} ${remove}`;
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
