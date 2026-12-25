// A narrow gauge beside a picture: a height, the slats, a position, a volume. It
// follows the finger and asks once the finger lets go. Its handle stays in sight
// when it is empty (specs/008, FR-012).
import { html, LitElement, nothing } from 'lit';

import type { Figure } from '@zellige/shared/draw/templates/types';
import { Spring } from '@zellige/shared/draw/motion';

import { touch } from '../touch';
import { barStyles } from './styles';

// The height of the gauge on the full screen, and what stays filled to hold the handle.
const HEIGHT = 222;
const REST = 44;

const within = (value: number) => Math.min(1, Math.max(0, value));

export class ZelligeBar extends LitElement {
  static override properties = {
    heading: {},
    value: { type: Number },
    step: { type: Number },
    figure: { attribute: false },
    empty: {},
    drag: { state: true },
  };

  static override styles = barStyles;

  declare heading: string;

  /** From 0 to 1; nothing when nothing was chosen yet. */
  declare value: number | undefined;

  declare step: number;

  declare figure: (value: number) => Figure;

  /** Written in the place of the figure while there is no value. */
  declare empty: string | undefined;

  declare private drag: number | undefined;

  private spring: Spring | undefined;

  override disconnectedCallback() {
    this.spring?.stop();
    super.disconnectedCallback();
  }

  protected override render() {
    const shown = this.shown();
    const height = Math.round(REST + (HEIGHT - REST) * shown);
    const known = this.drag ?? this.value;
    const figure = known === undefined ? { value: this.empty ?? '', unit: '' } : this.figure(known);
    return html`<span class="over" aria-hidden="true">${this.heading}</span>
      <span class=${known === undefined ? 'figure word' : 'figure'} aria-hidden="true"
        >${figure.value}${figure.unit ? html`<small> ${figure.unit}</small>` : nothing}</span
      >
      <div class="box">
        <span class="fill" style="height:${height}px"></span>
        <span class="handle" style="bottom:${height - 18}px"></span>
        <div
          class="slide"
          role="slider"
          tabindex="0"
          aria-label=${this.heading}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow=${Math.round((known ?? 0) * 100)}
          aria-valuetext=${`${figure.value} ${figure.unit}`.trim()}
          @keydown=${this.arrows}
          ${touch(() => ({
            drag: {
              move: (by: number) => (this.drag = this.climb(by)),
              end: (by: number) => this.finish(this.climb(by)),
              cancel: () => (this.drag = undefined),
            },
          }))}
        ></div>
      </div>`;
  }

  // It moves from where it stands, not to where the finger is.
  private climb(by: number) {
    return within((this.value ?? 0) + (by * HEIGHT) / (HEIGHT - REST));
  }

  private shown() {
    const target = this.drag ?? this.value ?? 0;
    this.spring ??= new Spring(target, () => this.requestUpdate());
    if (this.drag !== undefined) this.spring.jump(target);
    else this.spring.to(target);
    return within(this.spring.value);
  }

  private finish(value: number) {
    this.drag = undefined;
    if (value !== this.value) this.say(value);
  }

  private say(value: number) {
    this.dispatchEvent(new CustomEvent('zellige-set', { detail: value }));
  }

  private readonly arrows = (event: KeyboardEvent) => {
    const up = event.key === 'ArrowUp' || event.key === 'ArrowRight';
    if (!up && event.key !== 'ArrowDown' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = within(Math.round(((this.value ?? 0) + (up ? 1 : -1) * this.step) * 1000) / 1000);
    if (next !== this.value) this.say(next);
  };
}

if (!customElements.get('zellige-bar')) {
  customElements.define('zellige-bar', ZelligeBar);
}
