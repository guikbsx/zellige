// @vitest-environment happy-dom
// The choice of an icon (tasks.md, T087, T088; FR-031; mockup ED-12): the icons of the style
// the installation chose, a search, the icon the device starts with, « Cancel » and « Choose ».
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import homeNames from '../../shared/icons/home-assistant.json';
import type { Hass } from '@zellige/shared/hass';
import { iconNames, resetIcons, setIcons } from '@zellige/shared/icons';

import { ZelligeEdIconPicker } from '../src/pickers/icon';
import { homeAssistantLocalize } from '../../shared/test/localize';

const BULB = (homeNames as Record<string, string>)['light-bulb']!;
const PATH = 'M12 2A10 10 0 0 0 2 12 10 10 0 0 0 12 22';

async function mount(properties: Partial<ZelligeEdIconPicker> = {}) {
  const picker = document.createElement('zellige-ed-icon-picker') as ZelligeEdIconPicker;
  Object.assign(picker, { start: 'light-pendant', ...properties });
  document.body.append(picker);
  await picker.updateComplete;
  return picker;
}

const root = (picker: ZelligeEdIconPicker) => picker.shadowRoot!;
const icons = (picker: ZelligeEdIconPicker) =>
  Array.from(root(picker).querySelectorAll<HTMLButtonElement>('.icons button'));
const words = (node: ParentNode) => node.textContent!.replace(/\s+/g, ' ').trim();

async function search(picker: ZelligeEdIconPicker, query: string) {
  const input = root(picker).querySelector<HTMLInputElement>('input[type="search"]')!;
  input.value = query;
  input.dispatchEvent(new Event('input'));
  await picker.updateComplete;
}

function heard(picker: ZelligeEdIconPicker, type: string) {
  const details: unknown[] = [];
  picker.addEventListener(type, (event) => details.push((event as CustomEvent).detail));
  return details;
}

beforeEach(() => resetIcons());
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the choice of an icon', () => {
  it('offers the icons of Zellige, and never the drawings of its own interface', async () => {
    const picker = await mount();

    expect(icons(picker)).toHaveLength(iconNames().length);
    expect(iconNames().length).toBeGreaterThan(200);
    expect(iconNames().some((name) => name.startsWith('ui-'))).toBe(false);
  });

  it('gives each icon its name, as a button', async () => {
    const picker = await mount();

    expect(icons(picker).map((icon) => icon.getAttribute('aria-label'))).toContain('Pendant light');
  });

  it('says which icon the device starts with, and marks it', async () => {
    const picker = await mount();

    expect(words(root(picker))).toContain('Pendant light, the default icon of this device.');
    expect(root(picker).querySelectorAll('.icons .start')).toHaveLength(1);
  });

  it('starts on the icon the tile has, when it has one', async () => {
    const picker = await mount({ current: 'lock' });

    const on = icons(picker).filter((icon) => icon.getAttribute('aria-pressed') === 'true');

    expect(on.map((icon) => icon.getAttribute('aria-label'))).toEqual(['Lock']);
  });

  it('searches by name, without capitals or accents, in the language of the user', async () => {
    const picker = await mount({ localize: homeAssistantLocalize('fr') });

    await search(picker, 'PLAFONN');
    expect(icons(picker).map((icon) => icon.getAttribute('aria-label'))).toEqual(['Plafonnier']);
    await search(picker, 'ampoule');
    expect(icons(picker).length).toBe(2);
    await search(picker, 'eteint');
    const found = icons(picker).map((icon) => icon.getAttribute('aria-label'));
    expect(found).toContain('Ventilateur éteint');
    expect(found).toContain('Caméra éteinte');
  });

  it('says so when nothing matches', async () => {
    const picker = await mount();

    await search(picker, 'zzzzzz');

    expect(icons(picker)).toHaveLength(0);
    expect(words(root(picker))).toContain('No icon matches.');
  });

  it('cancels, and says nothing else', async () => {
    const picker = await mount();
    const cancelled = heard(picker, 'zellige-ed-icon-cancel');
    const chosen = heard(picker, 'zellige-ed-icon-chosen');

    icons(picker)[3]!.click();
    root(picker).querySelector<HTMLButtonElement>('.cancel')!.click();

    expect(cancelled).toHaveLength(1);
    expect(chosen).toEqual([]);
  });

  it('cancels with Escape', async () => {
    const picker = await mount();
    const cancelled = heard(picker, 'zellige-ed-icon-cancel');

    root(picker)
      .querySelector('[role="dialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(cancelled).toHaveLength(1);
  });

  it('chooses the icon that was picked, by its name in Zellige', async () => {
    const picker = await mount();
    const chosen = heard(picker, 'zellige-ed-icon-chosen');

    icons(picker)
      .find((icon) => icon.getAttribute('aria-label') === 'Lock')!
      .click();
    await picker.updateComplete;
    root(picker).querySelector<HTMLButtonElement>('.choose')!.click();

    expect(chosen).toEqual([{ icon: 'lock' }]);
  });

  it('gives back no icon when the one it starts with is chosen again', async () => {
    const picker = await mount({ current: 'lock' });
    const chosen = heard(picker, 'zellige-ed-icon-chosen');

    root(picker).querySelector<HTMLButtonElement>('.icons .start')!.click();
    await picker.updateComplete;
    root(picker).querySelector<HTMLButtonElement>('.choose')!.click();

    expect(chosen).toEqual([{ icon: undefined }]);
  });

  it('draws the icons in the style of the installation, and Zellige’s where Home Assistant has none', async () => {
    vi.useFakeTimers();
    const callWS = vi.fn(async (message: Record<string, unknown>) => ({
      icons: Object.fromEntries(
        (message.names as string[]).filter((name) => name === BULB).map((name) => [name, PATH]),
      ),
    }));
    setIcons('home_assistant', { callWS } as unknown as Hass);

    const picker = await mount();
    await vi.advanceTimersByTimeAsync(0);
    await picker.updateComplete;

    const bulb = icons(picker).find((icon) => icon.getAttribute('aria-label') === 'Light bulb')!;
    const lock = icons(picker).find((icon) => icon.getAttribute('aria-label') === 'Lock')!;
    expect(bulb.innerHTML).toContain(PATH);
    expect(lock.querySelector('svg')!.innerHTML).toContain('<path');
    expect(lock.innerHTML).not.toContain(PATH);
  });

  it('keeps the icon that was chosen when the style changes', async () => {
    const picker = await mount({ current: 'light-bulb' });
    const chosen = heard(picker, 'zellige-ed-icon-chosen');

    setIcons('home_assistant', undefined);
    await picker.updateComplete;
    root(picker).querySelector<HTMLButtonElement>('.choose')!.click();

    expect(chosen).toEqual([{ icon: 'light-bulb' }]);
  });
});
