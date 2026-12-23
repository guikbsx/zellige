// The choice of a shape (FR-025, FR-026; specs/006-home-screens, FR-030 to FR-033): the shapes
// that serve the device as cards, each with what it gives in a few words, and one line about the
// one in front in the words of its domain. A shape whose neighbouring places are not free is
// greyed, with the reason; picking it does nothing, and nothing is ever moved to make room.
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';

import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Size, Tile } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';

import type { SizeOption } from '../place';
import { sentenceFor, sizeWord } from '../screen/words';

import { editorStyles } from '../styles';

// The devices whose wide tile carries buttons (specs/006-home-screens, FR-032).
const WITH_BUTTONS = new Set(['climate', 'cover', 'light', 'media_player']);

/** What a shape gives, in a few words; the buttons of a light are those of its gauge. */
function inShort(tile: Tile, size: Size, options: SizeOption[]): PlainKey {
  if (size === 'small') return 'editor_shape_tap';
  if (size === 'tall') return 'editor_shape_thin';
  if (size === 'large') return 'editor_shape_big';
  const domain = tile.entity_id ? domainOf(tile.entity_id) : '';
  const gauges = options.some((one) => one.size === 'large' || one.size === 'tall');
  return WITH_BUTTONS.has(domain) && gauges ? 'editor_shape_buttons' : 'editor_shape_state';
}

export class ZelligeEdSize extends LitElement {
  static override properties = {
    localize: { attribute: false },
    tile: { attribute: false },
    options: { attribute: false },
    /** What the tile that is in the way is called, by its place in the page. */
    names: { attribute: false },
    /** Moves when a gesture was refused: the choice goes back to what is saved. */
    again: { attribute: false },
    /** The line about the tile, when it is not the one of its domain. */
    says: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      fieldset {
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      legend {
        padding: 0;
        margin-bottom: 8px;
        font-size: 13px;
        color: var(--ed-muted);
      }
      .shapes {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      /* The radio is what is touched and what the keyboard reaches: the shape is its face. */
      .shape {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        min-width: 0;
        padding: 12px 6px 10px;
        text-align: center;
        border: 2px solid var(--ed-line);
        border-radius: 14px;
        cursor: pointer;
      }
      .shape input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: inherit;
      }
      .shape.on {
        border-color: var(--ed-accent-edge);
      }
      .shape.off {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .shape:focus-within {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .art {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 44px;
      }
      .box {
        display: block;
        border-radius: 6px;
        background: var(--ed-muted);
      }
      .on .box {
        background: var(--ed-text);
      }
      .small .box {
        width: 20px;
        height: 20px;
      }
      .medium .box {
        width: 42px;
        height: 20px;
      }
      .tall .box {
        width: 20px;
        height: 42px;
      }
      .large .box {
        width: 40px;
        height: 40px;
      }
      .name {
        overflow-wrap: anywhere;
        font-size: 14px;
        font-weight: 600;
      }
      .short {
        overflow-wrap: anywhere;
        font-size: 12px;
        color: var(--ed-muted);
      }
      .sentence {
        margin: 10px 0 0;
        font-size: 13px;
        line-height: 1.4;
        color: var(--ed-muted);
      }
      .why {
        color: var(--ed-notice-text);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare tile?: Tile;

  declare options?: SizeOption[];

  declare names?: string[];

  declare again?: number;

  declare says?: string | undefined;

  private readonly text = sayer(() => this.localize);

  // What the size does is said once, for the one in front, and why a size is not possible once
  // for each one that is not.
  protected override render() {
    const { tile, options } = this;
    if (!tile || !options) return nothing;
    const sentence = sentenceFor(tile, tile.size);
    const says = this.says ?? (sentence ? this.text(sentence) : '');
    const domain = tile.entity_id ? DOMAINS[domainOf(tile.entity_id)] : undefined;
    const left = !!domain && options.length < domain.sizes.length;
    return html`<fieldset>
      <legend>${this.text('editor_tile_size')}</legend>
      <div class="shapes">
        ${options.map((option) => this.renderShape(tile, option, options))}
      </div>
      ${left ? html`<p class="sentence">${this.text('editor_tile_shapes_hint')}</p>` : nothing}
      ${says ? html`<p class="sentence">${says}</p>` : nothing}
      ${options
        .filter((option) => !option.fits)
        .map(
          (option) =>
            html`<p class="sentence why">
              <strong>${this.text(sizeWord(option.size))}</strong> · ${this.reasonOf(option)}
            </p>`,
        )}
    </fieldset>`;
  }

  private renderShape(tile: Tile, option: SizeOption, options: SizeOption[]) {
    const { size } = option;
    const on = tile.size === size;
    return html`<label class="shape ${size} ${on ? 'on' : option.fits ? '' : 'off'}">
      <input
        type="radio"
        name="size"
        .value=${size}
        .checked=${live(on)}
        ?disabled=${!option.fits}
        @change=${() => this.pick(size)}
      />
      <span class="art" aria-hidden="true"><span class="box"></span></span>
      <span class="name">${this.text(sizeWord(size))}</span>
      <span class="short">${this.text(inShort(tile, size, options))}</span>
    </label>`;
  }

  private reasonOf(option: SizeOption): string {
    if (option.fits) return '';
    if (option.blocked === 'edge') return this.text('editor_tile_blocked_edge');
    return this.text('editor_tile_blocked_occupied', { name: this.names?.[option.by] ?? '' });
  }

  private pick(size: Size) {
    this.dispatchEvent(
      new CustomEvent('zellige-ed-resize', { detail: { size }, bubbles: true, composed: true }),
    );
  }
}

if (!customElements.get('zellige-ed-size')) {
  customElements.define('zellige-ed-size', ZelligeEdSize);
}
