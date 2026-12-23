// What a panel remembers on its own: the screen it was given (FR-026). It
// lives in the browser of the panel and never in Home Assistant, so a panel
// needs no account that may write.

/** Where a panel keeps the screen it chose. A permanent name. */
export const CHOSEN_SCREEN = 'zellige.wall.screen';

export class ScreenMemory {
  // Storage can be turned off in a kiosk browser: the choice then lasts until
  // the page is closed, which is better than asking again at every touch.
  // `undefined` while nothing was chosen or forgotten since the page was loaded.
  private kept: string | null | undefined;

  read(): string | null {
    // What was written here comes first: the storage may hold an older choice that
    // could not be replaced.
    if (this.kept !== undefined) return this.kept;
    try {
      return localStorage.getItem(CHOSEN_SCREEN);
    } catch {
      return null;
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

  /** The panel was sent back to the list of screens, or deleted. */
  forget() {
    this.kept = null;
    try {
      localStorage.removeItem(CHOSEN_SCREEN);
    } catch {
      // Forgotten above.
    }
  }
}
