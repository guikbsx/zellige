// The dashboards of Home Assistant that show a screen (specs/007, FR-032, FR-037, FR-038):
// commands Home Assistant does not document, answered here as it does (lovelace/websocket.py
// and helpers/collection.py of the installed version).
import { describe, expect, it } from 'vitest';

import {
  createDashboard,
  dashboardsOf,
  listDashboards,
  removableDashboards,
  removeDashboards,
  type DashboardOptions,
} from '../src/dashboards';
import { FakeLovelace } from './lovelace';

const card = (screen: string) => ({ type: 'custom:zellige-card', screen });
const onlyCard = (screen: string) => ({ views: [{ type: 'panel', cards: [card(screen)] }] });
const strategy = (screen: string) => ({ strategy: { type: 'custom:zellige', screen } });

const OPTIONS: DashboardOptions = {
  title: ' Salon ',
  icon: 'mdi:sofa',
  sidebar: true,
  adminOnly: false,
};

describe('reading what exists', () => {
  it('names the screens each dashboard shows, by the card or the strategy', async () => {
    const server = new FakeLovelace();
    server.add('zellige-salon', onlyCard('salon'));
    server.add('zellige-home', strategy('_home'));
    server.add('mine', {
      views: [{ sections: [{ cards: [{ type: 'vertical-stack', cards: [card('cuisine')] }] }] }],
    });
    server.add('other', { views: [{ cards: [{ type: 'markdown', content: 'x' }] }] });

    const found = await listDashboards(server.hass);

    expect(found.map((one) => [one.url_path, one.screens, one.only])).toEqual([
      ['zellige-salon', ['salon'], true],
      ['zellige-home', ['_home'], true],
      ['mine', ['cuisine'], false],
    ]);
  });

  it.each([
    ['another card', { views: [{ type: 'panel', cards: [card('salon'), { type: 'markdown' }] }] }],
    ['another view', { views: [{ type: 'panel', cards: [card('salon')] }, { cards: [] }] }],
    ['a badge', { views: [{ cards: [card('salon')], badges: ['person.alix'] }] }],
    ['a section', { views: [{ cards: [card('salon')], sections: [{ cards: [] }] }] }],
    ['something beside the views', { ...onlyCard('salon'), kiosk: { on: true } }],
  ])('does not take a dashboard with %s for one that shows only the screen', async (_what, c) => {
    const server = new FakeLovelace();
    server.add('zellige-salon', c);

    expect((await listDashboards(server.hass))[0]!.only).toBe(false);
  });

  it('still takes it when Home Assistant wrote a title, or empty lists', async () => {
    const server = new FakeLovelace();
    server.add('zellige-salon', {
      title: 'Salon',
      views: [{ title: 'A', path: 'a', type: 'panel', badges: [], cards: [card('salon')] }],
    });

    expect((await listDashboards(server.hass))[0]!.only).toBe(true);
  });

  it('skips a dashboard whose configuration cannot be read', async () => {
    const server = new FakeLovelace();
    server.add('empty', undefined);
    server.add('zellige-salon', onlyCard('salon'));

    expect((await listDashboards(server.hass)).map((one) => one.url_path)).toEqual([
      'zellige-salon',
    ]);
  });

  it('shows nothing when Home Assistant refuses, or without a connection', async () => {
    const server = new FakeLovelace();
    server.add('zellige-salon', onlyCard('salon'));
    server.refuse.add('lovelace/dashboards/list');

    expect(await listDashboards(server.hass)).toEqual([]);
    expect(await listDashboards({})).toEqual([]);
  });
});

