// @vitest-environment happy-dom
// Heat and air (specs/008, wave 3): the dial of a heating, its tiles, and the fan and the
// humidifier beside them.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { templateFor } from '@zellige/shared/draw/templates';
import { sayer } from '@zellige/shared/strings';
import { usefulSizes } from '@zellige/shared/shapes';

import { entity, states, tile } from './fake';
import { mountWall } from './mount';

const BOTH = {
  friendly_name: 'Upstairs',
  hvac_modes: ['off', 'heat_cool'],
  hvac_action: 'heating',
  supported_features: 2,
  target_temp_low: 19,
  target_temp_high: 24,
  current_temperature: 21.5,
  target_temp_step: 1,
};

const view = (id: string, state: string, attributes: Record<string, unknown>) =>
  templateFor(id.split('.')[0]!)({
    hass: {},
    entityId: id,
    state: { entity_id: id, state, attributes },
    level: undefined,
    text: sayer(() => undefined),
  });

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a heating of two setpoints', () => {
  it('has a dial of two ends, warm below and cold above, and no gauge', () => {
    const { dial, gauge } = view('climate.up', 'heat_cool', BOTH);

    expect(gauge).toBeUndefined();
    expect(dial!.ends.map((end) => [end.text, end.tone])).toEqual([
      ['19°', 'hot'],
      ['24°', 'cold'],
    ]);
    expect(dial!.ends[0]!.more).toMatchObject({
      service: 'set_temperature',
      data: { target_temp_low: 20, target_temp_high: 24 },
    });
    expect(dial!.ends[1]!.less!.data).toEqual({ target_temp_low: 19, target_temp_high: 23 });
  });

  it('never lets the low pass the high', () => {
    const { dial } = view('climate.up', 'heat_cool', { ...BOTH, target_temp_low: 24 });

    expect(dial!.ends[0]!.more).toBeUndefined();
    expect(dial!.ends[1]!.less).toBeUndefined();
  });

  it('keeps its large and tall shapes', () => {
    const hass = { states: states(entity('climate.up', 'heat_cool', BOTH)) };

    expect(usefulSizes(hass, 'climate.up')).toEqual(expect.arrayContaining(['large', 'tall']));
  });

  it('moves the end that was touched', async () => {
    const wall = await mountWall(
      [entity('climate.up', 'heat_cool', BOTH)],
      [tile('climate.up', { size: 'large' })],
    );
    const press = async (selector: string) => {
      const found = await wall.part(0, selector);
      found.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      found.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
      await wall.settle();
    };

    await press('.ends button + button');
    await press('.buttons .move');

    expect(wall.callService.mock.calls[0]!.slice(0, 3)).toEqual([
      'climate',
      'set_temperature',
      { entity_id: 'climate.up', target_temp_low: 19, target_temp_high: 23 },
    ]);
  });
});

describe('the tiles of the heat and the air', () => {
  it('colour a heating warm and a cooling cold, the tile itself unfilled', () => {
    const heat = view('climate.a', 'heat', { temperature: 20, current_temperature: 19 });
    const cool = view('climate.a', 'cool', { temperature: 22 });

    expect(heat.tint).toEqual([255, 159, 74]);
    expect(cool.tint).toEqual([111, 183, 255]);
    expect(heat.unlit).toBe(true);
    expect(heat.figure).toEqual({ value: '19°', unit: '' });
  });

  it('give a fan of three speeds its cuts and its two keys', () => {
    const fan = view('fan.a', 'on', {
      supported_features: 1,
      percentage: 33,
      percentage_step: 100 / 3,
    });

    expect(fan.gauge!.cuts).toBe(3);
    expect(fan.wide).toBe('33 %');
    expect(fan.buttons!.map((one) => one.command !== 'sheet' && one.command?.service)).toEqual([
      'turn_off',
      'set_percentage',
    ]);
  });

  it('mark what a humidifier and a water heater measure across their gauge', () => {
    const humidifier = view('humidifier.a', 'on', { humidity: 50, current_humidity: 41 });
    const water = view('water_heater.a', 'eco', {
      supported_features: 1,
      temperature: 55,
      current_temperature: 50,
    });

    expect(humidifier.gauge!.mark).toBe(0.41);
    expect(humidifier.head).toBe('Measured 41 %');
    expect(humidifier.wide).toBe('Target 50 %');
    expect(water.gauge!.mark).toBe(0.5);
  });
});

describe('the full screen of an air conditioner', () => {
  const AIR = {
    friendly_name: 'Air',
    hvac_modes: ['off', 'heat_cool', 'cool'],
    // A temperature, and a humidity to reach.
    supported_features: 1 | 4,
    temperature: 22,
    current_temperature: 23,
    humidity: 50,
  };

  async function opened() {
    const wall = await mountWall(
      [entity('climate.air', 'cool', AIR)],
      [tile('climate.air', { size: 'large' })],
      {
        formatEntityState: (_: unknown, state?: string) =>
          state === 'heat_cool' ? 'Heat/Cool' : String(state),
      },
    );
    await wall.hold(0);
    return wall.sheet()!.shadowRoot!;
  }

  it('gives the humidity one line under the dial, so that it is seen whole', async () => {
    const root = await opened();

    expect(root.querySelector('.column')!.classList).toContain('under');
    const line = root.querySelector('.stepper.line')!;
    expect(line.querySelector('.over')).not.toBeNull();
    expect(line.querySelectorAll('button')).toHaveLength(2);
  });

  it('breaks the name of a mode after its slash only', async () => {
    const root = await opened();
    const mode = root.querySelector('.mode span')!;

    expect(mode.textContent).toBe('Heat/Cool');
    expect(mode.querySelector('wbr')).not.toBeNull();
  });
});
