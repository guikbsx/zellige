// A screen that exists only in the page (FR-017): the editor works on it as on any screen, the
// creation sends it, and leaving it asks first once it was touched.
import { describe, expect, it } from 'vitest';

import { blankDraft, draftOf, edited, needsConfirmation } from '../src/store/draft';

describe('a draft', () => {
  it('starts as the proposal it is given, untouched', () => {
    const screen = { ...blankDraft().screen, name: 'Salon' };

    const draft = draftOf(screen);

    expect(draft.screen).toBe(screen);
    expect(draft.changed).toBe(false);
    expect(needsConfirmation(draft)).toBe(false);
  });

  it('is a screen like the others, without what the server gives', () => {
    const { screen } = blankDraft();

    expect(screen).toEqual({
      name: '',
      area_id: null,
      mode: 'auto',
      sleep_after: 60,
      remind_lights: true,
      header: { temperature: null, humidity: null, third: null },
      pages: [{ tiles: [] }],
      home: null,
    });
    expect(screen).not.toHaveProperty('id');
    expect(screen).not.toHaveProperty('rev');
  });

  it('is touched by the first gesture, and asks before it is left', () => {
    const draft = draftOf(blankDraft().screen);

    const next = edited(draft, (screen) => ({ ...screen, name: 'Cuisine' }));

    expect(next.screen.name).toBe('Cuisine');
    expect(next.changed).toBe(true);
    expect(needsConfirmation(next)).toBe(true);
    // The draft it came from is not moved: a view that holds it draws what it read.
    expect(draft.screen.name).toBe('');
    expect(draft.changed).toBe(false);
  });

  it('stays touched, even if a gesture takes the last one back', () => {
    let draft = draftOf(blankDraft().screen);
    draft = edited(draft, (screen) => ({ ...screen, name: 'Cuisine' }));

    draft = edited(draft, (screen) => ({ ...screen, name: '' }));

    expect(needsConfirmation(draft)).toBe(true);
  });
});
