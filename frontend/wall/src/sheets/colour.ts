// The colour wheel and the bar of whites of a light (specs/008, FR-014). Each
// follows the finger, and asks for its colour only when the finger lets go.
import { css, html, LitElement, svg } from 'lit';

import { onCancelGestures } from '@zellige/shared/draw/gestures';

/** A finger that stays on an element until it lifts: where it is, from 0 to 1 each way. */
abstract class Spot extends LitElement {
  static override properties = { label: {}, at: { state: true } };

  declare label: string;

  declare protected at: [number, number] | undefined;

  private finger: number | undefined;

  private forget: (() => void) | undefined;

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('pointerdown', this.down);
    this.addEventListener('pointermove', this.move);
    this.addEventListener('pointerup', this.up);
    this.addEventListener('pointercancel', this.cancel);
    this.forget = onCancelGestures(this.cancel);
  }

  override disconnectedCallback() {
    this.forget?.();
    this.removeEventListener('pointerdown', this.down);
    this.removeEventListener('pointermove', this.move);
    this.removeEventListener('pointerup', this.up);
    this.removeEventListener('pointercancel', this.cancel);
    super.disconnectedCallback();
  }

  /** Whether a finger that lands here is taken. */
  protected takes(x: number, y: number) {
    // Anywhere, as long as the place is known.
    return Number.isFinite(x + y);
  }

  protected abstract chosen(x: number, y: number): void;

  private where(event: PointerEvent): [number, number] {
    const { left, top, width, height } = this.getBoundingClientRect();
    return [(event.clientX - left) / width, (event.clientY - top) / height];
  }

  private readonly down = (event: PointerEvent) => {
    const at = this.where(event);
    if (this.finger !== undefined || !this.takes(...at)) return;
    // It is not the beginning of a swipe from page to page.
    event.stopPropagation();
    this.finger = event.pointerId;
    this.setPointerCapture?.(event.pointerId);
    this.at = at;
  };

  private readonly move = (event: PointerEvent) => {
    if (event.pointerId === this.finger) this.at = this.where(event);
  };

  private readonly up = (event: PointerEvent) => {
    if (event.pointerId !== this.finger) return;
    this.finger = undefined;
    this.at = undefined;
    this.chosen(...this.where(event));
  };

  private readonly cancel = () => {
    this.finger = undefined;
    this.at = undefined;
  };

  protected say(name: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
}

const spot = css`
  :host {
    position: relative;
    display: block;
    cursor: pointer;
    touch-action: none;
  }
  :host(:focus) {
    outline: 2px solid var(--ink);
  }
  .knob {
    position: absolute;
    box-sizing: border-box;
    border: 4px solid #ffffff;
    box-shadow: 0 0 0 3px #111210;
    pointer-events: none;
  }
`;

// Red to the right, then clockwise, as the hues turn. Chrome 67 has no conic gradient.
const WEDGES = Array.from({ length: 72 }, (_, index) => {
  const point = (turn: number) => {
    const angle = (turn * 5 * Math.PI) / 180;
    return `${(100 * Math.cos(angle)).toFixed(2)} ${(100 * Math.sin(angle)).toFixed(2)}`;
  };
  return svg`<path d=${`M0 0L${point(index)}A100 100 0 0 1 ${point(index + 1.15)}Z`}
    fill=${`hsl(${index * 5 + 2.5}, 100%, 55%)`} />`;
});

const colourAt = (x: number, y: number): [number, number] => {
  const dx = x * 2 - 1;
  const dy = y * 2 - 1;
  const hue = (Math.atan2(dy, dx) * 180) / Math.PI;
  return [Math.round(hue + 360) % 360, Math.round(Math.min(1, Math.hypot(dx, dy)) * 100)];
};

export class ZelligeWheel extends Spot {
  static override properties = {
    ...Spot.properties,
    hue: { type: Number },
    saturation: { type: Number },
  };

  static override styles = css`
    ${spot}
    :host {
      border-radius: 50%;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .knob {
      width: 36px;
      height: 36px;
      margin: -18px 0 0 -18px;
      border-radius: 50%;
    }
  `;

  declare hue: number | undefined;

  declare saturation: number;

  override connectedCallback() {
    super.connectedCallback();
    this.tabIndex = 0;
    this.addEventListener('keydown', this.arrows);
  }

  override disconnectedCallback() {
    this.removeEventListener('keydown', this.arrows);
    super.disconnectedCallback();
  }

