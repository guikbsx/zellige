// The settings of the installation (story 6, FR-043 to FR-045; specs/005-simplified-screens,
// FR-025): the colour of Citron, for the screens that have none of their own, and the style of
// the icons, for every screen and panel, in groups like the settings of a screen, then the way to
// connect a panel. It writes with the saver, by gestures, as every page of the editor does: no
// button saves.
import { css, html, LitElement } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { Hass, Localize } from '@zellige/shared/hass';
import { iconBodyIn, type IconStyle } from '@zellige/shared/icons';
import type { Layout, Mode, Screen, Settings } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { DEFAULT_COLOR } from '@zellige/shared/theme';

import { iconStyles, iconSvg } from '../icon';
import {
  backButton,
  backStyles,
  iconButtonStyles,
  pageBarStyles,
  rowStyles,
  srStyles,
} from '../look';
import '../preview';
import { go, goBack } from '../route';
import type { Saver, Target } from '../saving';
import { ColorChoice, colorStyles } from '../settings/color-choice';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { exampleHass, exampleScreen } from './example';

const TARGET: Target = { kind: 'settings' };

/** The icons each style is shown with: a light, a shutter, a lock, a plug, a gauge, a screen. */
const EXAMPLES = ['light-bulb', 'cover-shutter', 'lock', 'plug', 'temperature', 'media-tv'];

interface Choice {
  style: IconStyle;
  title: PlainKey;
}

const CHOICES: Choice[] = [
  { style: 'zellige', title: 'editor_install_icons_zellige' },
  { style: 'home_assistant', title: 'editor_install_icons_home_assistant' },
];

export class ZelligeEdInstallation extends LitElement {
  readonly icons = new IconFollower(this);

