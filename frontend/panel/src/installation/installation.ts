// The settings of the installation (story 6, FR-043 to FR-045): the colour of Citron and the
// style of the icons, for every screen and every panel. No mockup exists for it; the page is
// drawn like the settings of a screen (ED-5): cards, choices with an example, a preview. It
// writes with the saver, by gestures, as every page of the editor does: no button saves.
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { Hass, Localize } from '@zellige/shared/hass';
import { iconBodyIn, type IconStyle } from '@zellige/shared/icons';
import type { Layout, Mode, Screen, Settings } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { DEFAULT_COLOR } from '@zellige/shared/theme';
import { accentOf, parseColor } from '@zellige/shared/theme/accent';
import { PALETTE } from '@zellige/shared/theme/palette';

import '../preview';
import { go } from '../route';
import type { Saver, Target } from '../saving';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { hardToTell } from './blend';
import { exampleHass, exampleScreen } from './example';

const TARGET: Target = { kind: 'settings' };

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

/** The icons each style is shown with: a light, a shutter, a lock, a plug, a gauge, a screen. */
const EXAMPLES = ['light-bulb', 'cover-shutter', 'lock', 'plug', 'temperature', 'media-tv'];

interface Choice {
  style: IconStyle;
  title: PlainKey;
  hint: PlainKey;
}

const CHOICES: Choice[] = [
  {
    style: 'zellige',
    title: 'editor_install_icons_zellige',
    hint: 'editor_install_icons_zellige_hint',
  },
  {
    style: 'home_assistant',
    title: 'editor_install_icons_home_assistant',
    hint: 'editor_install_icons_home_assistant_hint',
  },
];

