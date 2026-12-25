// @vitest-environment happy-dom
// The tiles of energy in the editor: placing them, and the list of those there can be, which
// Home Assistant is asked about only by who looks for them (FR-023).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forget } from '@zellige/shared/energy/data';
import type { Hass } from '@zellige/shared/hass';
import type { Screen } from '@zellige/shared/layout';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { isRef, tileFor } from '../src/pickers/refs';
import { defaultIcon, labelOf } from '../src/screen/devices';
import { applyAdd, planFor } from '../src/screen/add';
import '../src/search/search';
import type { ZelligeEdSearch } from '../src/search/search';
import { screenOf } from './fake-zellige';

const screen = (): Screen => screenOf('salon', 'Salon');
const names = { hass: undefined, catalog: undefined, screens: [], say: (key: string) => key };

describe('a tile of energy on a page', () => {
  it('takes the size of its drawing, and is found again by what it shows', () => {
    const plan = planFor(screen(), 0, 'energy:house');
    expect(plan).toMatchObject({ kind: 'direct', size: 'large' });

    const next = applyAdd(screen(), 'energy:house', plan.kind === 'direct' ? plan : undefined);
    const added = next.pages[0]!.tiles.at(-1)!;

    expect(added).toMatchObject({ kind: 'energy', what: 'house' });
    expect(added.entity_id).toBeUndefined();
    expect(planFor(next, 0, 'energy:house')).toEqual({ kind: 'placed', page: 0 });
    expect(isRef(added, 'energy:solar')).toBe(false);
  });

  it('has the name and the icon of what it shows', () => {
    const tile = tileFor('energy:gas', 'small', { col: 0, row: 0 });

    expect(labelOf(tile, names as never)).toBe('wall_energy_gas');
    expect(defaultIcon(undefined, tile)).toBe('gas-meter');
  });
});

describe('the energy in the list of what can be added', () => {
  beforeEach(() => forget());
  afterEach(() => document.body.replaceChildren());

  async function listed(prefs: unknown) {
    const callWS = vi.fn(async (message: { type: string }) => {
      if (message.type !== 'energy/get_prefs') throw new Error('unknown');
      if (!prefs) throw new Error('No prefs');
      return prefs;
    });
    const list = document.createElement('zellige-ed-search') as ZelligeEdSearch;
    list.hass = { language: 'en', states: {}, callWS } as unknown as Hass;
    list.localize = homeAssistantLocalize('en');
    list.screen = screen();
    list.catalog = {
      areas: [],
      floors: [],
      labels: [],
      integrations: [],
      entities: [],
      sensors: [],
    };
    document.body.append(list);
    const settle = async () => {
      for (let turn = 0; turn < 4; turn += 1) {
        await new Promise((resolve) => setTimeout(resolve));
        await list.updateComplete;
      }
    };
    await settle();
    return { list, callWS, settle, root: list.shadowRoot! };
  }

  it('asks nothing until unfolded, then offers what the dashboard holds', async () => {
    const { callWS, root, settle, list } = await listed({
      energy_sources: [{ type: 'solar', stat_energy_from: 'sensor.solar' }],
    });
    const added = vi.fn();
    list.addEventListener('zellige-ed-add', (event) => added((event as CustomEvent).detail));
    expect(callWS).not.toHaveBeenCalled();

    root.querySelector<HTMLButtonElement>('button.energy')!.click();
    await settle();

    expect(Array.from(root.querySelectorAll('.name'), (one) => one.textContent)).toEqual([
      'House',
      'Solar',
      'Today',
    ]);
    root.querySelector<HTMLButtonElement>('button.plus')!.click();
    expect(added).toHaveBeenCalledWith({ entityId: 'energy:house' });
  });

  it('says what to set in Home Assistant when there is no Energy dashboard', async () => {
    const { root, settle } = await listed(null);

    root.querySelector<HTMLButtonElement>('button.energy')!.click();
    await settle();

    expect(root.textContent).toContain('set up the Energy dashboard');
  });
});
