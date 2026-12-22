// The settings of the page « Maison », under its preview (FR-039; mockup ED-9): shared with the
// other screens, or own to this one, and the weather of its header; folded under them, the
// screens that show it and what a cell of a room does (specs/005-simplified-screens). The way
// back to the shared page asks first, since it loses the own page. It changes nothing itself:
// each choice is an event.
import { css, html, LitElement, nothing } from 'lit';

import { nameOf } from '@zellige/shared/draw/shown';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Format } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import { editorStyles } from '../../styles';
import type { SaveStatus } from '../../saving';
import '../../status';
import '../pages/confirm';

export class ZelligeEdHomePage extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    /** The page is the shared one (and not the own page of this screen). */
    common: { attribute: false },
    /** The names of the screens that show the shared page, this one first if it does. */
    shownOn: { attribute: false },
    screenName: { attribute: false },
    /** How many screens there are besides this one. */
    others: { attribute: false },
    weather: { attribute: false },
    /** The weather entities of the house. */
    weathers: { attribute: false },
    /** How the shared page is being written, and whether it was changed elsewhere. */
    status: { attribute: false },
    /** The format of the screen, and whether its shared page still follows the square one. */
    format: { attribute: false },
    follows: { attribute: false },
    asking: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      h2 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }
      p {
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.4;
      }
      .label {
        font-size: 13px;
        color: var(--ed-muted);
      }
      .mode {
        display: inline-flex;
        align-self: flex-start;
        padding: 4px;
        border-radius: 14px;
        background: var(--ed-surface);
      }
      .mode button {
        min-height: 44px;
        padding: 0 16px;
        border: 0;
        border-radius: 10px;
        background: none;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .mode button[aria-pressed='true'] {
        background: var(--ed-line);
        color: var(--ed-text);
      }
      summary {
        min-height: 44px;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 44px;
        cursor: pointer;
      }
      details > * + * {
        margin-top: 8px;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .chips li {
        padding: 4px 10px;
        border-radius: 999px;
        background: var(--ed-line);
        font-size: 13px;
      }
      select {
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        font: inherit;
      }
      .banner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        padding: 10px 12px;
        border: 1px solid var(--ed-danger);
        border-radius: 10px;
      }
      .banner p {
        flex: 1;
        color: var(--ed-text);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare common?: boolean;

  declare shownOn?: string[];

  /** The screen that is open: the room its panel hides from the page. */
  declare screenName?: string;

  declare others?: number;

  declare weather?: string | null;

  declare weathers?: string[];

  declare status?: SaveStatus | undefined;

  declare format?: Format;

  declare follows?: boolean;

  declare private asking: boolean;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const common = this.common ?? true;
    const hint = common ? this.commonHint() : this.text('editor_home_own_hint');
    return html`<h2>
        ${this.text('editor_home_settings')}
        ${
          common
            ? html`<zellige-ed-status
                .status=${this.status}
                .localize=${this.localize}
              ></zellige-ed-status>`
            : nothing
        }
      </h2>
      ${this.status?.state === 'conflict' && common ? this.banner() : nothing}
      <div class="mode" role="group" aria-label=${this.text('editor_home_mode')}>
        <button type="button" aria-pressed=${common ? 'true' : 'false'} @click=${this.share}>
          ${this.text('editor_home_common')}
        </button>
        <button type="button" aria-pressed=${common ? 'false' : 'true'} @click=${this.keep}>
          ${this.text('editor_home_own')}
        </button>
      </div>
      ${this.renderWeather()}
      <details>
        <summary>${this.text('editor_home_details')}</summary>
        <p>${hint}</p>
        ${
          common && (this.format ?? 'square') !== 'square'
            ? html`<p class="per-format">
                ${this.text(this.follows ? 'editor_format_home_follows' : 'editor_format_home_apart')}
              </p>`
            : nothing
        }
        ${
          common
            ? html`<p class="label">${this.text('editor_home_shown_on')}</p>
                <ul class="chips">
                  ${(this.shownOn ?? []).map((name) => html`<li>${name}</li>`)}
                </ul>`
            : nothing
        }
        ${
          // A count of all screens says nothing about the page of one format: the chips do.
          common && (this.format ?? 'square') !== 'square'
            ? nothing
            : html`<p>
                ${this.text(
                  (this.others ?? 0) === 1 ? 'editor_home_others_one' : 'editor_home_others_many',
                  { count: this.others ?? 0 },
                )}
              </p>`
        }
        <p>${this.text('editor_home_note')}</p>
        ${
          this.screenName
            ? html`<p>${this.text('editor_home_hidden_hint', { name: this.screenName })}</p>`
            : nothing
        }
      </details>
      ${
        this.asking
          ? html`<zellige-ed-confirm
              .heading=${this.text('editor_home_own_title')}
              .body=${this.text('editor_home_own_lost')}
              .yes=${this.text('editor_home_own_yes')}
              .no=${this.text('editor_home_own_keep')}
              @zellige-ed-confirm-yes=${this.confirmed}
              @zellige-ed-confirm-no=${this.dropped}
            ></zellige-ed-confirm>`
          : nothing
      }`;
  }

  private commonHint(): string {
    const others = (this.shownOn ?? []).slice(1);
    if (others.length === 0) return this.text('editor_home_common_alone');
    const names = new Intl.ListFormat(this.hass?.language, { type: 'conjunction' }).format(others);
    return this.text('editor_home_common_hint', { names });
  }

  private banner() {
    return html`<div class="banner" role="alert">
      <p>
        <strong>${this.text('editor_home_conflict')}</strong>
        ${this.text('editor_home_conflict_hint')}
      </p>
      <button class="btn reload" type="button" @click=${() => this.fire('zellige-ed-home-reload')}>
        ${this.text('editor_common_reload')}
      </button>
    </div>`;
  }

  private renderWeather() {
    const ids = this.weathers ?? [];
    if (ids.length === 0) return html`<p>${this.text('editor_home_weather_none')}</p>`;
    // The wall takes the first when none is chosen.
    const chosen = this.weather ?? ids[0];
    return html`<label class="label">
      ${this.text('editor_home_weather')}
      <select
        @change=${(event: Event) =>
          this.fire('zellige-ed-home-weather', {
            weather: (event.target as HTMLSelectElement).value,
          })}
      >
        ${ids.map(
          (id) =>
            html`<option value=${id} ?selected=${id === chosen}>
              ${this.hass?.states?.[id] ? nameOf(this.hass, this.hass.states[id]!) : id}
            </option>`,
        )}
      </select>
    </label>`;
  }

  private readonly keep = () => {
    if (this.common) this.fire('zellige-ed-home-mode', { own: true });
  };

  // Going back loses the own page: it is asked before.
  private readonly share = () => {
    if (!this.common) this.asking = true;
  };

  private readonly confirmed = (event: Event) => {
    event.stopPropagation();
    this.asking = false;
    this.fire('zellige-ed-home-mode', { own: false });
  };

  private readonly dropped = (event: Event) => {
    event.stopPropagation();
    this.asking = false;
  };

  private fire(type: string, detail: unknown = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-home-page')) {
  customElements.define('zellige-ed-home-page', ZelligeEdHomePage);
}
