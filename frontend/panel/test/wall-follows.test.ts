// @vitest-environment happy-dom
// What the editor writes for the installation is what the wall reads (tasks.md, T130; FR-045):
// a wall that is open follows a change of colour or of icons without being reloaded.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ZelligeTile } from '@zellige/shared/draw/tile';
import type { Hass } from '@zellige/shared/hass';
import { resetIcons } from '@zellige/shared/icons';
import type { Settings } from '@zellige/shared/layout';
import { accentOf } from '@zellige/shared/theme/accent';
import homeNames from '../../shared/icons/home-assistant.json';
import { homeAssistantLocalize } from '../../shared/test/localize';
import { ZelligeWall } from '../../wall/src/zellige-wall';

import type { ZelligeEdInstallation } from '../src/installation/installation';
import { ZelligePanel } from '../src/zellige-panel';
import { FakeZellige, layoutOf, screenOf } from './fake-zellige';

const BULB = (homeNames as Record<string, string>)['light-bulb']!;
const HOME_PATH = 'M12 2A10 10 0 0 0 2 12 10 10 0 0 0 12 22';

async function settle(...elements: Array<{ updateComplete: Promise<unknown> }>) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    for (const element of elements) await element.updateComplete;
  }
}

// An editor and a wall on one Home Assistant: what the editor writes goes to the wall by the
// same feed the integration uses.
async function both() {
  const server = new FakeZellige(layoutOf(screenOf('salon', 'Salon', { area_id: null })));
  server.callWS.mockImplementation((async (message: Record<string, unknown>) => {
    if (message.type === 'zellige/icons/get') {
      return { icons: { [BULB]: HOME_PATH } };
    }
    const stored = server.layout.settings;
    if (message.type !== 'zellige/settings/save' || stored.rev !== message.base_rev) {
      throw { code: 'conflict' };
    }
    const rev = (stored.rev ?? 1) + 1;
    server.setLayout({
      ...server.layout,
      settings: { ...(message.settings as Omit<Settings, 'rev'>), rev },
    });
    return { rev };
  }) as never);
  const hass = (): Hass =>
    server.hass({ loadBackendTranslation: async () => homeAssistantLocalize('en') });

  localStorage.setItem('zellige.wall.screen', 'salon');
  const wall = new ZelligeWall();
  wall.hass = hass();
  document.body.append(wall);

  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass();
  document.body.append(panel);
  await settle(panel, wall);
  const list = panel.shadowRoot!.querySelector('zellige-ed-list')!.shadowRoot!;
  Array.from(list.querySelectorAll('button'))
    .find((one) => one.textContent!.trim().startsWith('Settings'))!
    .click();
  await settle(panel, wall);
  const page = panel.shadowRoot!.querySelector<ZelligeEdInstallation>('zellige-ed-installation')!;
  return { server, wall, panel, page };
}

beforeEach(() => {
  localStorage.clear();
  resetIcons();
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
  vi.restoreAllMocks();
  resetIcons();
});

describe('the wall that is open while the settings are changed', () => {
  it('takes the colour the editor wrote, with the text that goes on it', async () => {
    const { wall, panel, page } = await both();
    expect(wall.style.getPropertyValue('--accent')).toBe('#FFE14D');

    page.shadowRoot!.querySelectorAll<HTMLInputElement>('.swatch input')[5]!.click();
    await settle(panel, wall);

    const accent = accentOf('#4C8DFF');
    expect(wall.style.getPropertyValue('--accent')).toBe('#4C8DFF');
    expect(wall.style.getPropertyValue('--on-accent')).toBe(accent.ink);
    expect(wall.style.getPropertyValue('--accent-stripe')).toBe(accent.stripe);
  });

  it('takes a free colour, written as the document keeps it', async () => {
    const { wall, panel, page } = await both();
    const root = page.shadowRoot!;
    root.querySelectorAll<HTMLInputElement>('.swatch input')[8]!.click();
    await settle(panel, wall);

    const code = root.querySelector<HTMLInputElement>('input.code')!;
    code.value = 'c0ffee';
    code.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(panel, wall);

    expect(wall.style.getPropertyValue('--accent')).toBe('#C0FFEE');
  });

  it('draws its icons in the style the editor chose, and goes back', async () => {
    const { wall, panel, page } = await both();
    const bulb = async () => {
      const tile = wall.shadowRoot!.querySelector<ZelligeTile>('zellige-page zellige-tile')!;
      await tile.updateComplete;
      return tile.shadowRoot!.querySelector('.circle svg')!.innerHTML;
    };
    expect(await bulb()).not.toContain(HOME_PATH);
    const styles = page.shadowRoot!.querySelectorAll<HTMLInputElement>('.choice input');

    styles[1]!.click();
    await settle(panel, wall);
    expect(await bulb()).toContain(`d="${HOME_PATH}"`);

    styles[0]!.click();
    await settle(panel, wall);
    expect(await bulb()).not.toContain(HOME_PATH);
  });

  it('is put back to the yellow and the icons of Zellige by « Back to the original »', async () => {
    const { wall, panel, page, server } = await both();
    const root = page.shadowRoot!;
    root.querySelectorAll<HTMLInputElement>('.swatch input')[2]!.click();
    root.querySelectorAll<HTMLInputElement>('.choice input')[1]!.click();
    await settle(panel, wall);
    expect(wall.style.getPropertyValue('--accent')).toBe('#FF7A59');

    Array.from(root.querySelectorAll('button'))
      .find((one) => one.textContent!.includes('Back to the original'))!
      .click();
    await settle(panel, wall);

    expect(server.layout.settings).toMatchObject({ color: '#FFE14D', icons: 'zellige' });
    expect(wall.style.getPropertyValue('--accent')).toBe('#FFE14D');
  });
});
