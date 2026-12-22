// @vitest-environment happy-dom
// The device of a screen in the settings (tasks.md, T188; FR-053; mockup ED-5): what the screen
// becomes in Home Assistant, its three entities, what each one is, and the way to the device.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { go } from '../src/route';
import '../src/zellige-panel';
import type { ZelligePanel } from '../src/zellige-panel';
import { homeAssistantLocalize } from '../../shared/test/localize';
import { FakeSettings, STATES_OF_SETTINGS } from './fake-settings';
import { clean, openSettings, page, prepare, settle, view, words } from './settings-fixtures';

beforeEach(prepare);
afterEach(clean);

// The block is the one with a link to the device: its title is in the language of the panel.
const card = (panel: ZelligePanel) =>
  Array.from(page(panel).querySelectorAll('section.card')).find((section) =>
    section.querySelector('a'),
  )!;

/** The settings of the screen, with the texts of Home Assistant in French. */
async function inFrench(server: FakeSettings) {
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = server.hass({
    states: STATES_OF_SETTINGS,
    language: 'fr',
    loadBackendTranslation: async () => homeAssistantLocalize('fr'),
  });
  document.body.append(panel);
  await settle(panel);
  go(view(panel), { view: 'screen-settings', id: 'salon' });
  await settle(panel);
  return panel;
}

const device = (screenId: string, id: string) => ({
  id,
  name: `Screen ${screenId}`,
  identifiers: [['zellige', screenId]],
  config_entry_id: 'entry',
});

describe('the block of the device', () => {
  it('says what the screen becomes in Home Assistant, with the name the device will have', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(words(card(panel).querySelector('h2'))).toBe('Home Assistant device');
    expect(words(card(panel))).toContain(
      'This screen appears in Home Assistant as the device « Screen Salon », with three entities for your automations.',
    );
  });

  it('names the three entities, each with one sentence', async () => {
    const panel = await openSettings(new FakeSettings());

    const items = Array.from(card(panel).querySelectorAll('li'), (item) => words(item));

    expect(items).toHaveLength(3);
    expect(items[0]).toMatch(/^Brightness /);
    expect(items[1]).toMatch(/^Sleep /);
    expect(items[2]).toMatch(/^Page shown /);
  });

  it('says that the brightness is a level the screen applies, not that of the hardware', async () => {
    const panel = await openSettings(new FakeSettings());

    const brightness = words(card(panel).querySelector('li'));

    expect(brightness).toContain(
      'A level from 0 to 100 that the screen applies by darkening itself',
    );
    expect(brightness).toContain('It is not the brightness of the tablet or the switch');
  });

  it('says that the sleep and the page are for reading, and that they wait for a panel', async () => {
    const panel = await openSettings(new FakeSettings());
    const items = Array.from(card(panel).querySelectorAll('li'), (item) => words(item));

    expect(items[1]).toContain('Read only');
    expect(items[2]).toContain('Read only');
    expect(words(card(panel))).toContain(
      'Sleep and page shown are unavailable while no panel shows this screen.',
    );
  });

  it('is in French too, with « Écran Salon » as the name of the device', async () => {
    const panel = await inFrench(new FakeSettings());
    const text = words(card(panel));

    expect(text).toContain('Appareil Home Assistant');
    expect(text).toContain("l'appareil « Écran Salon »");
    expect(text).toContain('Luminosité');
    expect(text).toContain('Veille');
    expect(text).toContain('Page affichée');
    expect(text).toContain("Ouvrir l'appareil");
  });

  it('follows the name of the screen', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    const input = page(panel).querySelector<HTMLInputElement>('input[name="name"]')!;
    input.value = 'Grand salon';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(panel);

    expect(words(card(panel))).toContain('« Screen Grand salon »');
  });

  it('writes nothing: it is read, never written', async () => {
    const server = new FakeSettings();
    await openSettings(server);

    expect(
      server.writes.filter((write) => /save|create|delete|rename|forget/.test(String(write.type))),
    ).toEqual([]);
  });
});

describe('« Open the device »', () => {
  const open = (panel: ZelligePanel) => card(panel).querySelector<HTMLAnchorElement>('a')!;

  it('is a link to the page of the integration, which works without anything else', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(open(panel).getAttribute('href')).toBe('/config/integrations/integration/zellige');
    expect(open(panel).target).toBe('_top');
  });

  it('goes to the page of the device when Home Assistant knows it', async () => {
    const server = new FakeSettings();
    server.devices = [device('cuisine', 'abc'), device('salon', 'f00d')];
    const panel = await openSettings(server);
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);

    open(panel).click();
    await settle(panel);

    expect(opened).toHaveBeenCalledWith('/config/devices/device/f00d', '_top');
  });

  it('does not ask for the devices before it is pressed', async () => {
    const server = new FakeSettings();
    await openSettings(server);

    expect(server.writes.some((write) => write.type === 'config/device_registry/list')).toBe(false);
  });

  it('goes to the page of the integration when the device is not in the list', async () => {
    const server = new FakeSettings();
    server.devices = [device('cuisine', 'abc')];
    const panel = await openSettings(server);
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);

    open(panel).click();
    await settle(panel);

    expect(opened).toHaveBeenCalledWith('/config/integrations/integration/zellige', '_top');
  });

  it('goes to the page of the integration when Home Assistant refuses the list', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);
    server.callWS.mockRejectedValueOnce({ code: 'unauthorized' });
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);

    open(panel).click();
    await settle(panel);

    expect(opened).toHaveBeenCalledWith('/config/integrations/integration/zellige', '_top');
  });

  it('looks at the identifiers of the device, not at its name', async () => {
    const server = new FakeSettings();
    server.devices = [
      { id: 'wrong', name: 'Screen Salon', identifiers: [['other', 'salon']] },
      { id: 'right', name: 'Anything', identifiers: [['zellige', 'salon']] },
    ];
    const panel = await openSettings(server);
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);

    open(panel).click();
    await settle(panel);

    expect(opened).toHaveBeenCalledWith('/config/devices/device/right', '_top');
  });
});
