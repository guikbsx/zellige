// @vitest-environment happy-dom
// The settings of the tile in front (tasks.md, T085, T086; FR-025, FR-026; mockup ED-3): its
// name, the sizes its domain allows with what each does, the icon, and the way to take it
// off the page. The element changes nothing itself: it asks, with events.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';

import type { Tile } from '@zellige/shared/layout';

import { ZelligeEdTile } from '../src/screen/tile-settings';
import { homeAssistantLocalize } from '../../shared/test/localize';
import { FakeZellige } from './fake-zellige';

const server = new FakeZellige();

const entity = (
  entity_id: string,
  col: number,
  row: number,
  size: Tile['size'],
  extra = {},
): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id,
  ...extra,
});

async function mount(tiles: Tile[], index: number, properties: Partial<ZelligeEdTile> = {}) {
  const element = document.createElement('zellige-ed-tile') as ZelligeEdTile;
  Object.assign(element, { hass: server.hass(), tiles, index }, properties);
  document.body.append(element);
  await element.updateComplete;
  await (
    root(element).querySelector('zellige-ed-size') as
      (HTMLElement & { updateComplete?: Promise<unknown> }) | null
  )?.updateComplete;
  return element;
}

const root = (element: ZelligeEdTile) => element.shadowRoot!;
const words = (node: ParentNode) => node.textContent!.replace(/\s+/g, ' ').trim();
// The choice of the size is an element of its own, with its own tree.
const picker = (element: ZelligeEdTile) =>
  root(element).querySelector<HTMLElement>('zellige-ed-size')?.shadowRoot ?? undefined;
const said = (element: ZelligeEdTile) =>
  `${words(root(element))} ${words(picker(element) ?? root(element))}`;
const radios = (element: ZelligeEdTile) =>
  Array.from(picker(element)?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []);

function events(element: ZelligeEdTile, type: string) {
  const heard: unknown[] = [];
  element.addEventListener(type, (event) => heard.push((event as CustomEvent).detail));
  return heard;
}

afterEach(() => document.body.replaceChildren());
beforeEach(() => server.callService.mockClear());

