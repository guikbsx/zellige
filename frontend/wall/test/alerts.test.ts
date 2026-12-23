// @vitest-environment happy-dom
// The header of a room and the alert that comes in front of everything
// (FR-016, FR-017, FR-018).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';

import { alertStyles } from '../src/alert';
import { measuresOf } from '@zellige/shared/draw/header';
import { activeAlerts } from '@zellige/shared/draw/rooms';
import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';

const KEY = 'zellige.wall.screen';

const LIVING: Screen = {
  id: 'living',
  name: 'Living room',
  area_id: 'living',
  mode: 'light',
  sleep_after: 60,
  header: { temperature: 'sensor.living_temp', humidity: 'sensor.living_humidity', third: null },
  pages: [
    {
      tiles: [
        tile('light.ceiling', { size: 'large' }),
        tile('light.lamp', { col: 2 }),
        tile('switch.fan', { col: 3 }),
      ],
    },
    { tiles: [tile('switch.fan')] },
  ],
};

const layout = (screen: Screen = LIVING): Layout => ({
  screens: [screen],
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

const ROOMS: Rooms = {
  areas: [
    { id: 'living', name: 'Living room' },
    { id: 'kitchen', name: 'Kitchen' },
    { id: 'garage', name: 'Garage' },
  ],
  lights: [{ entity_id: 'light.ceiling', area_id: 'living' }],
  openings: [
    { entity_id: 'binary_sensor.living_window', area_id: 'living' },
    { entity_id: 'binary_sensor.living_door', area_id: 'living' },
    { entity_id: 'binary_sensor.kitchen_window', area_id: 'kitchen' },
  ],
  safety: [
    { entity_id: 'binary_sensor.kitchen_smoke', area_id: 'kitchen', kind: 'smoke' },
    { entity_id: 'binary_sensor.garage_gas', area_id: 'garage', kind: 'gas' },
    { entity_id: 'binary_sensor.hall_leak', area_id: null, kind: 'moisture' },
  ],
  alarms: [{ entity_id: 'alarm_control_panel.house', area_id: null }],
  cleaners: [],
  persons: [],
  weather: [],
};

const WRITTEN: Record<string, string> = {
  'sensor.living_temp': '21,5 °C',
  'sensor.living_humidity': '48 %',
  'sensor.co2': '850 ppm',
};

const DEVICES = (extra: HassState[] = []) =>
  states(
    entity('light.ceiling', 'on', {
      friendly_name: 'Ceiling',
      supported_color_modes: ['brightness'],
    }),
    entity('light.lamp', 'off', { friendly_name: 'Lamp', supported_color_modes: ['onoff'] }),
    entity('switch.fan', 'off', { friendly_name: 'Fan' }),
    entity('sensor.living_temp', '21.5', {
      device_class: 'temperature',
      friendly_name: 'Living temperature',
    }),
    entity('sensor.living_humidity', '48', {
      device_class: 'humidity',
      friendly_name: 'Living humidity',
    }),
    entity('binary_sensor.living_window', 'off'),
    entity('binary_sensor.living_door', 'off'),
    entity('binary_sensor.kitchen_window', 'on'),
    entity('binary_sensor.kitchen_smoke', 'off', { friendly_name: 'Kitchen smoke detector' }),
    entity('binary_sensor.garage_gas', 'off', { friendly_name: 'Garage gas detector' }),
    entity('binary_sensor.hall_leak', 'off', { friendly_name: 'Hall water sensor' }),
    entity('alarm_control_panel.house', 'armed_away', { friendly_name: 'House alarm' }),
    ...extra,
  );

async function panel(
  options: { screen?: Screen; remembered?: boolean; extra?: HassState[]; rooms?: Rooms } = {},
) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(DEVICES(options.extra), {
    language: 'en',
    formatEntityState: (state) => WRITTEN[state.entity_id] ?? `word ${state.state}`,
    formatEntityName: (state) => state.attributes.friendly_name as string,
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  if (options.remembered !== false) localStorage.setItem(KEY, 'living');
  const wall = new ZelligeWall();
  wall.hass = hass;
  document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  feeds['zellige/layout/subscribe']!({ layout: layout(options.screen), wall: 'abc' });
  feeds['zellige/rooms/subscribe']!(options.rooms ?? ROOMS);
  await settle();
  const root = wall.shadowRoot!;
  const change = async (...next: HassState[]) => {
    wall.hass = { ...wall.hass!, states: { ...wall.hass!.states, ...states(...next) } } as Hass;
    await settle();
  };
  const read = (selector: string) => root.querySelector(selector)?.textContent?.trim();
  const front = () =>
    Array.from(root.querySelectorAll<HTMLElement>('.page')).find(
      (page) => page.style.visibility !== 'hidden',
    )!;
  return { wall, root, hass, callService, settle, change, read, front, feeds };
}

type Panel = Awaited<ReturnType<typeof panel>>;

const smoke = (state: string) =>
  entity('binary_sensor.kitchen_smoke', state, { friendly_name: 'Kitchen smoke detector' });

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

describe('the measures of a room', () => {
  const measures = (wall: Panel) =>
    Array.from(wall.front().querySelectorAll('.measure')).map((one) => ({
      text: one.textContent!.trim(),
      label: one.getAttribute('aria-label'),
    }));

  const humidity = (value: string) =>
    entity('sensor.living_humidity', value, {
      device_class: 'humidity',
      friendly_name: 'Living humidity',
    });
  const co2 = (value: string) =>
    entity('sensor.co2', value, { device_class: 'carbon_dioxide', friendly_name: 'CO₂' });
  const THREE: Screen = { ...LIVING, header: { ...LIVING.header, third: 'sensor.co2' } };
  const looks = (wall: Panel) =>
    Array.from(wall.front().querySelectorAll('.measure')).map((one) => one.className);

  it('shows the temperature next to the name, written the way Home Assistant writes it', async () => {
    const wall = await panel();

    expect(measures(wall)).toEqual([{ text: '21,5°', label: 'Living temperature 21,5 °C' }]);
  });

  it.each([
    ['48', false],
    ['35', false],
    ['65', false],
    ['34', true],
    ['66', true],
  ])('shows a humidity of %s % only out of the ordinary: %s', async (value, shown) => {
    const wall = await panel();

    await wall.change(humidity(value));

    expect(measures(wall)).toHaveLength(shown ? 2 : 1);
    if (shown) expect(looks(wall)[1]).toBe('measure warning');
  });

  it.each([
    ['850', false],
    ['1000', false],
    ['1001', true],
  ])('shows %s ppm of CO₂ only above 1000: %s', async (value, shown) => {
    const wall = await panel({ screen: THREE, extra: [co2(value)] });

    expect(measures(wall)).toHaveLength(shown ? 2 : 1);
    if (shown) expect(looks(wall)[1]).toBe('measure warning');
  });

  it('keeps the order temperature, humidity, then the third one, without round pads', async () => {
    const wall = await panel({ screen: THREE, extra: [co2('1200')] });
    await wall.change(humidity('70'));

    expect(measures(wall).map((one) => one.label!.split(' ')[0])).toEqual([
      'Living',
      'Living',
      'CO₂',
    ]);
    expect(looks(wall)).toEqual(['measure temperature', 'measure warning', 'measure warning']);
    expect(wall.front().querySelector('.pad')).toBeNull();
    // The temperature stands alone; the others keep a drawing that says what they are.
    const drawn = Array.from(wall.front().querySelectorAll('.measure')).map(
      (one) => one.querySelector('svg') !== null,
    );
    expect(drawn).toEqual([false, true, true]);
  });

  it('shows a third measure of another kind as it always did', async () => {
    const screen = { ...LIVING, header: { ...LIVING.header, third: 'sensor.watts' } };
    const watts = entity('sensor.watts', '45', { device_class: 'power', friendly_name: 'Power' });
    const wall = await panel({ screen, extra: [watts] });

    expect(looks(wall)).toEqual(['measure temperature', 'measure plain']);
  });

  it('leaves out a measure that does not answer, without a word', async () => {
    const wall = await panel({ screen: THREE, extra: [co2('1200')] });

    await wall.change(co2('unavailable'));

    expect(measures(wall).map((one) => one.text)).toEqual(['21,5°']);
  });

  it('never shows what is no measure of a room (FR-018)', async () => {
    const hass = fakeHass(
      states(
        entity('sensor.battery', '14', { device_class: 'battery' }),
        entity('sensor.wifi', '-70', { device_class: 'signal_strength' }),
        entity('sensor.meter', '1200', { device_class: 'energy', state_class: 'total_increasing' }),
        entity('binary_sensor.motion', 'on', { device_class: 'motion' }),
        entity('binary_sensor.problem', 'on', { device_class: 'problem' }),
        entity('light.ceiling', 'on'),
        entity('sensor.watts', '40', { device_class: 'power', state_class: 'measurement' }),
      ),
    ).hass;
    const of = (id: string) => measuresOf(hass, { temperature: id, humidity: null, third: null });

    expect(of('sensor.battery')).toEqual([]);
    expect(of('sensor.wifi')).toEqual([]);
    expect(of('sensor.meter')).toEqual([]);
    expect(of('binary_sensor.motion')).toEqual([]);
    expect(of('binary_sensor.problem')).toEqual([]);
    expect(of('light.ceiling')).toEqual([]);
    expect(of('sensor.missing')).toEqual([]);
    expect(of('sensor.watts').map((one) => one.icon)).toEqual(['bolt']);
  });

  it('shows none on the page of a room that chose none', async () => {
    const wall = await panel({
      screen: { ...LIVING, header: { temperature: null, humidity: null, third: null } },
    });

    expect(measures(wall)).toEqual([]);
  });
});

describe('what stands open in a room', () => {
  const badge = (wall: Panel) => wall.front().querySelector('header .badge')?.textContent?.trim();

  it('writes nothing under the name while everything is closed', async () => {
    const wall = await panel();

    expect(badge(wall)).toBeUndefined();
    expect(wall.read('.state')).toBeUndefined();
  });

  it('writes « 2 open » under the name when two openings of the room are open', async () => {
    const wall = await panel();

    await wall.change(
      entity('binary_sensor.living_window', 'on'),
      entity('binary_sensor.living_door', 'on'),
    );

    expect(badge(wall)).toBe('2 open');
    // Beside the name, where the row of actions leaves no room under it.
    expect(wall.front().querySelector('.side .badge')).not.toBeNull();
  });

  it('counts one opening as « 1 open »', async () => {
    const wall = await panel();

    await wall.change(entity('binary_sensor.living_door', 'on'));

    expect(badge(wall)).toBe('1 open');
  });

  it('ignores the openings of the other rooms', async () => {
    const wall = await panel();

    // The kitchen window is open already.
    expect(badge(wall)).toBeUndefined();
  });

  it('says nothing again once the openings are shut', async () => {
    const wall = await panel();
    await wall.change(entity('binary_sensor.living_door', 'on'));

    await wall.change(entity('binary_sensor.living_door', 'off'));

    expect(wall.read('.state')).toBeUndefined();
  });
});

describe('the alert', () => {
  const alert = (wall: Panel) => wall.root.querySelector('.alert');

  it('is not there while nothing goes off', async () => {
    const wall = await panel();

    expect(alert(wall)).toBeNull();
    expect(wall.root.querySelector('.pill.danger')).toBeNull();
  });

  it('fills the page as soon as a detector goes off, and says what and where', async () => {
    const wall = await panel();

    await wall.change(smoke('on'));

    expect(alert(wall)).not.toBeNull();
    expect(alert(wall)!.getAttribute('role')).toBe('alertdialog');
    expect(wall.read('.alert h2')).toBe('Smoke detected');
    expect(wall.read('.alert .alert-place')).toBe('Kitchen');
    expect(wall.read('.alert-seen')).toBe('I have seen it');
  });

  it('says the name of the device when it is in no room', async () => {
    const wall = await panel();

    await wall.change(
      entity('binary_sensor.hall_leak', 'on', { friendly_name: 'Hall water sensor' }),
    );

    expect(wall.read('.alert h2')).toBe('Water leak');
    expect(wall.read('.alert .alert-place')).toBe('Hall water sensor');
  });

  it.each([
    ['binary_sensor.kitchen_smoke', 'Smoke detected'],
    ['binary_sensor.garage_gas', 'Gas detected'],
    ['binary_sensor.hall_leak', 'Water leak'],
  ])('comes for %s', async (id, title) => {
    const wall = await panel();

    await wall.change(entity(id, 'on'));

    expect(wall.read('.alert h2')).toBe(title);
  });

  it('comes for carbon monoxide', async () => {
    const wall = await panel({
      rooms: {
        ...ROOMS,
        safety: [
          { entity_id: 'binary_sensor.boiler_co', area_id: 'garage', kind: 'carbon_monoxide' },
        ],
      },
      extra: [entity('binary_sensor.boiler_co', 'off')],
    });

    await wall.change(entity('binary_sensor.boiler_co', 'on'));

    expect(wall.read('.alert h2')).toBe('Carbon monoxide detected');
  });

  it('is in front of a page that was turned, a full screen and the list of screens', async () => {
    const wall = await panel();
    // A full screen is open behind it.
    const light = wall.front().querySelector('zellige-tile')!;
    const main = light.shadowRoot!.querySelector('.main')!;
    pointer(main, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(main, 'pointerup');
    await wall.settle();
    expect(wall.root.querySelector('zellige-sheet')).not.toBeNull();

    await wall.change(smoke('on'));

    expect(alert(wall)).not.toBeNull();
    // Last in the page, so it is drawn over everything else.
    expect(wall.root.querySelector('.stage')!.lastElementChild).toBe(alert(wall));
  });

  it('comes on a panel that has no screen yet', async () => {
    const wall = await panel({ remembered: false });
    expect(wall.read('.waiting, .list')).toBeDefined();

    await wall.change(smoke('on'));

    expect(wall.read('.alert h2')).toBe('Smoke detected');
  });

  it('is shown at once: it waits for nothing but the state that arrives', async () => {
    const wall = await panel();
    const arrived = wall.change(smoke('on'));

    // Nothing but the microtasks of the render itself: far under 2 seconds (FR-017).
    await arrived;

    expect(alert(wall)).not.toBeNull();
  });

  it('looks the same in the light and in the dark', async () => {
    const light = await panel();
    await light.change(smoke('on'));
    const inLight = alert(light)!.outerHTML;
    document.body.replaceChildren();
    localStorage.clear();

    const dark = await panel({ screen: { ...LIVING, mode: 'dark' } });
    await dark.change(smoke('on'));

    expect(dark.wall.hasAttribute('dark')).toBe(true);
    expect(alert(dark)!.outerHTML).toBe(inLight);
    // Its colours are written in it, not read from the theme.
    expect(alertStyles.cssText).not.toMatch(/var\(/);
  });

  describe('« I have seen it »', () => {
    it('closes it, and leaves a pill in the header while the detector goes off', async () => {
      const wall = await panel();
      await wall.change(smoke('on'));

      wall.root.querySelector<HTMLButtonElement>('.alert-seen')!.click();
      await wall.settle();

      expect(alert(wall)).toBeNull();
      const pill = wall.front().querySelector('.pill.danger')!;
      // Small: the name and the measures need the room. It is drawn as the detector is.
      expect(pill.textContent!.trim()).toBe('');
      expect(pill.querySelector('svg')).not.toBeNull();
      expect(pill.getAttribute('aria-label')).toBe('Show the alert: Smoke detected');
    });

    it('takes the pill away when the detector stops', async () => {
      const wall = await panel();
      await wall.change(smoke('on'));
      wall.root.querySelector<HTMLButtonElement>('.alert-seen')!.click();
      await wall.settle();

      await wall.change(smoke('off'));

      expect(wall.root.querySelector('.pill.danger')).toBeNull();
      expect(alert(wall)).toBeNull();
    });

    it('is asked again when the detector goes off a second time', async () => {
      const wall = await panel();
      await wall.change(smoke('on'));
      wall.root.querySelector<HTMLButtonElement>('.alert-seen')!.click();
      await wall.settle();
      await wall.change(smoke('off'));

      await wall.change(smoke('on'));

      expect(alert(wall)).not.toBeNull();
    });

    it('brings the alert back when the pill is touched', async () => {
      const wall = await panel();
      await wall.change(smoke('on'));
      wall.root.querySelector<HTMLButtonElement>('.alert-seen')!.click();
      await wall.settle();

      wall.front().querySelector<HTMLButtonElement>('.pill.danger')!.click();
      await wall.settle();

      expect(wall.read('.alert h2')).toBe('Smoke detected');
    });

    it('comes back for a second detector, and tells the first one too', async () => {
      const wall = await panel();
      await wall.change(smoke('on'));
      wall.root.querySelector<HTMLButtonElement>('.alert-seen')!.click();
      await wall.settle();

      await wall.change(entity('binary_sensor.garage_gas', 'on'));

      // The alarm of the house first, then smoke, then gas: the most urgent leads.
      expect(wall.read('.alert h2')).toBe('Smoke detected');
      expect(wall.read('.alert-others')).toContain('Gas detected');
      expect(wall.read('.alert-others')).toContain('Garage');
    });

    it('says how many there are in the pill when several go off', async () => {
      const wall = await panel();
      await wall.change(smoke('on'), entity('binary_sensor.garage_gas', 'on'));
      wall.root.querySelector<HTMLButtonElement>('.alert-seen')!.click();
      await wall.settle();

      const pill = wall.front().querySelector('.pill.danger')!;
      expect(pill.textContent!.trim()).toBe('2');
      expect(pill.getAttribute('aria-label')).toBe('Show the alert: 2 alerts');
    });

    it('is drawn tight when others are listed, and with its full mark when it is alone', async () => {
      const sensors = ['a', 'b'].map((letter) => ({
        entity_id: `binary_sensor.smoke_${letter}`,
        area_id: null,
        kind: 'smoke',
      }));
      const wall = await panel({ rooms: { ...ROOMS, safety: sensors } });

      await wall.change(entity(sensors[0]!.entity_id, 'on', { friendly_name: 'a' }));
      expect(wall.root.querySelector('.alert')!.classList.contains('crowded')).toBe(false);

      await wall.change(entity(sensors[1]!.entity_id, 'on', { friendly_name: 'b' }));
      expect(wall.root.querySelector('.alert')!.classList.contains('crowded')).toBe(true);
    });

    it('counts the rest when there are more than can be listed', async () => {
      const sensors = ['a', 'b', 'c', 'd', 'e', 'f'].map((letter) => ({
        entity_id: `binary_sensor.smoke_${letter}`,
        area_id: null,
        kind: 'smoke',
      }));
      const wall = await panel({ rooms: { ...ROOMS, safety: sensors } });

      await wall.change(
        ...sensors.map((one) =>
          entity(one.entity_id, 'on', { friendly_name: one.entity_id.slice(-1) }),
        ),
      );

      expect(wall.root.querySelectorAll('.alert-others li')).toHaveLength(3);
      expect(wall.read('.alert-others .more')).toBe('and 3 more');
    });
  });

  it('comes for an alarm that has gone off, the same way', async () => {
    const wall = await panel();

    await wall.change(
      entity('alarm_control_panel.house', 'triggered', { friendly_name: 'House alarm' }),
    );

    expect(wall.read('.alert h2')).toBe('Alarm triggered');
    expect(wall.read('.alert .alert-place')).toBe('House alarm');
  });

  it('does not come for an alarm that is only armed, arming or pending', async () => {
    const wall = await panel();

    for (const state of ['armed_home', 'arming', 'pending', 'disarmed']) {
      await wall.change(entity('alarm_control_panel.house', state));
      expect(alert(wall)).toBeNull();
    }
  });

  it('puts the alarm before a detector', async () => {
    const wall = await panel();

    await wall.change(smoke('on'), entity('alarm_control_panel.house', 'triggered'));

    expect(wall.read('.alert h2')).toBe('Alarm triggered');
    expect(wall.read('.alert-others')).toContain('Smoke detected');
  });

  it('is never raised by a sensor that is not one of safety (FR-018)', async () => {
    const wall = await panel({
      rooms: {
        ...ROOMS,
        safety: [
          { entity_id: 'binary_sensor.hall_motion', area_id: null, kind: 'motion' },
          { entity_id: 'binary_sensor.hall_battery', area_id: null, kind: 'battery' },
          { entity_id: 'binary_sensor.hall_problem', area_id: null, kind: 'problem' },
        ],
      },
      extra: [
        entity('binary_sensor.hall_motion', 'on'),
        entity('binary_sensor.hall_battery', 'on'),
        entity('binary_sensor.hall_problem', 'on'),
      ],
    });

    expect(alert(wall)).toBeNull();
    expect(wall.root.querySelector('.pill.danger')).toBeNull();
  });

  it('does not come for a detector that does not answer', async () => {
    const wall = await panel();

    await wall.change(smoke('unavailable'));

    expect(alert(wall)).toBeNull();
  });

  describe('in front of a gesture in progress', () => {
    it('sends nothing for the tap that was under the finger', async () => {
      const wall = await panel();
      const lamp = wall.front().querySelectorAll('zellige-tile')[1]!;
      const main = lamp.shadowRoot!.querySelector('.main')!;
      pointer(main, 'pointerdown');

      await wall.change(smoke('on'));
      pointer(main, 'pointerup');
      await wall.settle();

      expect(wall.callService).not.toHaveBeenCalled();
    });

    it('sends nothing for the gauge that was being pushed', async () => {
      const wall = await panel();
      const light = wall.front().querySelectorAll('zellige-tile')[0]!;
      const main = light.shadowRoot!.querySelector('.main')! as HTMLElement;
      main.getBoundingClientRect = () => ({ top: 0, height: 100 }) as DOMRect;
      pointer(main, 'pointerdown', 50, 90);
      pointer(main, 'pointermove', 50, 20);

      await wall.change(smoke('on'));
      pointer(main, 'pointerup', 50, 20);
      await wall.settle();

      expect(wall.callService).not.toHaveBeenCalled();
    });

    it('does not open the full screen for the press that was held', async () => {
      const wall = await panel();
      const light = wall.front().querySelectorAll('zellige-tile')[0]!;
      const main = light.shadowRoot!.querySelector('.main')!;
      pointer(main, 'pointerdown');

      await wall.change(smoke('on'));
      await vi.advanceTimersByTimeAsync(1000);
      pointer(main, 'pointerup');
      await wall.settle();

      expect(wall.root.querySelector('zellige-sheet')).toBeNull();
    });

    it('settles the pages back where they were', async () => {
      const wall = await panel();
      const stage = wall.root.querySelector<HTMLElement>('.stage')!;
      pointer(stage, 'pointerdown', 300, 300);
      pointer(stage, 'pointermove', 150, 300);

      await wall.change(smoke('on'));
      pointer(stage, 'pointerup', 100, 300);
      await wall.settle();

      expect(wall.root.querySelector('.dots')!.getAttribute('aria-label')).toBe('Page 1 of 2');
    });

    it('does not turn the pages while it is there', async () => {
      const wall = await panel();
      await wall.change(smoke('on'));
      const stage = wall.root.querySelector<HTMLElement>('.stage')!;

      pointer(stage, 'pointerdown', 300, 300);
      pointer(stage, 'pointermove', 100, 300);
      pointer(stage, 'pointerup', 100, 300);
      await wall.settle();

      expect(wall.root.querySelector('.dots')!.getAttribute('aria-label')).toBe('Page 1 of 2');
    });
  });

  it('takes the focus, so that a keyboard can close it', async () => {
    const wall = await panel();

    await wall.change(smoke('on'));

    expect(wall.root.activeElement).toBe(wall.root.querySelector('.alert-seen'));
  });
});

describe('the list of the alerts', () => {
  const ids = (listed: ReturnType<typeof activeAlerts>) => listed.map((one) => one.entityId);
  const named = (id: string) => id;
  const going = (...on: string[]) =>
    states(
      ...[...ROOMS.safety.map((s) => s.entity_id), ...ROOMS.alarms.map((a) => a.entity_id)].map(
        (id) => entity(id, on.includes(id) ? (id.startsWith('alarm') ? 'triggered' : 'on') : 'off'),
      ),
    );

  it('is empty without rooms or states', () => {
    expect(activeAlerts(undefined, ROOMS, named)).toEqual([]);
    expect(activeAlerts(going('binary_sensor.kitchen_smoke'), undefined, named)).toEqual([]);
  });

  it('puts the alarm first, then smoke, carbon monoxide, gas and water', () => {
    const rooms: Rooms = {
      ...ROOMS,
      safety: [
        { entity_id: 'binary_sensor.b_water', area_id: null, kind: 'moisture' },
        { entity_id: 'binary_sensor.a_gas', area_id: null, kind: 'gas' },
        { entity_id: 'binary_sensor.c_co', area_id: null, kind: 'carbon_monoxide' },
        { entity_id: 'binary_sensor.d_smoke', area_id: null, kind: 'smoke' },
      ],
    };
    const on = states(
      ...rooms.safety.map((s) => entity(s.entity_id, 'on')),
      entity('alarm_control_panel.house', 'triggered'),
    );

    expect(ids(activeAlerts(on, rooms, named))).toEqual([
      'alarm_control_panel.house',
      'binary_sensor.d_smoke',
      'binary_sensor.c_co',
      'binary_sensor.a_gas',
      'binary_sensor.b_water',
    ]);
  });

  it('names the room, or else the device', () => {
    const listed = activeAlerts(
      going('binary_sensor.kitchen_smoke', 'binary_sensor.hall_leak'),
      ROOMS,
      (id) => `name of ${id}`,
    );

    expect(listed.map((one) => one.place)).toEqual(['Kitchen', 'name of binary_sensor.hall_leak']);
  });
});

describe('a name that is too long for the header', () => {
  // happy-dom has no layout: what the browser would measure is written here.
  let room = 0;
  const descriptors = {
    scroll: Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth'),
    client: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth'),
  };

  const measure = (widest: { small: number; flat: number }) => {
    // The name is 300 wide; the room it is given depends on how the header was fitted.
    const fitted = (element: Element) =>
      element.closest('header')?.getAttribute('data-fit') ?? undefined;
    Object.defineProperty(Element.prototype, 'scrollWidth', {
      configurable: true,
      get(this: Element) {
        return this.tagName === 'H1' ? (fitted(this) ? 230 : 300) : 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get(this: Element) {
        if (this.tagName !== 'H1') return 0;
        const fit = fitted(this);
        return fit === 'flat' ? widest.flat : fit === 'small' ? widest.small : room;
      },
    });
  };

  afterEach(() => {
    if (descriptors.scroll)
      Object.defineProperty(Element.prototype, 'scrollWidth', descriptors.scroll);
    if (descriptors.client)
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', descriptors.client);
  });

  const fit = async () => (await panel()).front().querySelector('header')!.getAttribute('data-fit');

  it('is left alone when it fits', async () => {
    room = 400;
    measure({ small: 400, flat: 400 });

    expect(await fit()).toBeNull();
  });

  it('is made smaller first', async () => {
    room = 200;
    measure({ small: 260, flat: 400 });

    expect(await fit()).toBe('small');
  });

  it('then the measures lose their round pad', async () => {
    room = 200;
    measure({ small: 220, flat: 260 });

    expect(await fit()).toBe('flat');
  });

  it('goes no further: the name is cut with dots', async () => {
    room = 100;
    measure({ small: 120, flat: 150 });

    expect(await fit()).toBe('flat');
  });

  it('is fitted again when the name changes', async () => {
    room = 200;
    measure({ small: 260, flat: 400 });
    const wall = await panel();
    expect(wall.front().querySelector('header')!.getAttribute('data-fit')).toBe('small');
    room = 400;
    measure({ small: 400, flat: 400 });

    // The clock moves on: what is written changes.
    await vi.advanceTimersByTimeAsync(61_000);
    await wall.settle();

    expect(wall.front().querySelector('header')!.getAttribute('data-fit')).toBeNull();
  });
});

describe('the weight of an alert', () => {
  it('is nothing for a screen that has none', async () => {
    const wall = await panel();

    expect(wall.root.querySelector('.alert')).toBeNull();
    expect(wall.root.querySelectorAll('.pill.danger')).toHaveLength(0);
  });
});
