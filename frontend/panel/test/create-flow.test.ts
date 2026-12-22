// @vitest-environment happy-dom
// Creating a screen from a room, from « New screen » to the list (tasks.md, T072, T074, T076;
// FR-016, FR-017, SC-004): nothing is written, and no panel sees anything, before « Validate ».
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Screen } from '@zellige/shared/layout';

import type { ZelligeEdCreate } from '../src/create/create';
import { edited } from '../src/store/draft';
import type { ZelligePanel } from '../src/zellige-panel';
import '../src/zellige-panel';
import { FakeCreating, KITCHEN_SCREEN, salonProposal } from './fake-create';
import { layoutOf } from './fake-zellige';

async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

async function mount(server: FakeCreating) {
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = server.hass();
  document.body.append(panel);
  await settle(panel);
  return panel;
}

const view = (panel: ZelligePanel) => panel.shadowRoot!.querySelector('main')!.firstElementChild!;
const words = (node: Node | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim();
const inside = (panel: ZelligePanel, name: string) =>
  view(panel).shadowRoot!.querySelector(name) as HTMLElement | null;
const windowOf = (panel: ZelligePanel) => inside(panel, 'zellige-ed-new-screen')!.shadowRoot!;
const proposalOf = (panel: ZelligePanel) => inside(panel, 'zellige-ed-proposal')!.shadowRoot!;

function press(root: ParentNode, label: string) {
  const found = Array.from(root.querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  );
  if (!found) throw new Error(`no button « ${label} »`);
  found.click();
}

/** The panel on the list, then on the window « New screen ». */
async function openWindow(server = new FakeCreating()) {
  const panel = await mount(server);
  press(view(panel).shadowRoot!, 'New screen');
  await settle(panel);
  return { server, panel };
}

async function pick(panel: ZelligePanel, room: string, mode?: string) {
  windowOf(panel).querySelector<HTMLInputElement>(`input[name="room"][value="${room}"]`)!.click();
  if (mode) {
    windowOf(panel).querySelector<HTMLInputElement>(`input[name="mode"][value="${mode}"]`)!.click();
  }
  await settle(panel);
}

/** The panel on the proposal of the living room. */
async function proposed(mode = 'dark') {
  const { server, panel } = await openWindow();
  await pick(panel, 'salon', mode);
  press(windowOf(panel), 'Generate the screen');
  await settle(panel);
  return { server, panel };
}

// The list is the view itself, or the one that stays behind the window.
const names = (panel: ZelligePanel) => {
  const shown = view(panel);
  const lists =
    shown.localName === 'zellige-ed-list'
      ? [shown]
      : Array.from(shown.shadowRoot!.querySelectorAll('zellige-ed-list'));
  return lists.flatMap((list) =>
    Array.from(list.shadowRoot!.querySelectorAll('.card h2'), (title) => title.textContent!.trim()),
  );
};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('lang');
  vi.unstubAllGlobals();
});

describe('opening the window', () => {
  it('puts the window over the list of the screens, and writes nothing', async () => {
    const { server, panel } = await openWindow();

    expect(view(panel).localName).toBe('zellige-ed-create');
    expect(inside(panel, 'zellige-ed-new-screen')).not.toBeNull();
    expect(names(panel)).toEqual(['Cuisine']);
    expect(server.commands).toEqual([]);
  });

  it('shows the rooms the catalog brings', async () => {
    const { panel } = await openWindow();

    expect(
      Array.from(windowOf(panel).querySelectorAll('input[name="room"]'), (one) =>
        one.getAttribute('value'),
      ),
    ).toEqual(['bureau', 'cave', 'entree', 'salon']);
  });

  it.each([
    ['Cancel', 'a touch on « Cancel »'],
    ['Close', 'the cross'],
  ])('goes back to the list by %s (%s)', async (label) => {
    const { server, panel } = await openWindow();

    if (label === 'Cancel') {
      press(windowOf(panel), 'Cancel');
    } else {
      windowOf(panel).querySelector<HTMLElement>('button[aria-label="Close"]')!.click();
    }
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(server.commands).toEqual([]);
  });

  it('goes back to the list by Escape', async () => {
    const { panel } = await openWindow();

    windowOf(panel)
      .querySelector('dialog')!
      .dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
  });
});

