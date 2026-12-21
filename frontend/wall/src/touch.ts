// Puts the gestures of the wall on an element of a template.
import { nothing } from 'lit';
import { Directive, directive, type ElementPart } from 'lit/directive.js';

import { type Gestures, listen } from './gestures';

class Touch extends Directive {
  private gestures!: () => Partial<Gestures>;

  private listening = false;

  render(gestures: () => Partial<Gestures>) {
    this.gestures = gestures;
    return nothing;
  }

  override update(part: ElementPart, [gestures]: [() => Partial<Gestures>]) {
    if (!this.listening) {
      this.listening = true;
      const element = part.element as HTMLElement;
      listen(element, () => ({
        tap: () => {},
        press: (pressed) => element.classList.toggle('pressed', pressed),
        ...this.gestures(),
      }));
    }
    return this.render(gestures);
  }
}

/** A tap anywhere else, such as the click that follows a long press, is not heard. */
export const touch = directive(Touch);