  static override properties = {
    backName: { attribute: false },
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    pageBarStyles,
    backStyles,
    rowStyles,
    colorStyles,
    css`
      :host {
        display: block;
      }
      .column {
        max-width: 600px;
        margin: 0 auto;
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
      .color-card {
        justify-content: center;
        padding-top: 10px;
        padding-bottom: 10px;
      }
      .color-card > .free,
      .color-card > .warning {
        flex-basis: 100%;
        margin-top: 0;
      }
      .previews {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        padding: 16px;
      }
      figure {
        margin: 0;
      }
      figcaption {
        margin-top: 8px;
        color: var(--ed-muted);
        font-size: 13px;
        text-align: center;
      }
      .options {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        padding: 16px;
      }
      /* The radio is what is touched and what the keyboard reaches: the card is its face. */
      .choice {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
        padding: 12px;
        border: 1px solid var(--ed-line);
        border-radius: 14px;
      }
      .choice input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .choice:has(input:checked) {
        border-color: var(--ed-accent-edge);
        box-shadow: 0 0 0 1px var(--ed-accent-edge);
      }
      .choice input:focus-visible ~ .title {
        outline: 2px solid var(--ed-text);
        outline-offset: 3px;
      }
      .choice .title {
        font-size: 14px;
        font-weight: 600;
      }
      .examples {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .examples svg {
        width: 22px;
        height: 22px;
      }
      .energy .options {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      .energy .examples {
        color: var(--ed-muted);
        font-size: 12px;
      }
      button.line {
        width: 100%;
        border: 0;
        background: none;
        text-align: left;
        cursor: pointer;
      }
      .reset {
        display: flex;
        justify-content: center;
      }
      .reset .btn {
        border: 0;
        background: none;
        color: var(--ed-muted);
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
        .options,
        .energy .options {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  /** Where the way back leads, by name. */
  declare backName?: string;

  declare state?: EditorState;

  declare saver?: Saver;

  /** Moves with each change of what is being written: the page draws what the saver holds. */
  declare revision?: number;

  private readonly text = sayer(() => this.localize);

  private readonly choice = new ColorChoice(this, this.text, (color) => {
    if (color) this.setColor(color);
  });

  private shown: { localize: Localize | undefined; light: Screen; dark: Screen } | undefined;

  private own: { format: unknown; locale: unknown; hass: Hass } | undefined;

  protected override render() {
    const settings = this.saver?.current<Settings>(TARGET);
    if (!settings) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    const color = settings.color.toUpperCase();
    const state = this.saver!.status(TARGET).state;
    const open = this.state?.connected !== false && state !== 'conflict';
    const original = color === DEFAULT_COLOR && settings.icons === 'zellige';
    return html`
      <header class="top">
        ${backButton(this.text, this.backName, () => goBack(this))}
        <h1>${this.text('editor_install_title')}</h1>
        <slot name="status"></slot>
      </header>
      <div class="column">
        <fieldset ?disabled=${!open}>
          ${this.renderColor(settings, color)}${this.renderIcons(settings)}
          ${this.renderEnergy(settings)}
        </fieldset>
        <section class="group">
          <div class="rows">
            <button class="line panels" type="button" @click=${() => go(this, { view: 'panels' })}>
              <span>${this.text('editor_panels_title')}</span>
              <span class="chevron" aria-hidden="true">${iconSvg('ui-chevron')}</span>
            </button>
          </div>
        </section>
        <fieldset class="reset" ?disabled=${!open}>
          <button class="btn" type="button" ?disabled=${original} @click=${() => this.reset()}>
            ${this.text('editor_install_reset')}
          </button>
        </fieldset>
      </div>
    `;
  }

  private renderColor(settings: Settings, color: string) {
    const layout = this.preview(settings);
    return html`<section class="group colors">
      <h2>${this.text('editor_color_default_title')}</h2>
      <div class="rows">
        <div class="line color-card">${this.choice.render(color)}</div>
        <div class="previews" aria-label=${this.text('editor_install_preview_title')}>
          ${this.renderPreview(layout, 'light')}${this.renderPreview(layout, 'dark')}
        </div>
      </div>
    </section>`;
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

  private renderEnergy(settings: Settings) {
    const chosen = settings.energy_view ?? 'a';
    return html`<section class="group energy">
      <h2>${this.text('editor_energy_title')}</h2>
      <div class="rows">
        <div class="options" role="radiogroup" aria-label=${this.text('editor_energy_title')}>
          ${(['a', 'b', 'c'] as const).map(
            (view) =>
              html`<label class="choice">
                <input
                  type="radio"
                  name="energy"
                  .value=${view}
                  .checked=${chosen === view}
                  @change=${() => this.write((copy) => ({ ...copy, energy_view: view }))}
                />
                <span class="title">${this.text(`editor_energy_${view}`)}</span>
                <span class="examples">${this.text(`editor_energy_${view}_note`)}</span>
              </label>`,
          )}
        </div>
      </div>
    </section>`;
  }

  private renderIcons(settings: Settings) {
    return html`<section class="group icons">
      <h2>${this.text('editor_install_icons_title')}</h2>
      <div class="rows">
        <div
          class="options"
          role="radiogroup"
          aria-label=${this.text('editor_install_icons_group')}
        >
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
      </div>
    </section>`;
  }

  /** The layout the preview draws: the colour and the icons as they are before they are saved. */
  private preview(settings: Settings): Layout {
    return { screens: [], home: { weather: null }, settings };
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

  private setColor(color: string) {
    this.write((copy) => (copy.color === color ? copy : { ...copy, color }));
  }

  private setStyle(icons: IconStyle) {
    this.write((copy) => (copy.icons === icons ? copy : { ...copy, icons }));
  }

  private reset() {
    this.choice.reset();
    this.write((copy) => ({ ...copy, color: DEFAULT_COLOR, icons: 'zellige' }));
  }
}

if (!customElements.get('zellige-ed-installation')) {
  customElements.define('zellige-ed-installation', ZelligeEdInstallation);
}