describe('generating', () => {
  it('asks the server for the room, and says it is working while it waits', async () => {
    const server = new FakeCreating();
    let answer!: () => void;
    server.hold = new Promise((resolve) => {
      answer = resolve;
    });
    const { panel } = await openWindow(server);
    await pick(panel, 'salon');

    press(windowOf(panel), 'Generate the screen');
    await settle(panel);

    expect(server.writes).toEqual([{ type: 'zellige/proposal/get', area_id: 'salon' }]);
    expect(inside(panel, 'zellige-ed-new-screen')).toBeNull();
    expect(words(view(panel).shadowRoot)).toContain('Preparing the proposal…');

    answer();
    await settle(panel);

    expect(inside(panel, 'zellige-ed-proposal')).not.toBeNull();
    expect(words(view(panel).shadowRoot)).not.toContain('Preparing the proposal…');
  });

  it('shows the proposal in the mode that was asked for, with the name of the room', async () => {
    const { panel } = await proposed('light');

    const shown = inside(panel, 'zellige-ed-proposal') as unknown as {
      areaName: string;
      screen: Screen;
    };
    expect(shown.screen.mode).toBe('light');
    expect(shown.areaName).toBe('Salon');
    expect(words(proposalOf(panel).querySelector('h1'))).toBe('Salon');
    expect(words(proposalOf(panel).querySelector('.summary h2'))).toBe('12 devices, 2 pages');
  });

  it('asks again by « Try again » when the room could not be proposed', async () => {
    const server = new FakeCreating();
    server.proposals.set('salon', { code: 'not_loaded' });
    const { panel } = await openWindow(server);
    await pick(panel, 'salon');

    press(windowOf(panel), 'Generate the screen');
    await settle(panel);

    expect(words(view(panel).shadowRoot!.querySelector('[role="alert"]'))).toBe(
      'Zellige is starting or being reloaded.',
    );

    server.proposals.set('salon', salonProposal());
    press(view(panel).shadowRoot!, 'Try again');
    await settle(panel);

    expect(inside(panel, 'zellige-ed-proposal')).not.toBeNull();
    expect(server.commands).toEqual(['zellige/proposal/get', 'zellige/proposal/get']);
  });

  it.each([
    ['empty_area', 'This room has no device to place.'],
    ['not_found', 'This room does not exist anymore.'],
    ['unauthorized', 'Your account is not allowed to change screens.'],
    ['something_else', 'The proposal could not be made.'],
  ])('words the error « %s » for the person', async (code, sentence) => {
    const server = new FakeCreating();
    server.proposals.set('salon', { code });
    const { panel } = await openWindow(server);
    await pick(panel, 'salon');

    press(windowOf(panel), 'Generate the screen');
    await settle(panel);

    expect(words(view(panel).shadowRoot!.querySelector('[role="alert"]'))).toBe(sentence);
    expect(inside(panel, 'zellige-ed-proposal')).toBeNull();
  });

  it('goes back to the list from the error, and writes nothing', async () => {
    const server = new FakeCreating();
    server.proposals.set('salon', { code: 'empty_area' });
    const { panel } = await openWindow(server);
    await pick(panel, 'salon');
    press(windowOf(panel), 'Generate the screen');
    await settle(panel);

    press(view(panel).shadowRoot!, 'Cancel');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(server.commands).toEqual(['zellige/proposal/get']);
  });

  it('drops an answer that comes after the person went back', async () => {
    const server = new FakeCreating();
    let answer!: () => void;
    server.hold = new Promise((resolve) => {
      answer = resolve;
    });
    const { panel } = await openWindow(server);
    await pick(panel, 'salon');
    press(windowOf(panel), 'Generate the screen');
    await settle(panel);

    press(view(panel).shadowRoot!, 'Cancel');
    await settle(panel);
    answer();
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(server.commands).toEqual(['zellige/proposal/get']);
  });
});

describe('before « Validate » (SC-004)', () => {
  it('has written no screen, and no panel can see the proposal', async () => {
    const { server, panel } = await proposed();
    const stored = server.layout;

    expect(inside(panel, 'zellige-ed-proposal')).not.toBeNull();
    // Only the proposal was asked for: no create, no save, no write of any kind.
    expect(server.commands).toEqual(['zellige/proposal/get']);
    // What a panel reads, through the layout feed, is what it read before.
    expect(server.layout).toBe(stored);
    expect(server.layout.screens.map((screen) => screen.id)).toEqual(['cuisine']);
  });

  it('has not made the proposal a screen of the list either', async () => {
    const { panel } = await proposed();

    press(proposalOf(panel), 'Cancel');
    await settle(panel);

    expect(names(panel)).toEqual(['Cuisine']);
  });

  it('creates nothing by « Cancel »', async () => {
    const { server, panel } = await proposed();

    press(proposalOf(panel), 'Cancel');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(server.commands).toEqual(['zellige/proposal/get']);
    expect(server.layout.screens).toHaveLength(1);
  });

  it('creates nothing by the arrow back', async () => {
    const { server, panel } = await proposed();

    proposalOf(panel).querySelector<HTMLElement>('button[aria-label="Back"]')!.click();
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(server.commands).toEqual(['zellige/proposal/get']);
  });
});

