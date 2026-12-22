// Puts the gestures of the wall on an element of a template.
import { nothing } from 'lit';
import { AsyncDirective } from 'lit/async-directive.js';
import { directive, type ElementPart } from 'lit/directive.js';

import { type Gestures, listen } from '@zellige/shared/draw/gestures';

// The element goes with its template, and so does what listens to it: a panel that stays
// on for months would otherwise keep every element it ever drew.
class Touch extends AsyncDirective {
  private gestures!: () => Partial<Gestures>;

  private element: HTMLElement | undefined;

  private stop: (() => void) | undefined;

  render(gestures: () => Partial<Gestures>) {
    this.gestures = gestures;
    return nothing;
  }

  override update(part: ElementPart, [gestures]: [() => Partial<Gestures>]) {
    this.element = part.element as HTMLElement;
    // Drawn again after it was dropped (a late answer, say): nothing would give it back.
    if (this.isConnected) this.listen();
    return this.render(gestures);
  }

  override disconnected() {
    this.stop?.();
    this.stop = undefined;
  }

  override reconnected() {
    this.listen();
  }

  private listen() {
    const element = this.element;
    if (this.stop || !element) return;
    this.stop = listen(element, () => ({
      tap: () => {},
      press: (pressed) => element.classList.toggle('pressed', pressed),
      ...this.gestures(),
    }));
  }
}

/** A tap anywhere else, such as the click that follows a long press, is not heard. */
export const touch = directive(Touch);
