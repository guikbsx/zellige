// What was opened over the screen of a panel, and the view that slides away as another one comes
// (specs/006-home-screens, FR-024 to FR-026).
import { reducedMotion } from '@zellige/shared/draw/motion';

/** What stands in front: the screen of the panel, or what was opened over it. */
export type View =
  | { kind: 'root' }
  | { kind: 'screen'; id: string }
  | { kind: 'house' }
  | { kind: 'room'; area: string };

/** A view that was opened, and where the person was in it. */
export interface Step {
  view: View;
  page: number;
  /** How far a view that scrolls was scrolled. */
  scroll: number;
}

/** Where the person is in the view in front. */
export type Place = Pick<Step, 'page' | 'scroll'>;

/** The view that slides away while another one comes. */
export interface Leaving {
  step: Step;
  depth: number;
  motion: 'push' | 'pop';
}

/** A little longer than the slide, in case no browser says it ended. */
const SLIDE_END = 600;

export const viewKey = (view: View) => {
  if (view.kind === 'screen') return `screen:${view.id}`;
  return view.kind === 'room' ? `room:${view.area}` : view.kind;
};

const first = (): Step => ({ view: { kind: 'root' }, page: 0, scroll: 0 });

export class Navigation {
  /** The screen of the panel first, then what was opened over it. */
  steps: Step[] = [first()];

  leaving: Leaving | undefined;

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly changed: () => void) {}

  get depth() {
    return this.steps.length - 1;
  }

  get top(): Step {
    return this.steps[this.depth]!;
  }

  /** Opens `view` over the one in front, where the person was `from`. */
  push(view: View, from: Place) {
    const step = Object.assign(this.top, from);
    this.steps = [...this.steps, { view, page: 0, scroll: 0 }];
    this.slide({ step, depth: this.depth - 1, motion: 'push' });
  }

  /** Closes the view in front; nothing when the screen of the panel is in front already. */
  back(from: Place): Step | undefined {
    if (this.depth === 0) return undefined;
    const step = Object.assign(this.top, from);
    this.steps = this.steps.slice(0, -1);
    this.slide({ step, depth: this.depth + 1, motion: 'pop' });
    return this.top;
  }

  /** Closes everything, back to the first page of the screen of the panel. */
  home(from: Place): boolean {
    if (this.depth === 0) return false;
    const step = Object.assign(this.top, from);
    const depth = this.depth;
    this.steps = [first()];
    this.slide({ step, depth, motion: 'pop' });
    return true;
  }

  /** Nothing of what was opened stays, and nothing slides. */
  reset() {
    this.still();
    this.steps = [first()];
    this.changed();
  }

  /** What was opened from the step `at` closes, without sliding. */
  cut(at: number) {
    this.still();
    this.steps = this.steps.slice(0, at);
    this.changed();
  }

  /** The slide is over. */
  still() {
    clearTimeout(this.timer);
    if (!this.leaving) return;
    this.leaving = undefined;
    this.changed();
  }

  // The new view comes from the right and the old one steps back, or the other way round.
  // Nothing moves when the person asks for less motion.
  private slide(leaving: Leaving) {
    clearTimeout(this.timer);
    this.leaving = reducedMotion() ? undefined : leaving;
    if (this.leaving) this.timer = setTimeout(() => this.still(), SLIDE_END);
    this.changed();
  }
}
