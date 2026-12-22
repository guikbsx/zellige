// The zone on the right while a tile is being moved (mockup ED-6): what would happen said in a
// sentence that a screen reader reads out at each step, and a way to do all of it without
// dragging: the four directions, the page, « Place it here » and « Cancel the move ». Folded
// under them, the four cases, the one the pointer is on lit. It changes nothing itself; each
// button is an event.
import { css, html, LitElement, nothing } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import { sayer, type PlainKey } from '@zellige/shared/strings';

import type { Direction } from '../keys';
import { editorStyles } from '../styles';
import type { Rule } from './moves';

const RULES: ReadonlyArray<{ rule: Rule; key: PlainKey }> = [
  { rule: 'free', key: 'editor_drag_rule_free' },
  { rule: 'swap', key: 'editor_drag_rule_swap' },
  { rule: 'other', key: 'editor_drag_rule_other' },
  { rule: 'page', key: 'editor_drag_rule_page' },
];

const DIRECTIONS: ReadonlyArray<{ direction: Direction; key: PlainKey; glyph: string }> = [
  { direction: 'up', key: 'editor_drag_up', glyph: '↑' },
  { direction: 'left', key: 'editor_drag_left', glyph: '←' },
  { direction: 'right', key: 'editor_drag_right', glyph: '→' },
  { direction: 'down', key: 'editor_drag_down', glyph: '↓' },
];

export class ZelligeEdMove extends LitElement {
  static override properties = {
    localize: { attribute: false },
    /** « Move Plafonnier » */
    heading: { attribute: false },
    /** What would happen now. */
    now: { attribute: false },
    /** The case that the target is in. */
    rule: { attribute: false },
    /** The target is refused. */
    refused: { attribute: false },
    /** The target can be placed: « Place it here » is available. */
    ready: { attribute: false },
    pages: { attribute: false },
    /** The key the move was started with: the hint of the keys is shown for it. */
    keyboard: { attribute: false },
    /** Only what is said: a drag by a finger has no use for the buttons, and no room for them. */
    compact: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      h2 {
        margin: 0 0 12px;
        font-size: 15px;
      }
      summary {
        min-height: 44px;
        margin-top: 8px;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 44px;
        cursor: pointer;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        padding: 8px 10px;
        border-radius: 8px;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.4;
      }
      li[aria-current='true'] {
        background: var(--ed-surface);
        color: var(--ed-text);
        box-shadow: inset 0 0 0 2px var(--ed-accent-edge);
      }
      li[aria-current='true'].refused {
        box-shadow: inset 0 0 0 2px var(--ed-danger);
      }
      .now {
        margin: 12px 0 0;
        min-height: 2.8em;
        font-weight: 600;
        line-height: 1.4;
      }
      .now.refused {
        color: var(--ed-danger);
      }
      .pad {
        display: grid;
        grid-template-columns: repeat(3, 44px);
        grid-template-rows: repeat(2, 44px);
        gap: 6px;
        margin: 12px 0;
      }
      .pad .up {
        grid-column: 2;
        grid-row: 1;
      }
      .pad .left {
        grid-column: 1;
        grid-row: 2;
      }
      .pad .down {
        grid-column: 2;
        grid-row: 2;
      }
      .pad .right {
        grid-column: 3;
        grid-row: 2;
      }
      .btn {
        min-width: 44px;
        min-height: 44px;
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 8px;
      }
      .hint,
      .note {
        margin: 12px 0 0;
        color: var(--ed-muted);
        font-size: 12px;
        line-height: 1.4;
      }
    `,
  ];

  declare localize?: Localize;

  declare heading?: string;

  declare now?: string;

  declare rule?: Rule | undefined;

  declare refused?: boolean;

  declare ready?: boolean;

  declare pages?: number;

  declare keyboard?: boolean;

  declare compact?: boolean;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const sentence = html`<h2>${this.heading ?? ''}</h2>
      <p class="now ${this.refused ? 'refused' : ''}" role="status" aria-live="polite">
        ${this.now ?? ''}
      </p>`;
    if (this.compact) return sentence;
    return html`${sentence}
      <div class="pad" role="group" aria-label=${this.text('editor_drag_pad')}>
        ${DIRECTIONS.map(
          ({ direction, key, glyph }) =>
            html`<button
              class="btn ${direction}"
              type="button"
              aria-label=${this.text(key)}
              @click=${() => this.fire('zellige-ed-move-step', { direction })}
            >
              ${glyph}
            </button>`,
        )}
      </div>
      <div class="row">
        ${
          (this.pages ?? 1) > 1
            ? html`<button
                  class="btn page-prev"
                  type="button"
                  @click=${() => this.fire('zellige-ed-move-page', { delta: -1 })}
                >
                  ${this.text('editor_drag_page_prev')}
                </button>
                <button
                  class="btn page-next"
                  type="button"
                  @click=${() => this.fire('zellige-ed-move-page', { delta: 1 })}
                >
                  ${this.text('editor_drag_page_next')}
                </button>`
            : nothing
        }
      </div>
      <div class="row">
        <button
          class="btn primary drop"
          type="button"
          ?disabled=${!this.ready}
          @click=${() => this.fire('zellige-ed-move-drop')}
        >
          ${this.text('editor_drag_drop')}
        </button>
        <button
          class="btn cancel"
          type="button"
          @click=${() => this.fire('zellige-ed-move-cancel')}
        >
          ${this.text('editor_drag_cancel')}
        </button>
      </div>
      <details>
        <summary>${this.text('editor_drag_rules_title')}</summary>
        <ul>
          ${RULES.map(
            ({ rule, key }) =>
              html`<li
                class=${rule === this.rule && this.refused ? 'refused' : ''}
                aria-current=${rule === this.rule ? 'true' : 'false'}
              >
                ${this.text(key)}
              </li>`,
          )}
        </ul>
        <p class="note">${this.text('editor_drag_rules_note')}</p>
      </details>
      ${this.keyboard ? html`<p class="hint">${this.text('editor_drag_keys_hint')}</p>` : nothing}`;
  }

  private fire(type: string, detail: unknown = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-move')) {
  customElements.define('zellige-ed-move', ZelligeEdMove);
}
