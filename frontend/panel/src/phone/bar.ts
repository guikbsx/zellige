// The bar at the bottom of an open screen on a phone (FR-054; mockup ED-15): the page, the
// devices with how many are not placed yet, the suggestions with how many wait, and the
// settings of the screen. It changes nothing itself: a choice is an event the screen answers.
import { css, html, LitElement, nothing, svg, type TemplateResult } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer, type PlainKey, type ValuedKey } from '@zellige/shared/strings';

import { iconSvg } from '../icon';
import { editorStyles } from '../styles';

export type Section = 'page' | 'devices' | 'suggestions' | 'settings';

/** The height of the bar, which the screen leaves room for (the toast of a removal, the page). */
export const BAR_HEIGHT = 60;

interface Item {
  section: Section;
  label: PlainKey;
  /** The label that a screen reader reads when there is a number to say. */
  counted?: ValuedKey;
  icon: () => TemplateResult;
}

// Two drawings that Zellige's own icons do not have: a list, and the sparkle of an idea.
const LIST = svg`<path d="M8 7h11M8 12h11M8 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01" />`;
const SPARKLE = svg`<path d="M12 4l1.8 4.7 4.7 1.8-4.7 1.8L12 17l-1.8-4.7-4.7-1.8 4.7-1.8z" />`;
const drawn = (body: TemplateResult) => () =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

const ITEMS: Item[] = [
  { section: 'page', label: 'editor_phone_page', icon: () => iconSvg('ui-grid') },
  {
    section: 'devices',
    label: 'editor_phone_devices',
    counted: 'editor_phone_devices_count',
    icon: drawn(LIST),
  },
  {
    section: 'suggestions',
    label: 'editor_phone_suggestions',
    counted: 'editor_phone_suggestions_count',
    icon: drawn(SPARKLE),
  },
  { section: 'settings', label: 'editor_phone_settings', icon: () => iconSvg('ui-settings') },
];

export class ZelligeEdBar extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** The one in front: « settings » is a place to go, never the one in front. */
    section: { attribute: false },
    devices: { attribute: false },
    suggestions: { attribute: false },
    sections: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        position: fixed;
        right: 0;
        bottom: 0;
        left: 0;
        z-index: 4;
        padding-bottom: env(safe-area-inset-bottom);
        border-top: 1px solid var(--ed-line);
        background: var(--ed-surface);
      }
      nav {
        display: flex;
        height: ${BAR_HEIGHT}px;
      }
      button {
        display: flex;
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        min-width: 0;
        padding: 0 2px;
        border: 0;
        border-radius: 0;
        background: none;
        color: var(--ed-muted);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      button[aria-current='page'] {
        color: var(--ed-text);
      }
      button:focus-visible {
        outline-offset: -4px;
      }
      .glyph {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 52px;
        height: 28px;
        border-radius: 14px;
      }
      [aria-current='page'] .glyph {
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      svg {
        width: 22px;
        height: 22px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .count {
        position: absolute;
        top: -6px;
        left: 50%;
        box-sizing: border-box;
        min-width: 18px;
        height: 18px;
        margin-left: 6px;
        padding: 0 5px;
        border-radius: 9px;
        background: var(--ed-text);
        color: var(--ed-bg);
        font-size: 11px;
        font-weight: 700;
        line-height: 18px;
        text-align: center;
      }
      .label {
        max-width: 100%;
        overflow-wrap: anywhere;
        text-align: center;
        line-height: 1.1;
      }
    `,
  ];

  declare localize?: Localize;

  declare section?: Section;

  declare devices?: number;

  declare suggestions?: number;

  /** What the bar offers; all four when it is not said (a draft has no settings to open). */
  declare sections?: Section[];

  private readonly text = sayer(() => this.localize);

  protected override render() {
    return html`<nav aria-label=${this.text('editor_phone_bar')}>
      ${ITEMS.filter((item) => !this.sections || this.sections.includes(item.section)).map((item) =>
        this.renderItem(item),
      )}
    </nav>`;
  }

  private renderItem({ section, label, counted, icon }: Item) {
    const count =
      section === 'devices' ? this.devices : section === 'suggestions' ? this.suggestions : 0;
    const name = count && counted ? this.text(counted, { count }) : this.text(label);
    return html`<button
      type="button"
      aria-label=${name}
      aria-current=${this.section === section ? 'page' : nothing}
      @click=${() => this.choose(section)}
    >
      <span class="glyph">
        ${icon()} ${count ? html`<span class="count" aria-hidden="true">${count}</span>` : nothing}
      </span>
      <span class="label">${this.text(label)}</span>
    </button>`;
  }

  private choose(section: Section) {
    this.dispatchEvent(
      new CustomEvent('zellige-ed-bar', { detail: { section }, bubbles: true, composed: true }),
    );
  }
}

if (!customElements.get('zellige-ed-bar')) {
  customElements.define('zellige-ed-bar', ZelligeEdBar);
}