describe('creating', () => {
  it('creates the dashboard, then puts the card in it', async () => {
    const server = new FakeLovelace();

    await expect(createDashboard(server.hass, 'salon', OPTIONS)).resolves.toBe('zellige-salon');

    expect(server.writes).toEqual([
      {
        type: 'lovelace/dashboards/create',
        url_path: 'zellige-salon',
        title: 'Salon',
        icon: 'mdi:sofa',
        show_in_sidebar: true,
        require_admin: false,
        mode: 'storage',
      },
      { type: 'lovelace/config/save', url_path: 'zellige-salon', config: onlyCard('salon') },
    ]);
  });

  it('writes the address of « Maison » and of an identifier with a dash, and no empty icon', async () => {
    const server = new FakeLovelace();

    await createDashboard(server.hass, '_home', { ...OPTIONS, icon: '  ' });
    await createDashboard(server.hass, 'salon_2', OPTIONS);

    expect(server.dashboards.map((one) => one.url_path)).toEqual([
      'zellige-home',
      'zellige-salon-2',
    ]);
    expect(server.writes[0]).not.toHaveProperty('icon');
  });

  it('takes the next address when one is taken', async () => {
    const server = new FakeLovelace();
    server.add('zellige-salon', undefined);
    server.add('zellige-salon-2', undefined);

    await expect(createDashboard(server.hass, 'salon', OPTIONS)).resolves.toBe('zellige-salon-3');
  });

  it('fails when Home Assistant refuses, and tries no other address', async () => {
    const server = new FakeLovelace();
    server.refuse.add('lovelace/dashboards/create');

    await expect(createDashboard(server.hass, 'salon', OPTIONS)).rejects.toBeDefined();
    expect(server.writes).toHaveLength(1);
  });

  it('takes away the empty dashboard when the card cannot be saved in it', async () => {
    const server = new FakeLovelace();
    server.refuse.add('lovelace/config/save');

    await expect(createDashboard(server.hass, 'salon', OPTIONS)).rejects.toBeDefined();

    expect(server.dashboards).toEqual([]);
  });

  it('fails without a connection', async () => {
    await expect(createDashboard({}, 'salon', OPTIONS)).rejects.toBeDefined();
  });
});

describe('deleting with a screen', () => {
  const house = () => {
    const server = new FakeLovelace();
    server.add('zellige-salon', onlyCard('salon'), { title: 'Salon' });
    server.add('by-strategy', strategy('salon'));
    server.add('lovelace', onlyCard('salon'), { title: 'Overview' });
    server.add('yaml-one', onlyCard('salon'), { mode: 'yaml' });
    server.add('mine', { views: [{ cards: [card('salon'), { type: 'markdown' }] }] });
    server.add('zellige-cuisine', onlyCard('cuisine'));
    return server;
  };

  it('offers those that show only this screen, and names the others', async () => {
    const found = await listDashboards(house().hass);
    const paths = (list: Array<{ url_path: string }>) => list.map((one) => one.url_path);

    expect(paths(dashboardsOf(found, 'salon'))).toEqual([
      'zellige-salon',
      'by-strategy',
      'lovelace',
      'yaml-one',
      'mine',
    ]);
    // Never the default one, never one written by hand in a file, never one with more in it.
    expect(paths(removableDashboards(found, 'salon'))).toEqual(['zellige-salon', 'by-strategy']);
  });

  it('removes those asked for', async () => {
    const server = house();
    const ids = removableDashboards(await listDashboards(server.hass), 'salon').map(
      (one) => one.id,
    );

    await removeDashboards(server.hass, 'salon', ids);

    expect(server.dashboards.map((one) => one.url_path)).toEqual([
      'lovelace',
      'yaml-one',
      'mine',
      'zellige-cuisine',
    ]);
  });

  it('keeps one where something was added since the question', async () => {
    const server = house();
    const ids = removableDashboards(await listDashboards(server.hass), 'salon').map(
      (one) => one.id,
    );
    server.configs.set('zellige-salon', { views: [{ cards: [card('salon'), { type: 'map' }] }] });

    await removeDashboards(server.hass, 'salon', ids);

    expect(server.dashboards.map((one) => one.url_path)).toContain('zellige-salon');
    expect(server.dashboards.map((one) => one.url_path)).not.toContain('by-strategy');
  });

  it('says nothing when a deletion is refused', async () => {
    const server = house();
    server.refuse.add('lovelace/dashboards/delete');

    await expect(
      removeDashboards(server.hass, 'salon', ['zellige_salon']),
    ).resolves.toBeUndefined();
  });
});
