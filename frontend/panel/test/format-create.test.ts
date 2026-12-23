// @vitest-environment happy-dom
// Choosing the format of a screen as it is created (specs/004-screen-formats, T020; FR-001,
// FR-006): from a room, the proposal is asked in that format and shown in its shape; empty, the
// screen is written with it. The square one stays as it was.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { NewScreen } from '@zellige/shared/layout';

import type { ZelligePanel } from '../src/zellige-panel';
import '../src/zellige-panel';
import { FakeCreating, salonProposal } from './fake-create';

async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

const view = (panel: ZelligePanel) => panel.shadowRoot!.querySelector('main')!.firstElementChild!;
const windowOf = (panel: ZelligePanel) =>
  view(panel).shadowRoot!.querySelector('zellige-ed-new-screen')!.shadowRoot!;
const proposalOf = (panel: ZelligePanel) =>
  view(panel).shadowRoot!.querySelector('zellige-ed-proposal')!.shadowRoot!;

function press(root: ParentNode, label: string) {
  const found = Array.from(root.querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  );
  if (!found) throw new Error(`no button « ${label} »`);
  found.click();
}

async function openWindow(server = new FakeCreating()) {
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = server.hass();
  document.body.append(panel);
  await settle(panel);
  press(view(panel).shadowRoot!, 'New screen');
  await settle(panel);
  return { server, panel };
}

const radio = (panel: ZelligePanel, name: string, value: string) =>
  windowOf(panel).querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!;

/** Ticks this room alone. */
async function onlyRoom(panel: ZelligePanel, room: string) {
  for (const box of windowOf(panel).querySelectorAll<HTMLInputElement>('input[name="room"]')) {
    if (box.checked !== (box.value === room)) box.click();
    await settle(panel);
  }
}

async function choose(panel: ZelligePanel, format: string) {
  radio(panel, 'format', format).click();
  await settle(panel);
}

const written = (server: FakeCreating) =>
  server.writes.find((write) => write.type === 'zellige/screens/create')!.screen as NewScreen;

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
  vi.unstubAllGlobals();
});

describe('the format in the window « New screen »', () => {
  it('offers the four, the square one chosen', async () => {
    const { panel } = await openWindow();

    const radios = Array.from(
      windowOf(panel).querySelectorAll<HTMLInputElement>('input[name="format"]'),
    );

    expect(radios.map((one) => [one.value, one.checked])).toEqual([
      ['square', true],
      ['portrait', false],
      ['landscape', false],
      ['adaptive', false],
    ]);
  });

  it('asks the proposal of a room in the format chosen, and shows its pages in that shape', async () => {
    const server = new FakeCreating();
    const proposal = salonProposal();
    server.proposals.set('salon', {
      ...proposal,
      screen: { ...proposal.screen, format: 'portrait' },
    });
    const { panel } = await openWindow(server);
    await onlyRoom(panel, 'salon');
    await choose(panel, 'portrait');

    press(windowOf(panel), 'See the proposal');
    await settle(panel);

    expect(server.writes.find((write) => write.type === 'zellige/proposal/get')).toMatchObject({
      format: 'portrait',
    });
    const frame = proposalOf(panel)
      .querySelector('zellige-ed-preview')!
      .shadowRoot!.querySelector<HTMLElement>('.frame')!;
    expect(frame.style.aspectRatio).toBe('480 / 822');
    // Twelve of the twenty-four places of the first page are taken.
    expect(proposalOf(panel).querySelector('figcaption span')!.textContent!.trim()).toBe(
      '8 tiles, 12 free places',
    );

    press(proposalOf(panel), 'Validate');
    await settle(panel);

    expect(written(server).format).toBe('portrait');
  });

  it('counts no places on the windows of an adaptive proposal, one figure each', async () => {
    const server = new FakeCreating();
    const tiles = Array.from({ length: 14 }, (_, at) => ({
      size: 'small' as const,
      kind: 'entity' as const,
      entity_id: `light.l${at}`,
    }));
    const proposal = salonProposal();
    server.proposals.set('salon', {
      ...proposal,
      screen: { ...proposal.screen, format: 'adaptive', pages: [{ tiles }] },
    });
    const { panel } = await openWindow(server);
    await onlyRoom(panel, 'salon');
    await choose(panel, 'adaptive');

    press(windowOf(panel), 'See the proposal');
    await settle(panel);

    const captions = Array.from(proposalOf(panel).querySelectorAll('figcaption'), (one) =>
      one.textContent!.replace(/\s+/g, ' ').trim(),
    );
    // A window of 480 × 480 holds twelve cells: the two others are on the next one.
    expect(captions).toEqual(['Salon 1 12 tiles', 'Salon 2 2 tiles']);
  });

  it('writes an empty screen with its format, and none for the square one', async () => {
    for (const format of ['landscape', 'square']) {
      const { server, panel } = await openWindow();
      await onlyRoom(panel, '');
      const name = windowOf(panel).querySelector<HTMLInputElement>('input[name="name"]')!;
      name.value = `Screen ${format}`;
      name.dispatchEvent(new Event('input'));
      await choose(panel, format);

      press(windowOf(panel), 'Create the screen');
      await settle(panel);

      expect(written(server).format).toBe(format === 'square' ? undefined : format);
      document.body.replaceChildren();
    }
  });
});