describe('validating', () => {
  it('creates the screen of the proposal, in the mode that was chosen, and shows the list', async () => {
    const { server, panel } = await proposed('dark');

    press(proposalOf(panel), 'Validate');
    await settle(panel);

    const created = server.writes.filter((write) => write.type === 'zellige/screens/create');
    expect(created).toHaveLength(1);
    const sent = created[0]!.screen as Record<string, unknown>;
    expect(sent).toEqual({ ...salonProposal().screen, mode: 'dark' });
    // The identifier and the revision are the server's alone.
    expect(sent).not.toHaveProperty('id');
    expect(sent).not.toHaveProperty('rev');
    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(names(panel)).toEqual(['Cuisine', 'Salon']);
  });

  it('writes the screen once, however many times « Validate » is touched', async () => {
    const { server, panel } = await proposed();

    press(proposalOf(panel), 'Validate');
    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(server.commands.filter((type) => type === 'zellige/screens/create')).toHaveLength(1);
  });

  it('writes nothing but the creation: no other screen is touched', async () => {
    const { server, panel } = await proposed();

    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(server.commands).toEqual(['zellige/proposal/get', 'zellige/screens/create']);
    expect(server.layout.screens.find((screen) => screen.id === 'cuisine')).toEqual(KITCHEN_SCREEN);
  });

  it('stays on the proposal and says why when the name has been taken meanwhile', async () => {
    const { server, panel } = await proposed();
    server.refuseCreate = 'name_taken';

    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-create');
    expect(words(proposalOf(panel).querySelector('[role="alert"]'))).toBe(
      'Another screen already has this name.',
    );
    expect(inside(panel, 'zellige-ed-proposal')).not.toBeNull();

    // The person can try again once the cause is gone: the buttons answer again.
    server.refuseCreate = undefined;
    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(names(panel)).toEqual(['Cuisine', 'Salon']);
  });

  it.each([
    ['invalid_screen', 'This change cannot be saved as it is.'],
    ['unauthorized', 'Your account is not allowed to change screens.'],
    ['a_new_code', 'Something went wrong.'],
  ])('words the error « %s » of the creation', async (code, sentence) => {
    const { server, panel } = await proposed();
    server.refuseCreate = code;

    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(words(proposalOf(panel).querySelector('[role="alert"]'))).toBe(sentence);
  });

  it('does not clear the error of a failed creation by drawing again', async () => {
    const { server, panel } = await proposed();
    server.refuseCreate = 'invalid_screen';
    press(proposalOf(panel), 'Validate');
    await settle(panel);

    panel.hass = server.hass();
    await settle(panel);

    expect(proposalOf(panel).querySelector('[role="alert"]')).not.toBeNull();
  });
});

describe('leaving a draft that was touched (FR-017)', () => {
  const touched = async () => {
    const { server, panel } = await proposed();
    const create = view(panel) as ZelligeEdCreate;
    // The editor of the grid does this when a gesture changes the proposal.
    create.draft = edited(create.draft!, (screen) => ({ ...screen, name: 'Salon bis' }));
    return { server, panel };
  };

  it('asks before leaving, and keeps the draft when the person stays', async () => {
    const { server, panel } = await touched();

    press(proposalOf(panel), 'Cancel');
    await settle(panel);

    const confirmation = view(panel).shadowRoot!.querySelector('.leave')!;
    expect(words(confirmation.querySelector('h2'))).toBe('Leave without creating this screen?');
    expect(words(confirmation.querySelector('p'))).toBe(
      'What you changed in the proposal will be lost.',
    );

    press(confirmation, 'Keep editing');
    await settle(panel);

    expect(view(panel).shadowRoot!.querySelector('.leave')).toBeNull();
    expect(inside(panel, 'zellige-ed-proposal')).not.toBeNull();
    expect(server.commands).toEqual(['zellige/proposal/get']);
  });

  it('leaves, and writes nothing, when the person is sure', async () => {
    const { server, panel } = await touched();

    press(proposalOf(panel), 'Cancel');
    await settle(panel);
    press(view(panel).shadowRoot!.querySelector('.leave')!, 'Leave');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(server.commands).toEqual(['zellige/proposal/get']);
  });

  it('sends the draft as it was touched, not the proposal as it came', async () => {
    const { server, panel } = await touched();

    press(proposalOf(panel), 'Validate');
    await settle(panel);

    const created = server.writes.find((write) => write.type === 'zellige/screens/create')!;
    expect((created.screen as Screen).name).toBe('Salon bis');
  });

  it('does not ask when nothing was touched', async () => {
    const { panel } = await proposed();

    press(proposalOf(panel), 'Cancel');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
  });
});

