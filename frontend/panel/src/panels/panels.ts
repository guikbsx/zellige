// « Connect a panel » (US8, FR-046 to FR-048; mockup ED-10; specs/005-simplified-screens,
// FR-025): four short steps, one action forward, then the panels the editor knows, each with its
// name and its ways out folded (specs/006-home-screens, FR-050 and FR-051). The wall has one address for every panel (R15): the panel keeps the
// screen that is touched on it, so the screen chosen here only says what this page waits for.
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import { HOME_SCREEN_ID } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import { getAccountsSummary } from '@zellige/shared/websocket/accounts-summary';
import { renamePanel } from '@zellige/shared/websocket/panels-rename';
import type { WallPanel } from '@zellige/shared/websocket/panels-subscribe';

import { iconStyles, iconSvg } from '../icon';
import { backButton, backStyles, pageBarStyles, srStyles } from '../look';
import { goBack } from '../route';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import './action';
import './line';
import { nameOfPanel } from './presence';

/** The path of the wall: a permanent name (contracts/names.md). */
const WALL_PATH = '/zellige_wall';

/** Where Home Assistant lists the people, and their accounts. Opened in the whole window. */
const PEOPLE_PATH = '/config/person';

const COPIED_FOR = 2000;
const NAME_MAX = 40;

type Accounts = 'checking' | 'found' | 'missing' | 'unknown';

