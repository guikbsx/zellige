// The keypad of an alarm (FR-012). The code lives in this element and nowhere
// else: it is never put in a command, a property, an attribute or a log, and it
// is erased as it is sent, and when the screen closes.
import { html, LitElement, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { iconBody } from '@zellige/shared/icons';
import { IconFollower } from '@zellige/shared/draw/icon-follower';

import { touch } from '../touch';
import { keypadStyles } from './styles';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** What a keypad shows of a code: a dot for each key. */
const MAX = 12;

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

export class ZelligeKeypad extends LitElement {
  readonly icons = new IconFollower(this);

  static override properties = {
    heading: {},
    hint: {},
    refused: { type: Boolean },
    format: {},
    submit: { type: Boolean },
    labels: { attribute: false },
    digits: { state: true },
    asking: { state: true },
  };

  static override styles = keypadStyles;

  declare heading: string;

  declare hint: string;

  declare refused: boolean;

  /** `text` when Home Assistant wants letters too. */
  declare format: string;

  /** Whether the check mark sends the code: an armed alarm only. */
  declare submit: boolean;

  declare labels: { confirm: string; erase: string; refused: string };

  declare private digits: string;

  declare private asking: boolean;

  constructor() {
    super();
    this.digits = '';
    this.asking = false;
    this.refused = false;
    this.submit = false;
  }

  override disconnectedCallback() {
    this.digits = '';
    super.disconnectedCallback();
  }

  /** What the arm buttons need: the code, once; the keypad forgets it. */
  take(): string {
    const code = this.typed();
    this.clear();
    return code;
  }

  /** A button asked for a code that has not been typed. */
  ask() {
    this.asking = true;
  }

  protected override render() {
    const text = this.format === 'text';
    const dots = Array.from({ length: this.digits.length }, () => '●').join('');
    const { confirm, erase, refused } = this.labels;
    return html`<div class="grid">
        ${
          text
            ? nothing
            : DIGITS.map(
                (digit) =>
                  html`<button
                    type="button"
                    aria-label=${digit}
                    ${touch(() => ({ tap: () => this.type(digit) }))}
                  >
                    ${digit}
                  </button>`,
              )
        }
        ${
          text
            ? nothing
            : html`<button
                  type="button"
                  aria-label=${erase}
                  ${touch(() => ({ tap: () => (this.digits = this.digits.slice(0, -1)) }))}
                >
                  ${icon('ui-backspace')}
                </button>
                <button
                  type="button"
                  aria-label="0"
                  ${touch(() => ({ tap: () => this.type('0') }))}
                >
                  0
                </button>`
        }
        <button
          type="button"
          class="enter"
          aria-label=${confirm}
          disabled=${this.submit ? nothing : ''}
          ${touch(() => ({ tap: () => this.enter() }))}
        >
          ${icon('ui-check')}
        </button>
      </div>
      <div class="side">
        <div class="code">
          <span class="over">${this.heading}</span>
          ${
            text
              ? html`<input
                  class=${this.asking ? 'field asking' : 'field'}
                  type="password"
                  autocomplete="off"
                  aria-label=${this.heading}
                  @keydown=${this.keys}
                />`
              : html`<span class=${this.asking ? 'field asking' : 'field'} aria-hidden="true"
                  >${dots}</span
                >`
          }
          <span class=${this.refused ? 'note warn' : 'note'} role="status"
            >${this.refused ? refused : this.hint}</span
          >
        </div>
        <slot></slot>
      </div>`;
  }

  private type(digit: string) {
    this.asking = false;
    if (this.digits.length < MAX) this.digits += digit;
  }

  private typed() {
    const field = this.renderRoot.querySelector<HTMLInputElement>('input.field');
    return field ? field.value : this.digits;
  }

  private clear() {
    this.digits = '';
    const field = this.renderRoot.querySelector<HTMLInputElement>('input.field');
    if (field) field.value = '';
  }

  private readonly keys = (event: KeyboardEvent) => {
    this.asking = false;
    if (event.key === 'Enter') this.enter();
  };

  private enter() {
    if (!this.submit) return;
    const code = this.take();
    if (!code) {
      this.asking = true;
      return;
    }
    this.dispatchEvent(
      new CustomEvent('zellige-code', { detail: { code }, bubbles: true, composed: true }),
    );
  }
}

if (!customElements.get('zellige-keypad')) {
  customElements.define('zellige-keypad', ZelligeKeypad);
}
