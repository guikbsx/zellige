// The choice of a colour of Citron, as the settings of the installation and those of a screen
// make it: the list, « Other colour » with its code and picker, and a word when the colour is
// hard to tell from the ground. The settings of a screen have one choice more, the colour of the
// installation (specs/004-screen-formats, FR-011). It is drawn in the tree of whoever holds it,
// which adopts `colorStyles`.
import { css, html, nothing, type ReactiveController, type ReactiveControllerHost } from 'lit';
import { live } from 'lit/directives/live.js';

import type { PlainKey, Say } from '@zellige/shared/strings';
import { accentOf, parseColor } from '@zellige/shared/theme/accent';
import { PALETTE } from '@zellige/shared/theme/palette';

import { iconBody } from '@zellige/shared/icons';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { hardToTell } from '../installation/blend';

// The names of the colours of the list, by id. Written out in full: the test of the texts
// reads the keys in the sources.
const NAME: Record<string, PlainKey> = {
  yellow: 'editor_install_color_yellow',
  amber: 'editor_install_color_amber',
  coral: 'editor_install_color_coral',
  rose: 'editor_install_color_rose',
  violet: 'editor_install_color_violet',
  blue: 'editor_install_color_blue',
  teal: 'editor_install_color_teal',
  green: 'editor_install_color_green',
};

