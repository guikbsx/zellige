import { describe, expect, it, vi } from 'vitest';

import type { Hass } from '../src/hass';
import { HOME_SUBSCRIBE } from '../src/websocket/home-subscribe';
import { saveHome } from '../src/websocket/home-save';
import { deletePanel } from '../src/websocket/panels-delete';
import { dissociatePanel } from '../src/websocket/panels-dissociate';
import { followPanel } from '../src/websocket/panels-follow';
import { restorePanel } from '../src/websocket/panels-restore';
import { getProposal } from '../src/websocket/proposal-get';

const PANEL = 'k3m9x2q7v1b8n4c6';

const hassAnswering = <T>(answer: T) => {
  const callWS = vi.fn(async () => answer);
  return { callWS, hass: { callWS } as unknown as Hass };
};

describe('the commands of 0.4.0', () => {
  it.each([
    ['delete', deletePanel],
    ['dissociate', dissociatePanel],
    ['restore', restorePanel],
  ] as const)('%s names the panel', async (name, command) => {
    const { callWS, hass } = hassAnswering(null);

    await command(hass, PANEL);

    expect(callWS).toHaveBeenCalledWith({ type: `zellige/panels/${name}`, panel_id: PANEL });
  });

  it('follows the state of a panel and the generated « Maison »', () => {
    expect(followPanel(PANEL)).toEqual({ type: 'zellige/panels/follow', panel_id: PANEL });
    expect(HOME_SUBSCRIBE).toEqual({ type: 'zellige/home/subscribe' });
  });

  it('saves the choices of « Maison » alone', async () => {
    const { callWS, hass } = hassAnswering({ rev: 3 });

    await saveHome(hass, 2, { hidden_areas: ['cave'] });

    expect(callWS).toHaveBeenCalledWith({
      type: 'zellige/home/save',
      base_rev: 2,
      home: { hidden_areas: ['cave'] },
    });
  });

  it('asks the proposal of several rooms, with the name chosen', async () => {
    const { callWS, hass } = hassAnswering({});

    await getProposal(hass, ['salon', 'cuisine'], 'square', 'Salon et cuisine');

    expect(callWS).toHaveBeenCalledWith({
      type: 'zellige/proposal/get',
      area_ids: ['salon', 'cuisine'],
      name: 'Salon et cuisine',
    });
  });
});
