// The choice of an icon (FR-031; mockup ED-12): the icons of Zellige in the style the
// installation chose, a search by name, the icon the device starts with, « Cancel » and
// « Choose ». What is chosen is the name of an icon of Zellige, which stays valid when the style
// changes: Home Assistant's style draws its equivalent, and Zellige's own where there is none.
import { css, html, LitElement, nothing } from 'lit';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { Localize } from '@zellige/shared/hass';
import { iconNames } from '@zellige/shared/icons';
import { matches } from '@zellige/shared/search';
import { sayer } from '@zellige/shared/strings';

import { iconStyles, iconSvg } from '../icon';
import { iconWord } from '../screen/words';
import { editorStyles } from '../styles';
import { windowMotion, withMotion } from '../motion';

export class ZelligeEdIconPicker extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** The icon the device starts with. */
    start: { attribute: false },
    /** The icon the tile has now, when it has one of its own. */
    current: { attribute: false },
    query: { state: true },
    picked: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(0, 0, 0, 0.4);
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: 12px;
        box-sizing: border-box;
        width: min(560px, 100%);
        max-height: min(640px, 100%);
        padding: 20px;
        border-radius: 16px;
        background: var(--ed-bg);
        color: var(--ed-text);
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      }
      h2 {
        margin: 0;
        font-size: 18px;
      }
      .search {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
      }
      .search input {
        flex: 1;
        min-width: 0;
        min-height: 44px;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
      }
      .search input:focus-visible {
        outline: none;
      }
      .search:focus-within {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .start-line {
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
      }
      .icons {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
        gap: 6px;
        min-height: 120px;
        overflow-y: auto;
        padding: 2px;
      }
      .icons button {
        display: flex;
        align-items: center;
        justify-content: center;
        aspect-ratio: 1 / 1;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        cursor: pointer;
      }
      .icons button svg {
        width: 26px;
        height: 26px;
      }
      .icons button.start {
        border-style: dashed;
      }
      .icons button[aria-pressed='true'] {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      .none {
        grid-column: 1 / -1;
        margin: 0;
        color: var(--ed-muted);
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
    `,
    windowMotion,
  ];

  declare localize?: Localize;

  declare start?: string;

  declare current?: string | undefined;

  declare private query: string;

  declare private picked: string | undefined;

  readonly icons = new IconFollower(this);

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.query = '';
  }

  /** The name of an icon in the words of the user, or the name it is stored under. */
  private nameOf(icon: string): string {
    const key = iconWord(icon);
    return key ? this.text(key) : icon;
  }

  protected override willUpdate() {
    this.picked ??= this.current ?? this.start;
  }

  override firstUpdated() {
    this.renderRoot.querySelector<HTMLInputElement>('input')?.focus();
  }

  protected override render() {
    const picked = this.picked;
    const shown = iconNames()
      .map((icon) => ({ icon, name: this.nameOf(icon) }))
      .filter(({ icon, name }) => matches(this.query, name, icon.replace(/-/g, ' ')))
      .sort((one, other) => one.name.localeCompare(other.name));
    return html`<div
      class="box"
      data-motion="window"
      role="dialog"
      aria-modal="true"
      aria-labelledby="title"
      @keydown=${(event: KeyboardEvent) => event.key === 'Escape' && this.cancel()}
    >
      <h2 id="title">${this.text('editor_pickers_icon_title')}</h2>
      <label class="search">
        ${iconSvg('ui-search')}
        <input
          type="search"
          .value=${this.query}
          placeholder=${this.text('editor_pickers_icon_search')}
          aria-label=${this.text('editor_pickers_icon_search')}
          @input=${(event: Event) => {
            this.query = (event.target as HTMLInputElement).value;
          }}
        />
      </label>
      ${
        this.start
          ? html`<p class="start-line">
              ${this.text('editor_pickers_icon_start', { name: this.nameOf(this.start) })}
            </p>`
          : nothing
      }
      <div class="icons">
        ${shown.map(
          ({ icon, name }) =>
            html`<button
              type="button"
              class=${icon === this.start ? 'start' : ''}
              title=${name}
              aria-label=${name}
              aria-pressed=${icon === picked ? 'true' : 'false'}
              @click=${() => {
                this.picked = icon;
              }}
            >
              ${iconSvg(icon)}
            </button>`,
        )}
        ${
          shown.length === 0
            ? html`<p class="none">${this.text('editor_pickers_icon_none')}</p>`
            : nothing
        }
      </div>
      <div class="actions">
        <button class="btn cancel" type="button" @click=${() => this.cancel()}>
          ${this.text('editor_pickers_cancel')}
        </button>
        <button class="btn primary choose" type="button" @click=${() => this.choose()}>
          ${this.text('editor_pickers_choose')}
        </button>
      </div>
    </div>`;
  }

  private cancel() {
    withMotion('window-out', () =>
      this.dispatchEvent(
        new CustomEvent('zellige-ed-icon-cancel', { bubbles: true, composed: true }),
      ),
    );
  }

  // The icon the device starts with is never written: the tile follows its domain again.
  private choose() {
    const icon = this.picked === this.start ? undefined : this.picked;
    withMotion('window-out', () =>
      this.dispatchEvent(
        new CustomEvent('zellige-ed-icon-chosen', {
          detail: { icon },
          bubbles: true,
          composed: true,
        }),
      ),
    );
  }
}

if (!customElements.get('zellige-ed-icon-picker')) {
  customElements.define('zellige-ed-icon-picker', ZelligeEdIconPicker);
}