/** `#RRGGBB`, with or without its sign, in any case, as the document keeps it: or nothing. */
function readColor(typed: string): string | undefined {
  const bare = typed.trim().replace(/^#/, '');
  return parseColor(`#${bare}`) ? `#${bare.toUpperCase()}` : undefined;
}

/** The colour of a dot, and the ink that reads on it. */
const paint = (color: string) => `--swatch:${color};--on:${accentOf(color).ink}`;

// The colour of the installation among those of the list: a house tells it from its twin.
const house = () =>
  html`<svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    ${unsafeSVG(iconBody('home'))}
  </svg>`;

export class ColorChoice implements ReactiveController {
  /** « Other colour » was chosen: undefined until it was, or the colour left the list. */
  private other: boolean | undefined;

  /** What is written in the code, while it is not a whole colour. */
  private typed: string | undefined;

  private invalid = false;

  /** `pick` hears each colour chosen; `null`: that of the installation. */
  constructor(
    private readonly host: ReactiveControllerHost & { renderRoot: HTMLElement | DocumentFragment },
    private readonly text: Say,
    private readonly pick: (color: string | null) => void,
  ) {
    host.addController(this);
  }

  hostConnected() {}

  /** Forgets what was being typed: the page is about another object, or was put back. */
  reset() {
    this.other = undefined;
    this.typed = undefined;
    this.invalid = false;
    this.host.requestUpdate();
  }

  /**
   * `color` is the one chosen, `null` when it is the inherited one; `inherited` is the colour of
   * the installation, given where « that of the installation » is a choice. The dots say their
   * name to a screen reader and on hover.
   */
  render(color: string | null, inherited?: string) {
    const chosen = color === null ? null : color.toUpperCase();
    const other = this.other ?? (chosen !== null && !PALETTE.some((one) => one.color === chosen));
    const shown = chosen ?? inherited?.toUpperCase() ?? '';
    return html`<div
        class="swatches"
        role="radiogroup"
        aria-label=${this.text('editor_install_color_group')}
      >
        ${
          inherited === undefined
            ? nothing
            : html`<label
                class="swatch inherit"
                style=${paint(inherited)}
                title=${this.text('editor_color_installation')}
              >
                <input
                  type="radio"
                  name="color"
                  value="inherit"
                  .checked=${live(chosen === null && !other)}
                  @change=${() => this.choose(null)}
                />
                <span class="dot">${house()}</span>
                <span class="sr">${this.text('editor_color_installation')}</span>
              </label>`
        }
        ${PALETTE.map((swatch) => {
          const name = NAME[swatch.id] ? this.text(NAME[swatch.id]!) : swatch.color;
          return html`<label class="swatch" style=${paint(swatch.color)} title=${name}>
            <input
              type="radio"
              name="color"
              .value=${swatch.color}
              .checked=${live(!other && swatch.color === chosen)}
              @change=${() => this.choose(swatch.color)}
            />
            <span class="dot"></span>
            <span class="sr">${name}</span>
          </label>`;
        })}
        <label class="swatch" title=${this.text('editor_install_color_other')}>
          <input
            type="radio"
            name="color"
            value="other"
            .checked=${live(other)}
            @change=${() => this.chooseOther()}
          />
          <span class="dot any"></span>
          <span class="sr">${this.text('editor_install_color_other')}</span>
        </label>
      </div>
      ${other ? this.renderFree(shown) : nothing}${chosen === null ? nothing : warnings(this.text, chosen)}`;
  }

  private renderFree(color: string) {
    return html`<div class="free">
      <label for="code">${this.text('editor_install_color_code')}</label>
      <input
        id="code"
        class="code"
        type="text"
        maxlength="9"
        spellcheck="false"
        autocomplete="off"
        .value=${live(this.typed ?? color)}
        @input=${this.onCode}
        @change=${this.onCodeDone}
      />
      <input
        type="color"
        aria-label=${this.text('editor_install_color_pick')}
        .value=${live(color.toLowerCase())}
        @input=${this.onPicker}
      />
      ${
        this.invalid
          ? html`<p class="invalid" role="alert">${this.text('editor_install_color_invalid')}</p>`
          : nothing
      }
    </div>`;
  }

  private choose(color: string | null) {
    this.other = false;
    this.typed = undefined;
    this.invalid = false;
    this.host.requestUpdate();
    this.pick(color);
  }

  // Nothing is written until a colour is chosen: the code starts from the one that shows.
  private chooseOther() {
    this.other = true;
    this.host.requestUpdate();
    void this.host.updateComplete.then(() =>
      this.host.renderRoot.querySelector<HTMLElement>('.code')?.focus(),
    );
  }

  // A colour is written as soon as it is whole: a half-typed code is not a colour, and writes
  // nothing. It is only said to be wrong when the person leaves it.
  private readonly onCode = (event: Event) => {
    const typed = (event.target as HTMLInputElement).value;
    const color = readColor(typed);
    this.invalid = false;
    this.typed = color ? undefined : typed;
    this.host.requestUpdate();
    if (color) this.pick(color);
  };

  private readonly onCodeDone = (event: Event) => {
    this.invalid = !readColor((event.target as HTMLInputElement).value);
    this.host.requestUpdate();
  };

  private readonly onPicker = (event: Event) => {
    const color = readColor((event.target as HTMLInputElement).value);
    if (!color) return;
    this.typed = undefined;
    this.invalid = false;
    this.host.requestUpdate();
    this.pick(color);
  };
}

const warnings = (text: Say, color: string) =>
  (['light', 'dark'] as const).map((mode) =>
    hardToTell(color, mode === 'dark')
      ? html`<p class="warning" role="status" data-mode=${mode}>
          ${text(mode === 'dark' ? 'editor_install_warn_dark' : 'editor_install_warn_light')}
        </p>`
      : nothing,
  );

export const colorStyles = css`
  .swatches {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
  }
  /* A phone: two rows of five, rather than one that breaks where it can. */
  @media (max-width: 480px) {
    .swatches {
      display: grid;
      flex-basis: 100%;
      grid-template-columns: repeat(5, 1fr);
      justify-items: center;
    }
  }
  .swatch {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 44px;
  }
  @media (pointer: coarse) {
    .swatch {
      width: 40px;
    }
  }
  /* The radio is what is touched and what the keyboard reaches: the dot is its face. */
  .swatch input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .swatch .dot {
    display: grid;
    width: 28px;
    height: 28px;
    place-items: center;
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
    color: var(--on);
  }
  .swatch .dot.any {
    background: conic-gradient(#ff5f6d, #ffc371, #f9f871, #6cc04a, #4c8dff, #9b6bff, #ff5f6d);
  }
  .swatch .dot svg {
    width: 16px;
    height: 16px;
  }
  .swatch input:checked + .dot,
  .swatch input:focus-visible + .dot {
    outline: 2px solid var(--ed-text);
    outline-offset: 2px;
  }
  .free {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-top: 16px;
  }
  .free label {
    font-size: 14px;
    font-weight: 600;
  }
  .code {
    width: 112px;
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid var(--ed-line);
    border-radius: 10px;
    background: var(--ed-bg);
    color: var(--ed-text);
    font: inherit;
    font-variant-numeric: tabular-nums;
    text-transform: uppercase;
  }
  input[type='color'] {
    width: 48px;
    height: 44px;
    padding: 2px;
    border: 1px solid var(--ed-line);
    border-radius: 10px;
    background: var(--ed-bg);
    cursor: pointer;
  }
  .code:focus-visible,
  input[type='color']:focus-visible {
    outline: 2px solid var(--ed-text);
    outline-offset: 2px;
  }
  .invalid {
    flex: 1 1 100%;
    margin: 0;
    color: var(--ed-danger);
    font-size: 14px;
  }
  .warning {
    margin: 16px 0 0;
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--ed-notice-bg);
    color: var(--ed-notice-text);
    font-size: 14px;
    line-height: 1.4;
  }
`;
