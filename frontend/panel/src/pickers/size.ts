// The choice of a size (FR-025, FR-026): the sizes the domain allows, each with what it does
// in the words of the domain. A size whose neighbouring places are not free is greyed, with
// the reason; picking it does nothing, and nothing is ever moved to make room.
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';

import type { Hass, Localize } from '@zellige/shared/hass';
import type { Size, Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import type { SizeOption } from '../place';
import { editorStyles } from '../styles';
import { sentenceFor, sizeWord } from '../screen/words';

const DIMENSIONS: Record<Size, string> = { small: '1 × 1', medium: '2 × 1', large: '2 × 2' };

export class ZelligeEdSize extends LitElement {
  static override properties = {
    localize: { attribute: false },
    tile: { attribute: false },
    options: { attribute: false },
    /** What the tile that is in the way is called, by its place in the page. */
    names: { attribute: false },
    /** Moves when a gesture was refused: the choice goes back to what is saved. */
    again: { attribute: false },
    /** Three buttons side by side and the sentence of the one in front: the sheet of a phone. */
    compact: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      fieldset {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      legend {
        padding: 0;
        margin-bottom: 8px;
        font-size: 13px;
        font-weight: 600;
        color: var(--ed-muted);
      }
      label {
        display: flex;
        gap: 10px;
        padding: 10px 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        cursor: pointer;
      }
      label.on {
        border-color: var(--ed-accent-edge);
        box-shadow: inset 0 0 0 1px var(--ed-accent-edge);
      }
      label.off {
        opacity: 0.55;
        cursor: not-allowed;
      }
      input {
        flex: none;
        margin: 3px 0 0;
        accent-color: var(--ed-accent-edge);
      }
      input:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .size {
        font-weight: 600;
        font-size: 14px;
      }
      .what,
      .why {
        font-size: 13px;
        line-height: 1.35;
        color: var(--ed-muted);
      }
      .why {
        color: var(--ed-notice-text);
      }
      .segments {
        display: flex;
        gap: 6px;
      }
      .segment {
        position: relative;
        flex: 1;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        min-width: 0;
        min-height: 44px;
        padding: 6px 4px;
        text-align: center;
      }
      .segment input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: inherit;
      }
      .segment:focus-within {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .segment .size {
        overflow-wrap: anywhere;
      }
      .segment .dims {
        color: var(--ed-muted);
        font-size: 12px;
      }
      /* The choice that is on is the colour of the installation, as the pills of the settings:
         the border alone is too light a mark. */
      .segment.on {
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      .segment.on .dims {
        color: inherit;
      }
      .sentence {
        margin: 8px 0 0;
        font-size: 13px;
        line-height: 1.35;
        color: var(--ed-muted);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare tile?: Tile;

  declare options?: SizeOption[];

  declare names?: string[];

  declare again?: number;

  declare compact?: boolean;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const { tile, options } = this;
    if (!tile || !options) return nothing;
    if (this.compact) return this.renderCompact(tile, options);
    return html`<fieldset>
      <legend>${this.text('editor_tile_size')}</legend>
      ${options.map((option) => this.renderOption(tile, option))}
    </fieldset>`;
  }

  // The sizes as one row of buttons, which a finger can reach; what the size does is said once,
  // for the one in front, and why a size is not possible for each one that is not.
  private renderCompact(tile: Tile, options: SizeOption[]) {
    const sentence = sentenceFor(tile, tile.size);
    return html`<fieldset>
      <legend>${this.text('editor_tile_size')}</legend>
      <div class="segments">
        ${options.map((option) => {
          const on = tile.size === option.size;
          return html`<label class="segment ${on ? 'on' : option.fits ? '' : 'off'}">
            <input
              type="radio"
              name="size"
              .value=${option.size}
              .checked=${live(on)}
              ?disabled=${!option.fits}
              @change=${() => this.pick(option.size)}
            />
            <span class="size">${this.text(sizeWord(option.size))}</span>
            <span class="dims">${DIMENSIONS[option.size]}</span>
          </label>`;
        })}
      </div>
      ${sentence ? html`<p class="sentence">${this.text(sentence)}</p>` : nothing}
      ${options
        .filter((option) => !option.fits)
        .map(
          (option) =>
            html`<p class="sentence why">
              <strong>${this.text(sizeWord(option.size))} · ${DIMENSIONS[option.size]}</strong>
              <br />
              ${this.reasonOf(option)}
            </p>`,
        )}
    </fieldset>`;
  }

  private renderOption(tile: Tile, option: SizeOption) {
    const { size } = option;
    const sentence = sentenceFor(tile, size);
    const on = tile.size === size;
    const why = this.reasonOf(option);
    return html`<label class=${on ? 'on' : option.fits ? '' : 'off'}>
      <input
        type="radio"
        name="size"
        .value=${size}
        .checked=${live(on)}
        ?disabled=${!option.fits}
        @change=${() => this.pick(size)}
      />
      <span class="text">
        <span class="size">${this.text(sizeWord(size))} · ${DIMENSIONS[size]}</span>
        ${sentence ? html`<span class="what">${this.text(sentence)}</span>` : nothing}
        ${why ? html`<span class="why">${why}</span>` : nothing}
      </span>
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