describe('the settings of a tile', () => {
  it('shows nothing when no tile is picked: the column has the devices to add', async () => {
    const element = await mount([], -1);

    expect(words(root(element))).toBe('');
    expect(radios(element)).toHaveLength(0);
  });

  it('shows the name and the name written on its tile, without the identifier', async () => {
    const tiles = [entity('light.desk', 0, 0, 'small', { name: 'Reading lamp' })];
    const element = await mount(tiles, 0);

    expect(words(root(element).querySelector('h2')!)).toBe('Reading lamp');
    expect(said(element)).not.toContain('light.desk');
    const input = root(element).querySelector<HTMLInputElement>('input[type="text"]')!;
    expect(input.value).toBe('Reading lamp');
  });

  it('shows the name of Home Assistant where the displayed name is empty', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'small')], 0);

    const input = root(element).querySelector<HTMLInputElement>('input[type="text"]')!;

    expect(input.value).toBe('');
    expect(input.placeholder).toBe('desk');
  });

  it('asks for the name written, and for none when it is emptied', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'small', { name: 'Old' })], 0);
    const patches = events(element, 'zellige-ed-patch');
    const input = root(element).querySelector<HTMLInputElement>('input[type="text"]')!;

    input.value = ' Reading lamp ';
    input.dispatchEvent(new Event('change'));
    input.value = '   ';
    input.dispatchEvent(new Event('change'));

    expect(patches).toEqual([{ name: 'Reading lamp' }, { name: undefined }]);
  });

  it.each([
    ['light.desk', ['small', 'medium', 'tall', 'large']],
    ['switch.plug', ['small', 'medium']],
    ['cover.shutter', ['small', 'medium', 'tall', 'large']],
    ['lock.door', ['small', 'medium']],
    ['sensor.nothing', ['small']],
  ] as const)('offers the sizes of the domain of %s, and no others', async (id, sizes) => {
    const element = await mount([entity(id, 0, 0, 'small')], 0);

    expect(radios(element).map((radio) => radio.value)).toEqual(sizes);
  });

  it('offers only the shapes that serve the device, and says that some are left out', async () => {
    // A light that only switches has no gauge (FR-033).
    const states = {
      'light.porch': {
        entity_id: 'light.porch',
        state: 'on',
        attributes: { supported_color_modes: ['onoff'] },
      },
    };
    const plain = await mount([entity('light.porch', 0, 0, 'small')], 0, {
      hass: server.hass({ states }),
    });
    const dimmer = await mount([entity('light.desk', 0, 0, 'small')], 0);

    expect(radios(plain).map((radio) => radio.value)).toEqual(['small', 'medium']);
    expect(said(plain)).toContain('Only the shapes that serve this device are offered.');
    expect(said(dimmer)).not.toContain('Only the shapes');
  });

  it('keeps the shape a tile has, even if it serves the device no more', async () => {
    const states = {
      'light.porch': {
        entity_id: 'light.porch',
        state: 'on',
        attributes: { supported_color_modes: ['onoff'] },
      },
    };
    const element = await mount([entity('light.porch', 0, 0, 'large')], 0, {
      hass: server.hass({ states }),
    });

    expect(radios(element).map((radio) => [radio.value, radio.checked])).toEqual([
      ['small', false],
      ['medium', false],
      ['large', true],
    ]);
  });

  it('names the four shapes and what each one gives', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'tall')], 0);

    const shapes = Array.from(picker(element)!.querySelectorAll('.shape'), words);

    expect(shapes).toEqual([
      'Small One tap',
      'Wide With buttons',
      'Tall A thin gauge',
      'Large A big gauge',
    ]);
    expect(words(picker(element)!.querySelector('legend')!)).toBe('Shape');
  });

  it('says what the size in front does, in the words of its domain', async () => {
    const light = await mount([entity('light.desk', 0, 0, 'large')], 0);
    const lock = await mount([entity('lock.door', 0, 0, 'small')], 0);

    expect(said(light)).toContain('A vertical gauge to drag for the level.');
    expect(said(light)).not.toContain('safe thing');
    expect(said(lock)).toContain('A tap does the safe thing.');
    expect(said(lock)).not.toContain('vertical gauge');
  });

  it('has the words of every size of every domain of the table, in both languages', async () => {
    for (const language of ['en', 'fr'] as const) {
      for (const domain of Object.keys(DOMAINS)) {
        for (const size of DOMAINS[domain]!.sizes) {
          const element = await mount([entity(`${domain}.x`, 0, 0, size)], 0, {
            localize: homeAssistantLocalize(language),
          });
          const sentences = Array.from(picker(element)!.querySelectorAll('.sentence')).map(words);

          expect(sentences, `${language} ${domain} ${size}`).toHaveLength(1);
          expect(sentences[0], `${language} ${domain} ${size}`).not.toBe('');
          expect(said(element), `${language} ${domain}`).not.toContain('Translation Error');
          element.remove();
        }
      }
    }
  });

  it('checks the size the tile has, and asks for another one when it is picked', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'small')], 0);
    const asked = events(element, 'zellige-ed-resize');

    expect(radios(element).map((radio) => radio.checked)).toEqual([true, false, false, false]);
    radios(element)[1]!.click();

    expect(asked).toEqual([{ size: 'medium' }]);
  });

  it('greys a size whose neighbouring places are taken, and says by what', async () => {
    const tiles = [entity('light.desk', 0, 0, 'small'), entity('switch.plug', 1, 0, 'small')];
    const element = await mount(tiles, 0);
    const asked = events(element, 'zellige-ed-resize');

    const [, medium, , large] = radios(element);

    expect(medium!.disabled).toBe(true);
    expect(large!.disabled).toBe(true);
    expect(said(element)).toContain('The next place is taken by plug.');
    medium!.click();
    expect(asked).toEqual([]);
  });

  it('greys a size that would leave the grid, and says so', async () => {
    const element = await mount([entity('light.desk', 3, 2, 'small')], 0);

    expect(radios(element).map((radio) => radio.disabled)).toEqual([false, true, true, true]);
    expect(said(element)).toContain('Too close to the edge of the grid.');
  });

  it('shows the icon, by its name, and asks to change it', async () => {
    const element = await mount(
      [entity('light.desk', 0, 0, 'small', { icon: 'light-pendant' })],
      0,
    );
    const asked = events(element, 'zellige-ed-icon');

    expect(said(element)).toContain('Pendant light');
    root(element).querySelector<HTMLButtonElement>('.change')!.click();

    expect(asked).toHaveLength(1);
  });

  it('shows the icon the device starts with when none was chosen', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'small')], 0);

    expect(root(element).querySelector('.change')).not.toBeNull();
    expect(root(element).querySelector('.icon-name')!.textContent!.trim()).not.toBe('');
  });

  it('asks to close itself, which is the way back to the devices to add', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'small')], 0);
    const asked = events(element, 'zellige-ed-tile-close');

    root(element).querySelector<HTMLButtonElement>('.close')!.click();

    expect(asked).toHaveLength(1);
  });

  it('asks to take the tile off the page', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'small')], 0);
    const asked = events(element, 'zellige-ed-remove');

    root(element).querySelector<HTMLButtonElement>('.remove')!.click();

    expect(asked).toHaveLength(1);
  });

  it('shows « Tout éteindre » and the tile of a room without a device or a domain', async () => {
    const tiles: Tile[] = [
      { col: 0, row: 0, size: 'small', kind: 'lights_off' },
      { col: 1, row: 0, size: 'small', kind: 'screen', screen_id: 'kitchen' },
    ];
    const lights = await mount(tiles, 0);
    const room = await mount(tiles, 1);

    expect(radios(lights).map((radio) => radio.value)).toEqual(['small']);
    expect(radios(room).map((radio) => radio.value)).toEqual(['small', 'medium']);
    expect(said(lights)).toContain('Turns off the lights of this room.');
    expect(said(room)).toContain('A tap shows the screen of that room.');
  });

  it('is in French when Home Assistant speaks French', async () => {
    const element = await mount([entity('light.desk', 0, 0, 'large')], 0, {
      localize: homeAssistantLocalize('fr'),
    });

    expect(said(element)).toContain("Retirer de l'écran");
    expect(said(element)).toContain('Une jauge verticale à glisser pour le niveau.');
  });
});
