// A screen that exists only in the page: the proposal of a suggestion, or a blank screen. The
// editor of the screen works on it as on any other, the creation sends it, and leaving it asks
// first once it was touched (FR-017). Nothing of it is kept anywhere else.
import type { NewScreen } from '@zellige/shared/layout';

export interface Draft {
  screen: NewScreen;
  /** A gesture touched it since it was opened. */
  changed: boolean;
}

/** An empty screen: auto mode, one empty page, as the server would give it. */
export function blankDraft(): Draft {
  return {
    screen: {
      name: '',
      area_id: null,
      mode: 'auto',
      sleep_after: 60,
      remind_lights: true,
      header: { temperature: null, humidity: null, third: null },
      pages: [{ tiles: [] }],
      home: null,
    },
    changed: false,
  };
}

/** The proposal of a suggestion, or whatever screen the page wants to start from. */
export const draftOf = (screen: NewScreen): Draft => ({ screen, changed: false });

/** The draft after a gesture: a new object, the old one is left as it was. */
export const edited = (draft: Draft, change: (screen: NewScreen) => NewScreen): Draft => ({
  screen: change(draft.screen),
  changed: true,
});

/** Whether leaving the draft would lose something the person did. */
export const needsConfirmation = (draft: Draft): boolean => draft.changed;
