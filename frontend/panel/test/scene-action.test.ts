// @vitest-environment happy-dom
// A scene or an action is chosen in the search of « Add a device », as any device
// (specs/007-search-dashboards-motion, T020; FR-015): no window of its own any more.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import {
  CATALOG,
  cleanScreenTests,
  click,
  entity,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  tile,
  type,
  words,
} from './screen-fixtures';
import type { ZelligePanel } from '../src/zellige-panel';

const HOUSE: Catalog = {
  ...CATALOG,
  entities: [
    ...CATALOG.entities,
    entity('scene.evening', 'Evening', 'living'),
    entity('scene.morning', 'Morning', 'kitchen'),
    entity('script.bedtime', 'Bedtime', 'living'),
    entity('script.tidy', 'Tidy up', null),
  ],
};

const list = (panel: ZelligePanel) => parts(panel).devices;
const lines = (panel: ZelligePanel) => Array.from(list(panel).querySelectorAll('li'));
const names = (panel: ZelligePanel) =>
  lines(panel).map((one) => words(one.querySelector('.name')!));
const lineOf = (panel: ZelligePanel, name: string) =>
  lines(panel).find((one) => words(one.querySelector('.name')!) === name)!;
const pick = (panel: ZelligePanel, domain: string) =>
  click(panel, inside(list(panel), `.type[data-type="${domain}"]`));

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

describe('a scene or an action', () => {
  it('has no window nor button of its own, nor do the devices of other rooms', async () => {
    const panel = await open(salon(), HOUSE);

    expect(list(panel).querySelector('[data-picker]')).toBeNull();
    expect(words(list(panel))).not.toContain('Devices from other rooms');
    expect(words(list(panel))).not.toContain('Scene or action');
  });

  it('has its type in the line of types', async () => {
    const panel = await open(salon(), HOUSE);

    await pick(panel, 'scene');
    expect(names(panel)).toEqual(['Evening']);
    await pick(panel, 'script');
    expect(names(panel)).toEqual(['Bedtime']);
  });

  it('of another room, or of none, is found by typing', async () => {
    const panel = await open(salon(), HOUSE);

    await type(panel, inside<HTMLInputElement>(list(panel), 'input[type="search"]'), 'tidy');

    expect(names(panel)).toEqual(['Tidy up']);
  });

  it('is put on the page as a tile, and is not triggered', async () => {
    const panel = await open(salon(), HOUSE);

    await click(panel, lineOf(panel, 'Evening').querySelector('.plus'));
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles.at(-1)).toMatchObject({
      kind: 'entity',
      entity_id: 'scene.evening',
      size: 'small',
    });
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('that is already on another page is shown rather than added', async () => {
    const screen = salon([
      [tile('light.desk', 0, 0, 'small')],
      [tile('scene.evening', 0, 0, 'small')],
    ]);
    const panel = await open(screen, HOUSE);

    await click(panel, lineOf(panel, 'Evening').querySelector('.plus.show'));

    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(inside(tabs, '[aria-selected="true"]').getAttribute('aria-label')).toBe('Salon 2');
    expect(server.writes).toEqual([]);
  });
});
