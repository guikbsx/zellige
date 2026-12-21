// What a panel remembers on its own: the screen it was given (FR-026). It
// lives in the browser of the panel and never in Home Assistant, so a panel
// needs no account that may write.

/** Where a panel keeps the screen it chose. A permanent name. */
export const CHOSEN_SCREEN = 'zellige.wall.screen';

export class ScreenMemory {
  // Storage can be turned off in a kiosk browser: the choice then lasts until
  // the page is closed, which is better than asking again at every touch.
  private kept: string | null = null;

  read(): string | null {
    try {
      return localStorage.getItem(CHOSEN_SCREEN) ?? this.kept;
    } catch {
      return this.kept;
    }
  }

  write(id: string) {
    this.kept = id;
    try {
      localStorage.setItem(CHOSEN_SCREEN, id);
    } catch {
      // The choice is kept above.
    }
  }
}
