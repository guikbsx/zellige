// Springs: `response` is the period in seconds, `damping` the damping fraction
// (1 is no bounce). Driven frame by frame, because Chrome 67 has no `linear()`
// easing to hand a spring to CSS.

export const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export class Spring {
  private target: number;

  private velocity = 0;

  private frame = 0;

  private last = 0;

  constructor(
    public value: number,
    private readonly onFrame: () => void,
    private readonly response = 0.45,
    private readonly damping = 0.72,
    private readonly rest = 0.002,
  ) {
    this.target = value;
  }

  /** Retargeting keeps the velocity: an interrupted move stays continuous. */
  to(target: number) {
    if (target === this.target) return;
    this.target = target;
    if (reducedMotion()) {
      this.jump(target);
    } else if (!this.frame) {
      this.last = 0;
      this.frame = requestAnimationFrame(this.step);
    }
  }

  /** Where the finger is: nothing to animate. */
  jump(value: number) {
    this.stop();
    this.value = this.target = value;
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.velocity = 0;
  }

  private step = (now: number) => {
    let left = this.last ? Math.min((now - this.last) / 1000, 1 / 30) : 1 / 60;
    this.last = now;
    const stiffness = ((2 * Math.PI) / this.response) ** 2;
    const friction = (4 * Math.PI * this.damping) / this.response;
    // Small fixed steps keep a stiff spring stable on a slow panel.
    while (left > 0) {
      const step = Math.min(left, 1 / 240);
      this.velocity += (stiffness * (this.target - this.value) - friction * this.velocity) * step;
      this.value += this.velocity * step;
      left -= step;
    }
    const still =
      Math.abs(this.target - this.value) < this.rest && Math.abs(this.velocity) < this.rest * 10;
    if (still) this.jump(this.target);
    else this.frame = requestAnimationFrame(this.step);
    this.onFrame();
  };
}
