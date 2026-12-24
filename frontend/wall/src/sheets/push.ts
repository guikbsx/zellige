// The gauge to push to the top: the way to a risky action (FR-011). It rests at
// the bottom, follows the finger, and asks nothing unless the finger lets go at
// the very top; anywhere else it springs back and nothing happens.
import { html, LitElement } from 'lit';

import { Spring } from '@zellige/shared/draw/motion';
import { touch } from '../touch';
import { pushStyles } from './styles';

// The inner height of the card, and what stays filled at the bottom to hold
// the handle.
const HEIGHT = 384;
const REST = 84;

/** Letting go from here up counts as the top. */
const TOP = 0.98;

const within = (value: number) => Math.min(1, Math.max(0, value));

const climb = (by: number) => within((by * HEIGHT) / (HEIGHT - REST));

export class ZelligePush extends LitElement {
  static override properties = {
    label: {},
    release: {},
    drag: { state: true },
  };

  static override styles = pushStyles;

  /** « Push to unlock ». */
  declare label: string;

  /** Written at the top, where letting go sends it. */
  declare release: string;

  declare private drag: number | undefined;

  private rise = 0;

  private spring: Spring | undefined;

  override disconnectedCallback() {
    this.spring?.stop();
    super.disconnectedCallback();
  }

  protected override render() {
    const value = this.shown();
    const height = Math.round(REST + (HEIGHT - REST) * value);
    const reached = value >= TOP;
    const words = () =>
      html`<span class="layer"
        ><svg viewBox="0 0 24 14"><path d="M4 11l8-8 8 8" /></svg
        ><span class="what">${reached ? this.release : this.label}</span></span
      >`;
    return html`<div class=${reached ? 'face reached' : 'face'} aria-hidden="true">
        ${words()}
        <div class="fill" style="height:${height}px">${words()}</div>
        <span class="handle" style="bottom:${height - 15}px"></span>
      </div>
      <div
        class="slide"
        role="slider"
        tabindex="0"
        aria-label=${this.label}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow=${Math.round(value * 100)}
        @keydown=${this.arrows}
        @blur=${this.reset}
        ${touch(() => ({
          drag: {
            move: (by: number) => (this.drag = climb(by)),
            end: (by: number) => this.finish(climb(by)),
            cancel: () => (this.drag = undefined),
          },
        }))}
      ></div>`;
  }

  // The spring brings it back to the bottom after a push as after a miss.
  private shown() {
    const target = this.drag ?? this.rise;
    this.spring ??= new Spring(0, () => this.requestUpdate());
    if (this.drag !== undefined) this.spring.jump(target);
    else this.spring.to(target);
    return within(this.spring.value);
  }

  private finish(value: number) {
    this.drag = undefined;
    if (value >= TOP) this.fire();
  }

  private fire() {
    this.rise = 0;
    this.dispatchEvent(new CustomEvent('zellige-pushed', { bubbles: true, composed: true }));
  }

  // A keyboard has no finger to hold: four steps up make a push, each of its own press. A key
  // held down repeats, and would make a push in a second.
  private readonly arrows = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    if (event.repeat) return;
    this.rise = within(this.rise + (event.key === 'ArrowUp' ? 0.25 : -0.25));
    if (this.rise >= TOP) this.fire();
    else this.requestUpdate();
  };

  private readonly reset = () => {
    this.rise = 0;
    this.requestUpdate();
  };
}

if (!customElements.get('zellige-push')) {
  customElements.define('zellige-push', ZelligePush);
}
