// @vitest-environment happy-dom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Size, Tile } from '@zellige/shared/layout';

import { Commands } from '../src/commands';
import { ZelligeTile } from '@zellige/shared/draw/tile';
import { entity, fakeHass, pointer, states, tile } from './fake';

const DESK = entity('light.desk', 'on', {
  friendly_name: 'Desk lamp',
  supported_color_modes: ['brightness'],
  brightness: 153,
});

async function mount(hass: Hass, shown: Tile) {
  const element = new ZelligeTile();
  element.commands = new Commands(() => element.requestUpdate());
  element.hass = hass;
  element.tile = shown;
  document.body.append(element);
  await element.updateComplete;
  const root = element.shadowRoot!;
  const main = root.querySelector<HTMLElement>('.main')!;
  // A tile of 218 × 218 at the corner of the page.
  main.getBoundingClientRect = () => ({ top: 0, height: 218 }) as DOMRect;
  const read = (selector: string) =>
    root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  return { element, root, main, read };
}

beforeEach(() => {
  // Springs stand still: the drawing is where it ends up.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('zellige-tile', () => {
  it.each<Size>(['small', 'medium', 'large'])('draws a %s light', async (size) => {
    const { root, main, read } = await mount(
      fakeHass(states(DESK)).hass,
      tile('light.desk', { size }),
    );

    expect(root.querySelector('.tile')!.classList).toContain(size);
    expect(read('.name')).toBe('Desk lamp');
    expect(read('.word')).toBe('word on');
    expect(main.getAttribute('aria-label')).toContain('Desk lamp, word on');
    expect(main.getAttribute('aria-pressed')).toBe('true');
    expect(read('.figure')).toBe(size === 'small' ? undefined : '60 %');
    expect(root.querySelector('.handle') !== null).toBe(size === 'large');
  });

  it('shows no figure on a medium tile that is off', async () => {
    const off = { ...DESK, state: 'off', attributes: { ...DESK.attributes, brightness: null } };
    const { main, read } = await mount(
      fakeHass(states(off)).hass,
      tile('light.desk', { size: 'medium' }),
    );

    expect(read('.figure')).toBeUndefined();
    expect(main.getAttribute('aria-label')).toBe('Desk lamp, word off');
  });

  it('takes the name and the icon chosen for the tile', async () => {
    const { read } = await mount(
      fakeHass(states(DESK)).hass,
      tile('light.desk', { name: 'Reading', icon: 'fan' }),
    );

    expect(read('.name')).toBe('Reading');
  });

  it('asks Home Assistant for the name, as device and entity', async () => {
    const formatEntityName = vi.fn(() => 'Office Desk lamp');
    const { read } = await mount(
      fakeHass(states(DESK), { formatEntityName }).hass,
      tile('light.desk'),
    );

    expect(read('.name')).toBe('Office Desk lamp');
    expect(formatEntityName).toHaveBeenCalledWith(DESK, [{ type: 'device' }, { type: 'entity' }], {
      separator: ' ',
    });
  });

  it('never writes a raw identifier', async () => {
    const { read } = await mount(
      fakeHass(states(entity('light.hall_lamp', 'off'))).hass,
      tile('light.hall_lamp'),
    );

    expect(read('.name')).toBe('hall lamp');
  });

  it('greys a device that is gone or unreachable, and does nothing', async () => {
    const { hass, callService } = fakeHass(states(entity('light.desk', 'unavailable')));
    const { root, main, read } = await mount(hass, tile('light.desk'));
    const gone = await mount(hass, tile('light.gone'));

    main.click();

    expect(read('.word')).toBe('Unreachable');
    expect(root.querySelector('.tile')!.classList).toContain('unavailable');
    expect(gone.read('.name')).toBe('Unknown device');
    expect(callService).not.toHaveBeenCalled();
  });

  it('redraws only when its own entity changes', async () => {
    const render = vi.spyOn(
      ZelligeTile.prototype as unknown as { render: () => unknown },
      'render',
    );
    const other = entity('light.other', 'off');
    const { hass } = fakeHass(states(DESK, other));
    const { element } = await mount(hass, tile('light.desk'));
    render.mockClear();

    element.hass = { ...hass, states: states(DESK, entity('light.other', 'on')) };
    await element.updateComplete;
    expect(render).not.toHaveBeenCalled();

    element.hass = { ...hass, states: states({ ...DESK, state: 'off' }, other) };
    await element.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('acts on a tap, and shows what was asked at once', async () => {
    const { hass, callService } = fakeHass(states(DESK));
    const { element, main, read } = await mount(hass, tile('light.desk'));

    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await element.updateComplete;

    expect(callService).toHaveBeenCalledWith(
      'light',
      'turn_off',
      { entity_id: 'light.desk' },
      undefined,
      false,
    );
    expect(read('.word')).toBe('Sending…');
    expect(main.getAttribute('aria-pressed')).toBe('false');
  });

  it('does nothing when the finger moves away', async () => {
    const { hass, callService } = fakeHass(states(DESK));
    const { main } = await mount(hass, tile('light.desk'));

    pointer(main, 'pointerdown');
    pointer(main, 'pointermove', 90, 50);
    pointer(main, 'pointerup', 90, 50);

    expect(callService).not.toHaveBeenCalled();
  });

  it('acts with the circle of the icon', async () => {
    const climate = entity('climate.room', 'heat', { supported_features: 385, temperature: 20 });
    const { hass, callService } = fakeHass(states(climate));
    const { root, main } = await mount(hass, tile('climate.room'));
    const circle = root.querySelector<HTMLElement>('.hit')!;

    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    expect(callService).not.toHaveBeenCalled();
    expect(circle.getAttribute('aria-label')).toBe('room: Turn off');
    circle.click();

    expect(callService).toHaveBeenCalledWith(
      'climate',
      'turn_off',
      { entity_id: 'climate.room' },
      undefined,
      false,
    );
  });

  it('acts on a long press of a plug, and not of a light', async () => {
    vi.useFakeTimers();
    const plug = entity('switch.fan', 'off');
    const { hass, callService } = fakeHass(states(DESK, plug));
    const light = await mount(hass, tile('light.desk'));
    const fan = await mount(hass, tile('switch.fan'));

    pointer(light.main, 'pointerdown');
    vi.advanceTimersByTime(500);
    pointer(light.main, 'pointerup');
    expect(callService).not.toHaveBeenCalled();

    pointer(fan.main, 'pointerdown');
    vi.advanceTimersByTime(500);
    pointer(fan.main, 'pointerup');
    expect(callService).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('follows the finger on a gauge, and sends the value on release only', async () => {
    const { hass, callService } = fakeHass(states(DESK));
    const { element, main, read } = await mount(hass, tile('light.desk', { size: 'large' }));

    // The lamp is at 60 %: the gauge leaves from there, wherever the finger landed.
    pointer(main, 'pointerdown', 50, 150);
    pointer(main, 'pointermove', 50, 94);
    await element.updateComplete;

    expect(read('.figure')).toBe('77 %');
    expect(callService).not.toHaveBeenCalled();

    pointer(main, 'pointerup', 50, 94);
    await element.updateComplete;
    expect(callService).toHaveBeenCalledTimes(1);
    expect(callService.mock.calls[0]).toContainEqual({
      entity_id: 'light.desk',
      brightness_pct: 77,
    });
    expect(read('.figure')).toBe('77 %');
  });

  const LAMP_OFF = { ...DESK, state: 'off', attributes: { ...DESK.attributes, brightness: null } };
  const HEATING = entity('climate.room', 'heat', {
    temperature: 19,
    min_temp: 7,
    max_temp: 35,
    supported_features: 1,
  });

  it.each([
    ['a lamp that is off', LAMP_OFF],
    ['a lamp that is on', DESK],
    ['a heater', HEATING],
  ])('is left alone by a brush near the top of %s', async (_what, state) => {
    const { hass, callService } = fakeHass(states(state));
    const { element, main } = await mount(hass, tile(state.entity_id, { size: 'large' }));

    pointer(main, 'pointerdown', 50, 30);
    pointer(main, 'pointermove', 50, 10);
    pointer(main, 'pointerup', 50, 10);
    await element.updateComplete;

    expect(callService).not.toHaveBeenCalled();
  });

  it('reaches both ends of a gauge in one push across the tile', async () => {
    const { hass, callService } = fakeHass(states(LAMP_OFF));
    const { element, main } = await mount(hass, tile('light.desk', { size: 'large' }));

    pointer(main, 'pointerdown', 50, 216);
    pointer(main, 'pointermove', 50, 0);
    pointer(main, 'pointerup', 50, 0);
    await element.updateComplete;

    expect(callService.mock.calls[0]).toContainEqual({
      entity_id: 'light.desk',
      brightness_pct: 100,
    });
  });

  it('keeps a grey band and its handle when the light is off', async () => {
    const off = { ...DESK, state: 'off', attributes: { ...DESK.attributes, brightness: null } };
    const { root, read } = await mount(
      fakeHass(states(off)).hass,
      tile('light.desk', { size: 'large' }),
    );

    const fill = root.querySelector<HTMLElement>('.fill')!;
    expect(fill.style.height).toBe('30px');
    expect(fill.classList).not.toContain('lit');
    expect(root.querySelector('.handle')).not.toBeNull();
    expect(read('.figure')).toBe('0 %');
  });

  it('is named for the action it will be, when it has no device', async () => {
    const { read } = await mount(fakeHass().hass, {
      col: 0,
      row: 0,
      size: 'small',
      kind: 'lights_off',
    });

    expect(read('.name')).toBe('All lights off');
  });
});

describe('a lit, a switched off and an action tile (specs/005, FR-001, FR-002)', () => {
  const drawn = async (devices: Parameters<typeof states>, shown: Tile) => {
    const { root } = await mount(fakeHass(states(...devices)).hass, shown);
    return {
      tile: root.querySelector('.tile')!.classList,
      circle: root.querySelector('.circle')!.classList,
    };
  };
  const OFF = { ...DESK, state: 'off', attributes: { supported_color_modes: ['brightness'] } };

  it.each<Size>(['small', 'medium'])('fills a lit %s tile with the colour', async (size) => {
    const { tile: classes, circle } = await drawn([DESK], tile('light.desk', { size }));

    expect(classes).toContain('lit');
    expect(classes).not.toContain('off');
    expect(circle).toContain('on');
  });

  it('leaves a large gauge neutral above its fill: the circle says it is on', async () => {
    const { tile: classes, circle } = await drawn([DESK], tile('light.desk', { size: 'large' }));

    expect(classes).not.toContain('lit');
    expect(classes).not.toContain('off');
    expect(circle).toContain('on');
  });

  it('fills a lit large tile that has no gauge', async () => {
    const plug = entity('switch.fan', 'on');
    const { tile: classes } = await drawn([plug], tile('switch.fan', { size: 'large' }));

    expect(classes).toContain('lit');
  });

  it.each<Size>(['small', 'medium', 'large'])(
    'dims the name of a %s light that is off, its circle an outline',
    async (size) => {
      const { tile: classes, circle } = await drawn([OFF], tile('light.desk', { size }));

      expect(classes).toContain('off');
      expect(classes).not.toContain('lit');
      expect(circle).not.toContain('on');
    },
  );

  it.each([
    ['a scene', entity('scene.movie', 'unknown'), tile('scene.movie')],
    ['a button', entity('button.bell', 'unknown'), tile('button.bell', { size: 'medium' })],
  ])('keeps %s neutral, its name plain and its circle an outline', async (_what, state, shown) => {
    const { tile: classes, circle } = await drawn([state], shown);

    expect(classes).not.toContain('lit');
    expect(classes).not.toContain('off');
    expect(circle).not.toContain('on');
    expect(circle).not.toContain('go');
  });

  it('keeps « All lights off » neutral, its name plain', async () => {
    const { tile: classes, circle } = await drawn([], {
      col: 0,
      row: 0,
      size: 'small',
      kind: 'lights_off',
    });

    expect(classes).not.toContain('off');
    expect(circle).not.toContain('on');
    expect(circle).not.toContain('go');
  });

  it('keeps the name of a reading plain: it is not switched off', async () => {
    const speed = entity('select.speed', 'calm');
    const { tile: classes } = await drawn([speed], tile('select.speed', { size: 'medium' }));

    expect(classes).not.toContain('off');
  });

  it('writes a lit tile in the ink of the colour, its circle inverted', () => {
    const css = ZelligeTile.styles.cssText;
    expect(css).toMatch(/\.tile\.lit \{[^}]*background: var\(--accent\);[^}]*color: var\(--on-accent\);/);
    expect(css).toMatch(
      /\.tile\.lit \.circle\.on \{[^}]*background-color: var\(--on-accent\);[^}]*color: var\(--accent\);/,
    );
    expect(css).toMatch(/\.tile\.off \.name \{[^}]*color: var\(--sub\);/);
  });
});

describe('the line of state (specs/005, FR-003)', () => {
  const drawn = async (state: ReturnType<typeof entity>, size: Size = 'medium') => {
    const { element, root, read } = await mount(
      fakeHass(states(state)).hass,
      tile(state.entity_id, { size }),
    );
    const quiet = root.querySelector('.tile')!.classList.contains('quiet');
    return { element, root, read, quiet };
  };

  it.each([
    ['light.desk', 'on'],
    ['light.desk', 'off'],
    ['switch.plug', 'on'],
    ['fan.desk', 'off'],
    ['humidifier.room', 'on'],
    ['input_boolean.guest', 'off'],
    ['remote.tv', 'on'],
    ['media_player.tv', 'off'],
    ['media_player.tv', 'on'],
    ['automation.lights', 'on'],
    ['automation.lights', 'off'],
    ['siren.hall', 'off'],
    ['climate.room', 'off'],
    ['water_heater.tank', 'off'],
    ['timer.eggs', 'idle'],
    ['timer.eggs', 'active'],
  ])('is not written when the colour says it: %s %s', async (id, state) => {
    const { quiet, root } = await drawn(entity(id, state));

    expect(quiet).toBe(true);
    // Whoever cannot see the colour still hears the state.
    expect(root.querySelector('.main')!.getAttribute('aria-label')).toContain(
      root.querySelector('.word')!.textContent!,
    );
  });

  it.each([
    ['lock.door', 'locked'],
    ['lock.door', 'jammed'],
    ['cover.blind', 'open'],
    ['cover.blind', 'closed'],
    ['media_player.tv', 'playing'],
    ['media_player.tv', 'paused'],
    ['vacuum.robot', 'docked'],
    ['timer.eggs', 'paused'],
    ['climate.room', 'heat'],
    ['siren.hall', 'on'],
    ['select.mode', 'on'],
    ['weather.home', 'sunny'],
    ['alarm_control_panel.home', 'disarmed'],
  ])('stays when it teaches something: %s %s', async (id, state) => {
    expect((await drawn(entity(id, state))).quiet).toBe(false);
  });

  it('comes back while a command is on its way', async () => {
    const { element, root, read, quiet } = await drawn(DESK);
    expect(quiet).toBe(true);

    root.querySelector<HTMLElement>('.main')!.click();
    await element.updateComplete;

    expect(read('.word')).toBe('Sending…');
    expect(root.querySelector('.tile')!.classList).not.toContain('quiet');
  });

  it('is hidden by the style of the tile', () => {
    expect(ZelligeTile.styles.cssText).toMatch(/\.tile\.quiet \.word \{[^}]*display: none;/);
  });
});