  protected override takes(x: number, y: number) {
    return Math.hypot(x * 2 - 1, y * 2 - 1) <= 1.08;
  }

  protected chosen(x: number, y: number) {
    const [hue, saturation] = colourAt(x, y);
    this.say('zellige-colour', { hue, saturation });
  }

  private readonly arrows = (event: KeyboardEvent) => {
    const turn = event.key === 'ArrowRight' ? 15 : event.key === 'ArrowLeft' ? -15 : 0;
    const out = event.key === 'ArrowUp' ? 10 : event.key === 'ArrowDown' ? -10 : 0;
    if (!turn && !out) return;
    event.preventDefault();
    this.say('zellige-colour', {
      hue: ((this.hue ?? 0) + turn + 360) % 360,
      saturation: Math.min(
        100,
        Math.max(0, (this.hue === undefined ? 100 : this.saturation) + out),
      ),
    });
  };

  protected override render() {
    const [hue, saturation] = this.at ? colourAt(...this.at) : [this.hue, this.saturation];
    const angle = ((hue ?? 0) * Math.PI) / 180;
    const radius = saturation / 2;
    this.setAttribute('role', 'group');
    this.setAttribute('aria-label', this.label);
    return html`<svg viewBox="-100 -100 200 200" aria-hidden="true">
        <defs>
          <radialGradient id="white">
            <stop offset="0" stop-color="#fff" />
            <stop offset="0.12" stop-color="#fff" />
            <stop offset="1" stop-color="#fff" stop-opacity="0" />
          </radialGradient>
        </defs>
        ${WEDGES}
        <circle r="100" fill="url(#white)" />
      </svg>
      ${
        hue === undefined
          ? ''
          : html`<span
              class="knob"
              style=${`left:${50 + radius * Math.cos(angle)}%;top:${50 + radius * Math.sin(angle)}%;background:hsl(${hue}, 100%, ${100 - saturation / 2}%)`}
            ></span>`
      }`;
  }
}

/** The cold white at the top, the warm one at the bottom. */
export class ZelligeKelvin extends Spot {
  static override properties = {
    ...Spot.properties,
    min: { type: Number },
    max: { type: Number },
    value: { type: Number },
  };

  static override styles = css`
    ${spot}
    :host {
      border-radius: 28px;
      background: linear-gradient(#dde9fc, #ffe4b8 55%, #ff9a3c);
    }
    .knob {
      left: 8px;
      right: 8px;
      height: 30px;
      margin-top: -15px;
      border-radius: 15px;
    }
  `;

  declare min: number;

  declare max: number;

  declare value: number | undefined;

  override connectedCallback() {
    super.connectedCallback();
    this.tabIndex = 0;
    this.addEventListener('keydown', this.arrows);
  }

  override disconnectedCallback() {
    this.removeEventListener('keydown', this.arrows);
    super.disconnectedCallback();
  }

  private kelvin(y: number) {
    const part = 1 - Math.min(1, Math.max(0, y));
    return Math.round((this.min + part * (this.max - this.min)) / 50) * 50;
  }

  protected chosen(...[, y]: [number, number]) {
    this.say('zellige-kelvin', { kelvin: this.kelvin(y) });
  }

  private readonly arrows = (event: KeyboardEvent) => {
    const way = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (!way) return;
    event.preventDefault();
    const from = this.value ?? (this.min + this.max) / 2;
    this.say('zellige-kelvin', {
      kelvin: Math.min(this.max, Math.max(this.min, from + way * 250)),
    });
  };

  protected override render() {
    const shown = this.at ? this.kelvin(this.at[1]) : this.value;
    this.setAttribute('role', 'slider');
    this.setAttribute('aria-label', this.label);
    this.setAttribute('aria-valuemin', String(this.min));
    this.setAttribute('aria-valuemax', String(this.max));
    if (shown !== undefined) this.setAttribute('aria-valuenow', String(shown));
    if (shown === undefined || this.max <= this.min) return html``;
    const top = 100 * (1 - (shown - this.min) / (this.max - this.min));
    // The handle stays whole at both ends.
    return html`<span class="knob" style=${`top:${8 + top * 0.84}%`}></span>`;
  }
}

if (!customElements.get('zellige-wheel')) customElements.define('zellige-wheel', ZelligeWheel);
if (!customElements.get('zellige-kelvin')) customElements.define('zellige-kelvin', ZelligeKelvin);
