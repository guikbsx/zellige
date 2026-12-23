// « Make it a dashboard » (specs/007, FR-031, FR-038; mockup): a title, an icon, the sidebar
// and the accounts, then Home Assistant holds the dashboard and manages it like the others.
// When it refuses, the window says how to add one from Home Assistant instead. It writes
// nothing of Zellige.
import { css, html, LitElement, nothing } from 'lit';

import { createDashboard } from '@zellige/shared/dashboards';
import type { Hass, Localize } from '@zellige/shared/hass';
import { openDashboard, openDashboardSettings } from '@zellige/shared/parent';
import { sayer, type PlainKey } from '@zellige/shared/strings';

import { windowStyles } from '../create/new-screen';
import { editorStyles } from '../styles';
import { withMotion } from '../motion';

export const CLOSE = 'zellige-ed-dashboard-close';

/** The page is told to read the dashboards again: one may have been made or deleted. */
export const DASHBOARDS_CHANGED = 'zellige-ed-dashboards';

export function dashboardsChanged(from: Element) {
  from.dispatchEvent(new CustomEvent(DASHBOARDS_CHANGED, { bubbles: true, composed: true }));
}

/** The mosaic of Zellige. */
const ICON = 'mdi:view-grid';

export class ZelligeEdDashboardWindow extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    screenId: { attribute: false },
    name: { attribute: false },
    problem: { state: true },
    busy: { state: true },
    created: { state: true },
  };

  static override styles = [
    editorStyles,
    windowStyles,
    css`
      :host {
        display: contents;
      }
      dialog {
        width: min(480px, calc(100vw - 32px));
      }
      h2 {
        font-size: 20px;
      }
      p {
        margin: 8px 0 0;
        color: var(--ed-muted);
        line-height: 1.5;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 16px;
        color: var(--ed-muted);
        font-size: 13px;
      }
      .field input {
        box-sizing: border-box;
        width: 100%;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        color: var(--ed-text);
        font: inherit;
        font-size: 15px;
      }
      .check {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 44px;
        margin-top: 8px;
        cursor: pointer;
      }
      .check input {
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--ed-accent-edge);
      }
      input:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .failure {
        color: var(--ed-danger);
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 20px;
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare screenId?: string;

  /** The name of the screen: the title proposed. */
  declare name: string;

  declare private problem: PlainKey | undefined;

  declare private busy: boolean;

  /** The address of the dashboard that was made. */
  declare private created: string | undefined;

  private readonly text = sayer(() => this.localize);

  protected override firstUpdated() {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog && !dialog.open) dialog.showModal();
  }

  protected override render() {
    return html`<dialog data-motion="window" aria-labelledby="title" @cancel=${this.onCancel}>
      <div class="sheet">${this.created ? this.renderDone() : this.renderForm()}</div>
    </dialog>`;
  }

  private renderForm() {
    return html`<form @submit=${this.submit} novalidate>
      <h2 id="title">${this.text('editor_dashboard_make')}</h2>
      <p>${this.text('editor_dashboard_explain')}</p>
      <label class="field">
        ${this.text('editor_dashboard_title')}
        <input name="title" type="text" autocomplete="off" .defaultValue=${this.name} />
      </label>
      <label class="field">
        ${this.text('editor_dashboard_icon')}
        <input
          name="icon"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          .defaultValue=${ICON}
        />
      </label>
      <label class="check">
        ${this.text('editor_dashboard_sidebar')}
        <input name="sidebar" type="checkbox" .defaultChecked=${true} />
      </label>
      <label class="check">
        ${this.text('editor_dashboard_admin')}
        <input name="admin" type="checkbox" />
      </label>
      ${
        this.problem
          ? html`<p class="failure" role="alert">${this.text(this.problem)}</p>`
          : nothing
      }
      <div class="row">
        <button class="btn" type="button" ?disabled=${this.busy} @click=${this.close}>
          ${this.text('editor_create_cancel')}
        </button>
        <button class="btn primary" type="submit" ?disabled=${this.busy}>
          ${this.text('editor_dashboard_submit')}
        </button>
      </div>
    </form>`;
  }

  private renderDone() {
    const created = this.created!;
    return html`<h2 id="title" role="status">${this.text('editor_dashboard_created')}</h2>
      <p>${this.text('editor_dashboard_explain')}</p>
      <div class="row">
        <button class="btn" type="button" @click=${this.close}>
          ${this.text('editor_dashboard_close')}
        </button>
        <button class="btn" type="button" @click=${openDashboardSettings}>
          ${this.text('editor_dashboard_manage')}
        </button>
        <button class="btn primary" type="button" @click=${() => openDashboard(created)}>
          ${this.text('editor_dashboard_open')}
        </button>
      </div>`;
  }

  private readonly submit = (event: Event) => {
    event.preventDefault();
    const { hass, screenId } = this;
    if (!hass || !screenId || this.busy) return;
    const field = (name: string) =>
      this.renderRoot.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    const title = field('title').value.trim();
    const icon = field('icon').value.trim();
    if (!title) this.problem = 'editor_dashboard_title_invalid';
    else if (icon && !/^[^\s:]+:[^\s:]+$/.test(icon))
      this.problem = 'editor_dashboard_icon_invalid';
    else {
      this.problem = undefined;
      this.busy = true;
      createDashboard(hass, screenId, {
        title,
        icon,
        sidebar: field('sidebar').checked,
        adminOnly: field('admin').checked,
      }).then(
        (address) => this.done(address),
        () => this.done(undefined),
      );
    }
  };

  private done(address: string | undefined) {
    this.busy = false;
    this.created = address;
    if (!address) this.problem = 'editor_dashboard_failed';
    dashboardsChanged(this);
  }

  private readonly close = () =>
    withMotion('window-out', () => this.dispatchEvent(new CustomEvent(CLOSE)));

  private readonly onCancel = (event: Event) => {
    event.preventDefault();
    if (!this.busy) this.close();
  };
}

if (!customElements.get('zellige-ed-dashboard-window')) {
  customElements.define('zellige-ed-dashboard-window', ZelligeEdDashboardWindow);
}
