// The state of the panels of a screen, in the words of the mockups (ED-1, ED-5; FR-047): a pill
// « Online », « Offline for 2 h » or « No panel », and under it the name of the panel and when it
// was heard. In a line of the list or of the settings it is compact: a dot and the words.
import { css, html, LitElement, nothing } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';
import type { WallPanel } from '@zellige/shared/websocket/panels-subscribe';

import { editorStyles } from '../styles';
import {
  ageOf,
  agoText,
  nameOfPanel,
  type Presence,
  presenceOf,
  type PanelsState,
} from './presence';

// The seconds on the line do not need to move faster than the panel signals.
const REFRESH = 5000;

export class ZelligeEdPresence extends LitElement {
  static override properties = {
    localize: { attribute: false },
    panels: { attribute: false },
    screenId: { attribute: false },
    panelId: { attribute: false },
    compact: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      .pill {
        display: inline-block;
        padding: 2px 10px;
        border: 1px solid var(--ed-line);
        border-radius: 999px;
        background: var(--ed-surface);
        color: var(--ed-muted);
        font-size: 13px;
        font-weight: 600;
      }
      .pill.online {
        border-color: currentColor;
        color: var(--ed-saved);
      }
      .short {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: var(--ed-muted);
        font-size: 14px;
      }
      .dot {
        flex: none;
        width: 8px;
        height: 8px;
        border-radius: 50%;
      }
      .online .dot {
        background: var(--ed-saved);
      }
      .offline .dot {
        background: var(--ed-notice-text);
      }
      .detail {
        margin: 4px 0 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
    `,
  ];

  /** Where the panels stand: nothing is said before the first event comes in. */
  declare panels?: PanelsState;

  declare localize?: Localize;

  /** The panels that show this screen. */
  declare screenId?: string;

  /** Or this one panel. */
  declare panelId?: string;

  declare compact?: boolean;

  private timer: ReturnType<typeof setInterval> | undefined;

  private readonly text = sayer(() => this.localize);

  override connectedCallback() {
    super.connectedCallback();
    this.timer = setInterval(() => this.requestUpdate(), REFRESH);
  }

  override disconnectedCallback() {
    clearInterval(this.timer);
    this.timer = undefined;
    super.disconnectedCallback();
  }

  protected override render() {
    const state = this.panels;
    if (!state) return nothing;
    const present = presenceOf(state, (panel) =>
      this.panelId !== undefined ? panel.id === this.panelId : panel.screen_id === this.screenId,
    );
    if (this.compact) return this.renderShort(present);
    if (present.kind === 'none')
      return html`<span class="pill">${this.text('editor_panels_none')}</span>`;
    if (present.kind === 'online') {
      return html`<span class="pill online">${this.text('editor_panels_online')}</span>
        <p class="detail">${this.online(state, present.online)}</p>`;
    }
    return html`<span class="pill"
        >${this.text('editor_panels_offline_since', { ago: agoText(present.since, this.text) })}</span
      >
      <p class="detail">${this.names(present.panels)}</p>`;
  }

  private renderShort(present: Presence) {
    if (present.kind === 'none') {
      return html`<span class="short">${this.text('editor_panels_none')}</span>`;
    }
    const words =
      present.kind === 'online'
        ? this.text('editor_panels_online')
        : this.text('editor_panels_offline_since', { ago: agoText(present.since, this.text) });
    return html`<span class="short ${present.kind}">
      <span class="dot" aria-hidden="true"></span>${words}
    </span>`;
  }

  private online(state: PanelsState, online: WallPanel[]) {
    if (online.length > 1) {
      return this.text('editor_panels_online_many', { count: online.length });
    }
    const [panel] = online;
    return this.text('editor_panels_seen', {
      name: nameOfPanel(panel!, this.text),
      ago: agoText(ageOf(state, panel!), this.text),
    });
  }

  private names(panels: WallPanel[]) {
    return panels.length > 1
      ? this.text('editor_panels_known_many', { count: panels.length })
      : nameOfPanel(panels[0]!, this.text);
  }
}

if (!customElements.get('zellige-ed-presence')) {
  customElements.define('zellige-ed-presence', ZelligeEdPresence);
}
