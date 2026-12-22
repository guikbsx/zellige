// The settings of the installation (story 6, FR-043 to FR-045): the colour of Citron, for the
// screens that have none of their own, and the style of the icons, for every screen and panel. No mockup exists for it; the page is
// drawn like the settings of a screen (ED-5): cards, choices with an example, a preview. It
// writes with the saver, by gestures, as every page of the editor does: no button saves.
import { css, html, LitElement } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { Hass, Localize } from '@zellige/shared/hass';
import { iconBodyIn, type IconStyle } from '@zellige/shared/icons';
import type { Layout, Mode, Screen, Settings } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { DEFAULT_COLOR } from '@zellige/shared/theme';

import '../preview';
import { go } from '../route';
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

export class ZelligeEdInstallation extends LitElement {
  readonly icons = new IconFollower(this);

  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
  };

  static override styles = [
    editorStyles,
    colorStyles,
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
      /* The radio is what is touched and what the keyboard reaches: the card is its face. */
      .choice input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .choice input:focus-visible ~ .title {
        outline: 2px solid var(--ed-text);
        outline-offset: 3px;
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
      <p class="scope">${this.text('editor_color_scope')}</p>
      <fieldset ?disabled=${!open}>
        ${this.renderColor(settings, color)}${this.renderIcons(settings)}
        <div class="reset">
          <button class="btn" type="button" ?disabled=${original} @click=${() => this.reset()}>
            ${this.text('editor_install_reset')}
          </button>
          <p class="hint">${this.text('editor_install_reset_hint')}</p>
        </div>
      </fieldset>
    `;
  }

  private renderColor(settings: Settings, color: string) {
    const layout = this.preview(settings);
    return html`<section class="card colors">
      <h2>${this.text('editor_color_default_title')}</h2>
      <p class="hint">${this.text('editor_color_default_hint')}</p>
      ${this.choice.render(color)}
      <div class="previews" aria-label=${this.text('editor_install_preview_title')}>
        ${this.renderPreview(layout, 'light')}${this.renderPreview(layout, 'dark')}
      </div>
      <p class="hint preview-hint">${this.text('editor_install_preview_hint')}</p>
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