describe('touching the proposal up first (tasks.md, T099; FR-016, FR-017)', () => {
  const editor = (panel: ZelligePanel) => inside(panel, 'zellige-ed-screen')!;
  const hit = (panel: ZelligePanel, at: number) =>
    editor(panel)
      .shadowRoot!.querySelector('zellige-ed-stage')!
      .shadowRoot!.querySelectorAll<HTMLButtonElement>('.layer button')[at]!;

  const touchedUp = async () => {
    const { server, panel } = await proposed();
    press(proposalOf(panel), 'Touch up first');
    await settle(panel);
    return { server, panel };
  };

  it('opens the editor of the screen on the draft, with nothing written', async () => {
    const { server, panel } = await touchedUp();

    expect(editor(panel)).not.toBeNull();
    const root = editor(panel).shadowRoot!;
    expect(words(root.querySelector('h1'))).toBe('Salon');
    expect(words(root.querySelector('.back'))).toBe('Back to the proposal');
    expect(hit(panel, 0).getAttribute('aria-label')).toBe('Adjust Ceiling light');
    expect(server.commands).toEqual(['zellige/proposal/get']);
  });

  it('does not offer « See on the panel »: the screen is not saved yet', async () => {
    const { panel } = await touchedUp();

    expect(editor(panel).shadowRoot!.querySelector('.wall')).toBeNull();
  });

  it('comes back to the proposal, with nothing asked when nothing was touched', async () => {
    const { panel } = await touchedUp();

    (editor(panel).shadowRoot!.querySelector('.back') as HTMLButtonElement).click();
    await settle(panel);
    press(proposalOf(panel), 'Cancel');
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-list');
  });

  it('changes the draft by a gesture, and keeps it where it is: sent to nobody', async () => {
    const { server, panel } = await touchedUp();
    hit(panel, 0).click();
    await settle(panel);
    const remove = editor(panel)
      .shadowRoot!.querySelector('zellige-ed-tile')!
      .shadowRoot!.querySelector<HTMLButtonElement>('.remove')!;

    remove.click();
    await settle(panel);

    expect((view(panel) as ZelligeEdCreate).draft!.changed).toBe(true);
    expect(server.commands).toEqual(['zellige/proposal/get']);
    expect(
      editor(panel)
        .shadowRoot!.querySelector('zellige-ed-stage')!
        .shadowRoot!.querySelectorAll('.layer button'),
    ).toHaveLength(7);
  });

  it('asks before leaving once a gesture changed the draft, and sends what was retouched', async () => {
    const { server, panel } = await touchedUp();
    hit(panel, 0).click();
    await settle(panel);
    editor(panel)
      .shadowRoot!.querySelector('zellige-ed-tile')!
      .shadowRoot!.querySelector<HTMLButtonElement>('.remove')!
      .click();
    await settle(panel);

    (editor(panel).shadowRoot!.querySelector('.back') as HTMLButtonElement).click();
    await settle(panel);
    press(proposalOf(panel), 'Cancel');
    await settle(panel);
    expect(view(panel).shadowRoot!.querySelector('.leave')).not.toBeNull();
    press(view(panel).shadowRoot!.querySelector('.leave')!, 'Keep editing');
    await settle(panel);
    press(proposalOf(panel), 'Validate');
    await settle(panel);

    const created = server.writes.filter((write) => write.type === 'zellige/screens/create');
    expect(created).toHaveLength(1);
    const sent = created[0]!.screen as Screen;
    expect(sent.pages[0]!.tiles.map((tile) => tile.entity_id)).not.toContain('light.ceiling');
    expect(sent).not.toHaveProperty('id');
    expect(sent).not.toHaveProperty('rev');
    expect(view(panel).localName).toBe('zellige-ed-list');
  });

  it('commands no device', async () => {
    const { server, panel } = await touchedUp();
    hit(panel, 1).click();
    await settle(panel);

    expect(server.callService).not.toHaveBeenCalled();
  });
});

describe('what the creation never does', () => {
  it('commands no device, from the window to the list', async () => {
    const { server, panel } = await proposed();
    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(server.callService).not.toHaveBeenCalled();
  });

  it('does not change a screen that exists', async () => {
    const { server, panel } = await proposed();
    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(server.commands).not.toContain('zellige/screens/save');
    expect(server.commands).not.toContain('zellige/layout/save');
    expect(server.layout).toEqual({
      ...layoutOf(KITCHEN_SCREEN),
      screens: [KITCHEN_SCREEN, expect.objectContaining({ id: 'salon', rev: 1 })],
    });
  });
});