export class ZelligeEdPanels extends LitElement {
  static override properties = {
    backName: { attribute: false },
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    accounts: { state: true },
    chosen: { state: true },
    copied: { state: true },
    drafts: { state: true },
    failed: { state: true },
    arrivedId: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    srStyles,
    pageBarStyles,
    backStyles,
    css`
      :host {
        display: block;
        max-width: 640px;
        margin: 0 auto;
      }
      header.top {
        margin: 0 0 8px;
        padding: 0;
        border: 0;
      }
      h1.title {
        margin: 8px 0 0;
        font-size: 28px;
        font-weight: 700;
      }
      h2 {
        margin: 0 0 4px;
        font-size: 16px;
        font-weight: 600;
      }
      p {
        margin: 0 0 8px;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      .steps {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
        margin: 20px 0;
        padding: 0;
        list-style: none;
      }
      .step {
        display: flex;
        gap: 14px;
        padding: 16px;
        border-radius: 16px;
        background: var(--ed-surface);
      }
      .mark {
        display: grid;
        flex: 0 0 28px;
        height: 28px;
        place-items: center;
        border: 1px solid var(--ed-line);
        border-radius: 50%;
        font-size: 13px;
        font-weight: 600;
      }
      .done .mark {
        border-color: var(--ed-saved);
        color: var(--ed-saved);
      }
      .body {
        flex: 1 1 auto;
        min-width: 0;
      }
      .address,
      .name {
        display: flex;
        gap: 8px;
        margin: 8px 0;
      }
      input,
      select {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-bg);
        color: var(--ed-text);
        font: inherit;
        font-size: 14px;
      }
      select {
        width: 100%;
        margin: 8px 0;
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: default;
      }
      a {
        color: var(--ed-text);
        font-size: 14px;
        font-weight: 600;
      }
      .waiting {
        display: flex;
        align-items: center;
        gap: 10px;
        color: var(--ed-text);
        font-size: 14px;
      }
      .spinner {
        flex: 0 0 16px;
        height: 16px;
        border: 2px solid var(--ed-line);
        border-top-color: var(--ed-text);
        border-radius: 50%;
        animation: turn 1s linear infinite;
      }
      @keyframes turn {
        to {
          transform: rotate(360deg);
        }
      }
      .problem {
        color: var(--ed-danger);
      }
      .footer {
        display: flex;
        justify-content: flex-end;
      }
      .known {
        margin-top: 32px;
      }
      .known ul {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
        margin: 12px 0 0;
        padding: 0;
        list-style: none;
      }
      .known li {
        padding: 4px 16px;
        border-radius: 16px;
        background: var(--ed-surface);
      }
      .known summary {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        min-height: 56px;
        cursor: pointer;
      }
      .known summary p {
        margin: 0;
      }
      /* The row opens: its name, and the ways out. */
      .known .chevron {
        display: inline-flex;
        margin-left: auto;
        color: var(--ed-muted);
      }
      .known details[open] .chevron {
        transform: rotate(90deg);
      }
      .ways {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 12px;
      }
      .waiting-list {
        color: var(--ed-muted);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  /** Where the way back leads, by name. */
  declare backName?: string;

  declare state?: EditorState;

  declare private accounts: Accounts;

  /** The screen this page waits for; the first one until another is picked. */
  declare private chosen: string | undefined;

  declare private copied: boolean;

  /** What was typed in a name, by panel, until it is saved. */
  declare private drafts: Record<string, string>;

  /** The panel whose last change did not go through. */
  declare private failed: string | undefined;

  /** The panel this page saw arrive, or change its screen, since it opened. */
  declare private arrivedId: string | undefined;

  /** Where each panel stood when the page opened: what has moved since is « arrived ». */
  private opened: Map<string, string | null> | undefined;

  private asked = false;

  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.accounts = 'checking';
    this.copied = false;
    this.drafts = {};
  }

  override disconnectedCallback() {
    clearTimeout(this.copiedTimer);
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('hass') && this.hass && !this.asked) {
      this.asked = true;
      void this.checkAccounts(this.hass);
    }
    const panels = this.state?.panels?.panels;
    if (!panels) return;
    this.opened ??= new Map(panels.map((panel) => [panel.id, panel.screen_id]));
    if (this.arrivedId) return;
    // A panel that was unlinked has moved too, and is not one that arrives.
    const arrived = panels.find(
      (panel) =>
        !this.opened!.has(panel.id) ||
        (panel.screen_id !== null && this.opened!.get(panel.id) !== panel.screen_id),
    );
    if (arrived) this.arrivedId = arrived.id;
  }

  protected override render() {
    const layout = this.state?.layout;
    // « Maison » is a screen a panel may show too.
    const screens = [
      ...(layout?.screens ?? []),
      ...(this.state?.home?.rooms.length
        ? [{ id: HOME_SCREEN_ID, name: this.text('wall_home') }]
        : []),
    ];
    const screen = screens.find((one) => one.id === this.chosen) ?? screens[0];
    const panels = this.state?.panels?.panels ?? [];
    const arrived = panels.find((panel) => panel.id === this.arrivedId);
    return html`
      <header class="top">${backButton(this.text, this.backName, () => goBack(this))}</header>
      <h1 class="title">${this.text('editor_panels_title')}</h1>
      <ol class="steps">
        ${this.renderAccount()} ${this.renderScreen(screen?.id, screens)}
        ${this.renderAddress(!arrived)} ${this.renderWaiting(screen?.name, arrived)}
      </ol>
      <div class="footer">
        <button class=${arrived ? 'btn primary' : 'btn'} type="button" @click=${() => goBack(this)}>
          ${this.text(arrived ? 'editor_panels_done' : 'editor_panels_later')}
        </button>
      </div>
      ${this.renderKnown(panels.filter((panel) => panel.id !== this.arrivedId))}
    `;
  }

  private renderAccount() {
    const found = this.accounts === 'found';
    return html`<li class=${found ? 'step done' : 'step'}>
      <span class="mark" aria-hidden="true">${found ? '✓' : '1'}</span>
      <div class="body">
        <h2>${this.text('editor_panels_account_title')}</h2>
        <p>
          ${
            {
              checking: this.text('editor_panels_account_checking'),
              found: this.text('editor_panels_account_found'),
              missing: this.text('editor_panels_account_missing'),
              unknown: this.text('editor_panels_account_unknown'),
            }[this.accounts]
          }
        </p>
        ${
          found || this.accounts === 'checking'
            ? nothing
            : html`<a href=${PEOPLE_PATH} target="_top">
                ${this.text('editor_panels_account_open')}
              </a>`
        }
      </div>
    </li>`;
  }

  private renderScreen(
    chosen: string | undefined,
    screens: ReadonlyArray<{ id: string; name: string }>,
  ) {
    return html`<li class=${chosen ? 'step done' : 'step'}>
      <span class="mark" aria-hidden="true">${chosen ? '✓' : '2'}</span>
      <div class="body">
        <h2>${this.text('editor_panels_screen_title')}</h2>
        ${
          chosen
            ? html`<select
                  aria-label=${this.text('editor_panels_screen_title')}
                  @change=${(event: Event) =>
                    (this.chosen = (event.target as HTMLSelectElement).value)}
                >
                  ${screens.map(
                    (screen) =>
                      html`<option value=${screen.id} ?selected=${screen.id === chosen}>
                        ${screen.name}
                      </option>`,
                  )}
                </select>
                <p>${this.text('editor_panels_screen_hint')}</p>`
            : html`<p>${this.text('editor_panels_screen_none')}</p>`
        }
      </div>
    </li>`;
  }

  // Copying the address is the one action of the page until the panel is there.
  private renderAddress(forward: boolean) {
    return html`<li class="step">
      <span class="mark" aria-hidden="true">3</span>
      <div class="body">
        <h2>${this.text('editor_panels_address_title')}</h2>
        <div class="address">
          <input
            readonly
            .value=${this.address()}
            aria-label=${this.text('editor_panels_address_title')}
            @focus=${(event: Event) => (event.target as HTMLInputElement).select()}
          />
          <button
            class=${forward ? 'btn primary' : 'btn'}
            type="button"
            @click=${() => void this.copy()}
          >
            ${this.text(this.copied ? 'editor_panels_copied' : 'editor_panels_copy')}
          </button>
        </div>
        <p>${this.text('editor_panels_address_hint')}</p>
      </div>
    </li>`;
  }

  private renderWaiting(screenName: string | undefined, arrived: WallPanel | undefined) {
    return html`<li class=${arrived ? 'step done' : 'step'}>
      <span class="mark" aria-hidden="true">${arrived ? '✓' : '4'}</span>
      <div class="body">
        <h2>${this.text('editor_panels_waiting_title')}</h2>
        ${arrived ? this.renderArrived(arrived) : this.renderWait(screenName)}
      </div>
    </li>`;
  }

  private renderWait(screenName: string | undefined) {
    return html`<div class="waiting" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span
        >${
          screenName
            ? this.text('editor_panels_waiting_screen', { screen: screenName })
            : this.text('editor_panels_waiting_hint')
        }</span
      >
    </div>`;
  }

  private renderArrived(panel: WallPanel) {
    const name = nameOfPanel(panel, this.text);
    const shown = this.screenName(panel);
    return html`<p class="waiting" role="status">
        ${
          shown
            ? this.text('editor_panels_arrived_screen', { name, screen: shown })
            : this.text('editor_panels_arrived_idle', { name })
        }
      </p>
      ${this.renderName(panel)}`;
  }

  private renderName(panel: WallPanel) {
    const typed = this.drafts[panel.id];
    const dirty = typed !== undefined && typed.trim() !== (panel.name ?? '');
    return html`<div class="name">
        <input
          .value=${typed ?? panel.name ?? ''}
          maxlength=${NAME_MAX}
          placeholder=${this.text('editor_panels_default_name', { number: panel.number })}
          aria-label=${this.text('editor_panels_name_label')}
          @input=${(event: Event) =>
            (this.drafts = {
              ...this.drafts,
              [panel.id]: (event.target as HTMLInputElement).value,
            })}
        />
        <button class="btn" type="button" ?disabled=${!dirty} @click=${() => void this.save(panel)}>
          ${this.text('editor_panels_name_save')}
        </button>
      </div>
      ${this.failure(panel.id)}`;
  }

  private renderKnown(panels: WallPanel[]) {
    if (!panels.length) return nothing;
    return html`<section class="known">
      <h2>${this.text('editor_panels_known_title')}</h2>
      <ul>
        ${panels.map((panel) => this.renderKnownPanel(panel))}
      </ul>
    </section>`;
  }

  private renderKnownPanel(panel: WallPanel) {
    const shown = this.screenName(panel);
    return html`<li>
      <details>
        <summary>
          <zellige-ed-presence
            .localize=${this.localize}
            .panels=${this.state?.panels}
            .panelId=${panel.id}
          ></zellige-ed-presence>
          <p class="waiting-list">
            ${
              shown
                ? this.text('editor_panels_shows', { screen: shown })
                : this.text('editor_panels_shows_none')
            }
          </p>
          <span class="chevron" aria-hidden="true">${iconSvg('ui-chevron')}</span>
        </summary>
        ${this.renderName(panel)}
        <div class="ways">
          ${panel.screen_id ? this.renderWay('dissociate', panel, shown) : nothing}
          ${this.renderWay('delete', panel, shown)}
        </div>
      </details>
    </li>`;
  }

  private renderWay(kind: 'delete' | 'dissociate', panel: WallPanel, shown: string | undefined) {
    return html`<zellige-ed-panel-action
      .hass=${this.hass}
      .localize=${this.localize}
      .kind=${kind}
      .panel=${panel}
      .screenName=${shown}
    ></zellige-ed-panel-action>`;
  }

  private failure(id: string) {
    return this.failed === id
      ? html`<p class="problem" role="alert">${this.text('editor_panels_failed')}</p>`
      : nothing;
  }

  private screenName(panel: WallPanel): string | undefined {
    if (panel.screen_id === HOME_SCREEN_ID) return this.text('wall_home');
    return this.state?.layout?.screens.find((screen) => screen.id === panel.screen_id)?.name;
  }

  private address(): string {
    const origin = window.location.origin;
    return `${origin.startsWith('http') ? origin : ''}${WALL_PATH}`;
  }

  private async checkAccounts(hass: Hass) {
    try {
      const { has_non_admin: found } = await getAccountsSummary(hass);
      this.accounts = found ? 'found' : 'missing';
    } catch {
      // Not an administrator, or Zellige is not loaded: the step still says what is needed.
      this.accounts = 'unknown';
    }
  }

  private async copy() {
    try {
      await navigator.clipboard.writeText(this.address());
    } catch {
      // No clipboard on a page that is not secure: the address is selected, to copy by hand.
      this.renderRoot.querySelector<HTMLInputElement>('.address input')?.select();
      return;
    }
    this.copied = true;
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => (this.copied = false), COPIED_FOR);
  }

  private async save(panel: WallPanel) {
    if (!this.hass) return;
    const typed = (this.drafts[panel.id] ?? '').trim();
    this.failed = undefined;
    try {
      await renamePanel(this.hass, panel.id, typed || null);
      this.drafts = Object.fromEntries(
        Object.entries(this.drafts).filter(([id]) => id !== panel.id),
      );
    } catch {
      this.failed = panel.id;
    }
  }
}

if (!customElements.get('zellige-ed-panels')) {
  customElements.define('zellige-ed-panels', ZelligeEdPanels);
}
