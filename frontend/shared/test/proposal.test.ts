import { describe, expect, it, vi } from 'vitest';

import { DOMAINS } from '../src/domains';
import type { Hass } from '../src/hass';
import { CATALOG_SUBSCRIBE } from '../src/websocket/catalog-subscribe';
import { getProposal } from '../src/websocket/proposal-get';

describe('the proposal of a room', () => {
  it('asks the server for the room, and gives its answer back', async () => {
    const answer = { summary: { devices: 12, pages: 2, by_domain: { light: 4 } } };
    const callWS = vi.fn().mockResolvedValue(answer);
    const hass: Hass = { callWS };

    expect(await getProposal(hass, 'living_room')).toBe(answer);

    expect(callWS).toHaveBeenCalledWith({
      type: 'zellige/proposal/get',
      area_ids: ['living_room'],
    });
  });

  it('asks in a format when it is not the square one', async () => {
    const callWS = vi.fn().mockResolvedValue({});

    await getProposal({ callWS }, 'living_room', 'adaptive');
    await getProposal({ callWS }, 'living_room', 'square');

    expect(callWS.mock.calls).toEqual([
      [{ type: 'zellige/proposal/get', area_ids: ['living_room'], format: 'adaptive' }],
      [{ type: 'zellige/proposal/get', area_ids: ['living_room'] }],
    ]);
  });

  it('lets the error of the server through', async () => {
    const hass: Hass = { callWS: () => Promise.reject({ code: 'empty_area' }) };

    await expect(getProposal(hass, 'cellar')).rejects.toEqual({ code: 'empty_area' });
  });

  it('rejects at once before Home Assistant is there', async () => {
    await expect(getProposal({}, 'living_room')).rejects.toThrow('No connection');
  });

  it('follows the catalog with the name of the command', () => {
    expect(CATALOG_SUBSCRIBE).toEqual({ type: 'zellige/catalog/subscribe' });
  });
});

describe('what the table says of each domain', () => {
  const rows = Object.entries(DOMAINS);

  it('has 33 domains', () => {
    expect(rows).toHaveLength(33);
  });

  it.each(rows)('proposes a size that %s allows', (_domain, row) => {
    expect(row.sizes).toContain(row.proposed);
  });

  it.each(rows)('finds %s one way', (_domain, row) => {
    expect(['device', 'hand', 'area']).toContain(row.find);
  });
});