/** `#RRGGBB`, with or without its sign, in any case, as the document keeps it: or nothing. */
function colorOf(typed: string): string | undefined {
  const bare = typed.trim().replace(/^#/, '');
  return parseColor(`#${bare}`) ? `#${bare.toUpperCase()}` : undefined;
}

export class ZelligeEdInstallation extends LitElement {
  readonly icons = new IconFollower(this);

  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
    other: { state: true },
    typed: { state: true },
    invalid: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
        max-width: 880px;
      }
      header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 16px;
        margin-bottom: 8px;
      }
      h1 {
        margin: 0;
        font-size: 28px;
        font-weight: 700;
      }
      h2 {
        margin: 0 0 4px;
        font-size: 18px;
        font-weight: 700;
      }
      .back {
        gap: 4px;
        padding: 0 14px 0 8px;
      }
      .back svg {
        width: 20px;
        height: 20px;
      }
      .scope {
        margin: 0 0 20px;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      fieldset {
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      fieldset[disabled] {
        opacity: 0.6;
      }
      .card {
        margin-bottom: 16px;
        padding: 20px;
        border: 1px solid var(--ed-line);
        border-radius: 16px;
        background: var(--ed-surface);
      }
      .hint {
        margin: 0 0 16px;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      .swatches {
        display: flex;
        flex-wrap: wrap;
        gap: 12px 8px;
      }
      .swatch {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        width: 76px;
        font-size: 12px;
        text-align: center;
      }
      /* The radio is what is touched and what the keyboard reaches: the dot is its face. */
      .swatch input,
      .choice input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .dot {
        display: grid;
        width: 44px;
        height: 44px;
        place-items: center;
        border-radius: 50%;
        background: var(--swatch);
        box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
        color: var(--on);
      }
      .dot.any {
        background: conic-gradient(#ff5f6d, #ffc371, #f9f871, #6cc04a, #4c8dff, #9b6bff, #ff5f6d);
      }
      .dot svg {
        width: 22px;
        height: 22px;
        opacity: 0;
      }
      .swatch input:checked + .dot {
        outline: 2px solid var(--ed-text);
        outline-offset: 3px;
      }
      .swatch input:checked + .dot svg {
        opacity: 1;
      }
      .swatch input:focus-visible + .dot,
      .choice input:focus-visible ~ .title {
        outline: 2px solid var(--ed-text);
        outline-offset: 3px;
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
      .previews {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        margin: 20px 0 0;
      }
      figure {
        margin: 0;
      }
      figcaption {
        margin-top: 8px;
        color: var(--ed-muted);
        font-size: 14px;
        text-align: center;
      }
      .options {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .choice {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 14px 16px;
        border: 1px solid var(--ed-line);
        border-radius: 14px;
        background: var(--ed-bg);
      }
      .choice:has(input:checked) {
        border-color: var(--ed-accent-edge);
        box-shadow: 0 0 0 2px var(--ed-accent-edge);
      }
      .choice .title {
        font-size: 16px;
        font-weight: 700;
      }
      .choice .hint {
        margin: 0;
        font-size: 13px;
      }
      .examples {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 4px;
        color: var(--ed-text);
      }
      .examples svg {
        width: 24px;
        height: 24px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .reset {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
      }
      .reset .hint {
        margin: 0;
      }
      .btn[disabled] {
        opacity: 0.5;
        cursor: default;
      }
      .waiting {
        color: var(--ed-muted);
      }
      @media (max-width: 640px) {
        .previews,
        .options {
          grid-template-columns: 1fr;
        }
        .card {
          padding: 16px;
        }
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  declare saver?: Saver;

  /** Moves with each change of what is being written: the page draws what the saver holds. */
  declare revision?: number;

  /** « Other colour » was chosen: undefined until it was, or the colour left the list. */
  declare private other: boolean | undefined;

  /** What is written in the code, while it is not a whole colour. */
  declare private typed: string | undefined;

  declare private invalid: boolean;

  private readonly text = sayer(() => this.localize);

  private shown: { localize: Localize | undefined; light: Screen; dark: Screen } | undefined;

  private own: { format: unknown; locale: unknown; hass: Hass } | undefined;

  constructor() {
    super();
    this.invalid = false;
  }

  protected override render() {
    const settings = this.saver?.current<Settings>(TARGET);
    if (!settings) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    const color = settings.color.toUpperCase();
    const state = this.saver!.status(TARGET).state;
    const open = this.state?.connected !== false && state !== 'conflict';
    const other = this.other ?? !PALETTE.some((swatch) => swatch.color === color);
    const original = color === DEFAULT_COLOR && settings.icons === 'zellige';
    return html`
      <header>
        <button class="btn back" type="button" @click=${() => go(this, { view: 'list' })}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
            <path
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M15 6l-6 6 6 6"
            />
          </svg>
          <span>${this.text('editor_common_back')}</span>
        </button>
        <h1>${this.text('editor_install_title')}</h1>
      </header>
      <p class="scope">${this.text('editor_install_scope')}</p>
      <fieldset ?disabled=${!open}>
        ${this.renderColor(settings, color, other)}${this.renderIcons(settings)}
        <div class="reset">
          <button class="btn" type="button" ?disabled=${original} @click=${() => this.reset()}>
            ${this.text('editor_install_reset')}
          </button>
          <p class="hint">${this.text('editor_install_reset_hint')}</p>
        </div>
      </fieldset>
    `;
  }

  private renderColor(settings: Settings, color: string, other: boolean) {
    const layout = this.preview(settings);
    return html`<section class="card colors">
      <h2>${this.text('editor_install_color_title')}</h2>
      <p class="hint">${this.text('editor_install_color_hint')}</p>
      <div class="swatches" role="radiogroup" aria-label=${this.text('editor_install_color_group')}>
        ${PALETTE.map(
          (swatch) =>
            html`<label class="swatch" style=${this.paint(swatch.color)}>
              <input
                type="radio"
                name="color"
                .value=${swatch.color}
                .checked=${!other && swatch.color === color}
                @change=${() => this.pick(swatch.color)}
              />
              <span class="dot">${this.check()}</span>
              <span>${NAME[swatch.id] ? this.text(NAME[swatch.id]!) : swatch.color}</span>
            </label>`,
        )}
        <label class="swatch" style="--on:#111210">
          <input
            type="radio"
            name="color"
            value="other"
            .checked=${other}
            @change=${() => this.pickOther()}
          />
          <span class="dot any">${this.check()}</span>
          <span>${this.text('editor_install_color_other')}</span>
        </label>
      </div>
      ${other ? this.renderFree(color) : nothing}${this.renderWarnings(color)}
      <div class="previews" aria-label=${this.text('editor_install_preview_title')}>
        ${this.renderPreview(layout, 'light')}${this.renderPreview(layout, 'dark')}
      </div>
      <p class="hint preview-hint">${this.text('editor_install_preview_hint')}</p>
    </section>`;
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

  private renderWarnings(color: string) {
    return html`${(['light', 'dark'] as const).map((mode) =>
      hardToTell(color, mode === 'dark')
        ? html`<p class="warning" role="status" data-mode=${mode}>
            ${this.text(mode === 'dark' ? 'editor_install_warn_dark' : 'editor_install_warn_light')}
          </p>`
        : nothing,
    )}`;
  }

  private renderPreview(layout: Layout, mode: 'light' | 'dark') {
    const screen = this.example()[mode];
    return html`<figure>
      <zellige-ed-preview
        .hass=${this.exampleDevices()}
        .localize=${this.localize}
        .layout=${layout}
        .screen=${screen}
      ></zellige-ed-preview>
      <figcaption>
        ${this.text(mode === 'dark' ? 'editor_install_dark' : 'editor_install_light')}
      </figcaption>
    </figure>`;
  }

  private renderIcons(settings: Settings) {
    return html`<section class="card icons">
      <h2>${this.text('editor_install_icons_title')}</h2>
      <p class="hint">${this.text('editor_install_icons_hint')}</p>
      <div class="options" role="radiogroup" aria-label=${this.text('editor_install_icons_group')}>
        ${CHOICES.map(
          (choice) =>
            html`<label class="choice">
              <input
                type="radio"
                name="icons"
                .value=${choice.style}
                .checked=${settings.icons === choice.style}
                @change=${() => this.setStyle(choice.style)}
              />
              <span class="title">${this.text(choice.title)}</span>
              <span class="hint">${this.text(choice.hint)}</span>
              <span class="examples" aria-hidden="true">
                ${EXAMPLES.map(
                  (name) =>
                    html`<svg viewBox="0 0 24 24">
                      ${unsafeSVG(iconBodyIn(choice.style, name))}
                    </svg>`,
                )}
              </span>
            </label>`,
        )}
      </div>
    </section>`;
  }

  private check() {
    return html`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
      <path
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M5 12.5l4.5 4.5L19 7.5"
      />
    </svg>`;
  }

  /** The colour of a dot, and the ink that reads on it. */
  private paint(color: string) {
    return `--swatch:${color};--on:${accentOf(color).ink}`;
  }

  /** The layout the preview draws: the colour and the icons as they are before they are saved. */
  private preview(settings: Settings): Layout {
    return { screens: [], home: { weather: null, tiles: [] }, settings };
  }

  /** The same screen in the two modes, written once per language. */
  private example(): { light: Screen; dark: Screen } {
    if (this.shown?.localize !== this.localize || !this.shown) {
      const make = (mode: Mode) => exampleScreen(mode, this.text);
      this.shown = { localize: this.localize, light: make('light'), dark: make('dark') };
    }
    return this.shown;
  }

  /** The example devices, with the way this Home Assistant writes states: kept while it is. */
  private exampleDevices(): Hass {
    const { hass } = this;
    if (
      !this.own ||
      this.own.format !== hass?.formatEntityState ||
      this.own.locale !== hass?.locale ||
      this.own.hass.language !== hass?.language
    ) {
      this.own = {
        format: hass?.formatEntityState,
        locale: hass?.locale,
        hass: exampleHass(hass),
      };
    }
    return this.own.hass;
  }

  private write(change: (copy: Settings) => Settings) {
    this.saver?.edit<Settings>(TARGET, change);
  }

  private pick(color: string) {
    this.other = false;
    this.typed = undefined;
    this.invalid = false;
    this.setColor(color);
  }

  private pickOther() {
    this.other = true;
    this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('.code')?.focus());
  }

  private setColor(color: string) {
    this.write((copy) => (copy.color === color ? copy : { ...copy, color }));
  }

  private setStyle(icons: IconStyle) {
    this.write((copy) => (copy.icons === icons ? copy : { ...copy, icons }));
  }

  private reset() {
    this.other = undefined;
    this.typed = undefined;
    this.invalid = false;
    this.write((copy) => ({ ...copy, color: DEFAULT_COLOR, icons: 'zellige' }));
  }

  // A colour is written as soon as it is whole: a half-typed code is not a colour, and writes
  // nothing. It is only said to be wrong when the person leaves it.
  private readonly onCode = (event: Event) => {
    const typed = (event.target as HTMLInputElement).value;
    const color = colorOf(typed);
    this.invalid = false;
    if (color) {
      this.typed = undefined;
      this.setColor(color);
    } else {
      this.typed = typed;
    }
  };

  private readonly onCodeDone = (event: Event) => {
    const typed = (event.target as HTMLInputElement).value;
    this.invalid = !colorOf(typed);
  };

  private readonly onPicker = (event: Event) => {
    const color = colorOf((event.target as HTMLInputElement).value);
    if (!color) return;
    this.typed = undefined;
    this.invalid = false;
    this.setColor(color);
  };
}

if (!customElements.get('zellige-ed-installation')) {
  customElements.define('zellige-ed-installation', ZelligeEdInstallation);
}
