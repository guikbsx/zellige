// What the tests of the settings of a screen share: the panel opened on the settings of a
// screen, and the small gestures of a person on them.
import { vi } from 'vitest';

import type { Screen } from '@zellige/shared/layout';

import { go } from '../src/route';
import '../src/zellige-panel';
import type { ZelligePanel } from '../src/zellige-panel';
import { FakeSettings, STATES_OF_SETTINGS } from './fake-settings';

export async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

export const view = (panel: ZelligePanel) =>
  panel.shadowRoot!.querySelector('main')!.firstElementChild!;

/** The page of the settings, as the person sees it: its own tree. */
export const page = (panel: ZelligePanel) => view(panel).shadowRoot!;

export const words = (node: Node | null | undefined) =>
  node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

export function button(root: ParentNode, label: string): HTMLButtonElement {
  const found = Array.from(root.querySelectorAll('button')).find((one) =>
    words(one).startsWith(label),
  );
  if (!found) throw new Error(`no button « ${label} »`);
  return found;
}

export async function press(panel: ZelligePanel, root: ParentNode, label: string) {
  button(root, label).click();
  await settle(panel);
}

/** The panel, on the settings of the screen. */
export async function openSettings(server: FakeSettings, id = 'salon', language = 'en') {
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = server.hass({ states: STATES_OF_SETTINGS, language });
  document.body.append(panel);
  await settle(panel);
  // By the screen, as a person does: the way back of the settings leads there.
  go(view(panel), { view: 'screen', id });
  await settle(panel);
  go(view(panel), { view: 'screen-settings', id });
  await settle(panel);
  return panel;
}

export const input = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLInputElement>(selector)!;

export const select = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLSelectElement>(selector)!;

/** The screen as the last `screens/save` sent it. */
export const lastSaved = (server: FakeSettings) =>
  server.writes.filter((write) => write.type === 'zellige/screens/save').at(-1)!.screen as Screen;

export const saves = (server: FakeSettings) =>
  server.writes.filter((write) => write.type === 'zellige/screens/save');

export async function choose(panel: ZelligePanel, field: HTMLSelectElement, value: string) {
  field.value = value;
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await settle(panel);
}

export async function typeIn(panel: ZelligePanel, field: HTMLInputElement, value: string) {
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await settle(panel);
}

export function prepare() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
}

export function clean() {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
}
