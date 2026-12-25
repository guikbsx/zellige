// @vitest-environment happy-dom
// What the 0.6.0 verification found on the tiles (specs/008, wave 11).
import './setup';
import { afterEach, describe, expect, it } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import { ZelligeTile } from '@zellige/shared/draw/tile';

import { Commands } from '../src/commands';
import { entity, fakeHass, states, tile } from './fake';

afterEach(() => document.body.replaceChildren());

// Home Assistant keeps the decimals of a state, not those of a value given to it.
async function measure(state: HassState) {
  const { hass } = fakeHass(states(state), {
    formatEntityState: (one: HassState, value?: string) => `${value ?? one.state} ppm`,
  });
  const element = new ZelligeTile();
  element.commands = new Commands(() => element.requestUpdate());
  element.hass = hass;
  element.tile = tile(state.entity_id, { size: 'medium' });
  document.body.append(element);
  await element.updateComplete;
  return element.shadowRoot!.querySelector('.tile')!;
}

describe('a value is written once (FR-007)', () => {
  it.each(['1240.0', '1240.00', '1240'])('for a sensor that says %s', async (value) => {
    const drawn = await measure(
      entity('sensor.air', value, { friendly_name: 'Air', unit_of_measurement: 'ppm' }),
    );

    expect(drawn.classList).toContain('quiet');
  });
});

describe('the styles of a tile', () => {
  const css = () => ZelligeTile.styles.cssText;

  it('puts the name under the dial of a large tile only, not of a tall one', () => {
    expect(css()).toMatch(/\.dialled\.large \.face \.name \{[^}]*position: absolute;/);
    expect(css()).not.toMatch(/\.dialled \.face \.name/);
  });

  it('breaks a word too long for a small tile rather than cutting it', () => {
    expect(css()).toMatch(/\.small \.name \{[^}]*word-break: break-word;/);
    expect(css()).toMatch(/\.small \.name \{[^}]*hyphens: auto;/);
  });
});
