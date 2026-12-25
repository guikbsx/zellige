// @vitest-environment happy-dom
// Players, cameras and robots (specs/008, FR-010): each full screen offers what the device
// declares, and nothing more.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import type { Rooms, Tile } from '@zellige/shared/layout';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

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

interface Answers {
  device?: { entities?: object[]; players?: object[] };
  browse?: Record<string, unknown>;
  others?: HassState[];
  rooms?: Rooms;
}

/** What a button says, its parts apart. */
const words = (element: Element) =>
  Array.from(element.childNodes)
    .filter((node) => node.nodeType !== Node.COMMENT_NODE)
    .map((node) => node.textContent)
    .join(' ');

async function open(one: HassState, answers: Answers = {}, extra: Partial<Tile> = {}) {
  const asked = vi.fn(async (message: Record<string, unknown>) => {
    if (message.type === 'zellige/device/get') return answers.device ?? {};
    if (message.type === 'media_player/browse_media') {
      return answers.browse![String(message.media_content_id ?? 'root')];
    }
    return {};
  });
  const wall = await mountWall([one, ...(answers.others ?? [])], [tile(one.entity_id, extra)], {
    callWS: asked as never,
  });
  if (answers.rooms) wall.feeds['zellige/rooms/subscribe']!(answers.rooms);
  await wall.settle();
  await wall.hold(0);
  await wall.settle();
  const inside = () => wall.sheet()!.shadowRoot!;
  const all = (selector: string) =>
    Array.from(inside().querySelectorAll(selector)).map((found) =>
      (found.getAttribute('aria-label') ?? words(found)).replace(/\s+/g, ' ').trim(),
    );
  const calls = () => wall.callService.mock.calls.map((call) => call.slice(0, 3));
  return { ...wall, inside, all, calls, asked };
}

const player = (value: string, attributes: Record<string, unknown>) =>
  entity('media_player.salon', value, { friendly_name: 'Salon', ...attributes });

const SPEAKER = player('playing', {
  device_class: 'speaker',
  supported_features:
    1 | 4 | 8 | 16 | 32 | 512 | 2048 | 16384 | 32768 | 65536 | 131072 | 262144 | 524288,
  volume_level: 0.4,
  media_title: 'Song',
  media_artist: 'Band',
  media_duration: 200,
  media_position: 50,
  shuffle: false,
  repeat: 'off',
  source: 'Bluetooth',
  source_list: ['Bluetooth', 'Line'],
  sound_mode: 'Cinema',
  sound_mode_list: ['Cinema', 'Night'],
  group_members: ['media_player.salon', 'media_player.kitchen'],
});

describe('a speaker', () => {
  const device = {
    players: [
      { entity_id: 'media_player.kitchen', name: 'Kitchen' },
      { entity_id: 'media_player.office', name: 'Office' },
    ],
  };

  it('shows what it plays and what it declares', async () => {
    const screen = await open(SPEAKER, { device });

    expect(screen.read('.playing')).toBe('Song Band');
    expect(screen.read('.times')).toBe('0:503:20');
    expect(screen.all('.keys .key')).toEqual([
      'Shuffle',
      'Previous',
      'Pause',
      'Next',
      'Repeat',
      'Bluetooth',
      'Cinema',
    ]);
    expect(screen.all('header .key')).toEqual(['Listen', 'Group']);
    await screen.press('Shuffle');
    await screen.press('Repeat');
    await screen.press('Mute');
    expect(screen.calls()).toEqual([
      ['media_player', 'shuffle_set', { entity_id: 'media_player.salon', shuffle: true }],
      ['media_player', 'repeat_set', { entity_id: 'media_player.salon', repeat: 'all' }],
      ['media_player', 'volume_mute', { entity_id: 'media_player.salon', is_volume_muted: true }],
    ]);
  });

  it('offers no more than it declares', async () => {
    const screen = await open(player('playing', { supported_features: 1 | 16384 | 4096 }));

    expect(screen.all('.keys .key')).toEqual(['Pause', 'Stop']);
    expect(screen.all('header .key')).toEqual([]);
    expect(screen.inside().querySelector('.gauge')).toBeNull();
  });

  it('turns its volume step by step when it cannot set it', async () => {
    const screen = await open(player('playing', { supported_features: 1024 }));

    await screen.press('Raise');
    expect(screen.calls()).toEqual([
      ['media_player', 'volume_up', { entity_id: 'media_player.salon' }],
    ]);
  });

  it('adds a player to the group, takes one out, and plays alone', async () => {
    const screen = await open(SPEAKER, { device });
    await screen.press('Group');

    expect(screen.read('h1')).toBe('Play together');
    expect(screen.all('.item')).toEqual(['Kitchen Plays with Salon', 'Office Add']);
    await screen.press('Office Add');
    await screen.press('Kitchen Plays with Salon');
    await screen.press('Salon alone');
    expect(screen.calls()).toEqual([
      [
        'media_player',
        'join',
        {
          entity_id: 'media_player.salon',
          group_members: ['media_player.kitchen', 'media_player.office'],
        },
      ],
      ['media_player', 'unjoin', { entity_id: 'media_player.kitchen' }],
      ['media_player', 'unjoin', { entity_id: 'media_player.salon' }],
    ]);
  });

  it('browses what it has to play, one folder at a time', async () => {
    const folder = (title: string, id: string, expand: boolean) => ({
      title,
      media_content_id: id,
      media_content_type: 'music',
      can_expand: expand,
      can_play: !expand,
    });
    const screen = await open(SPEAKER, {
      browse: {
        root: { children: [folder('Radios', 'radios', true)] },
        radios: { children: [folder('Morning', 'radio/1', false)] },
      },
    });
    await screen.press('Listen');
    const library = () =>
      screen.inside().querySelector('zellige-library')!.shadowRoot!.querySelectorAll('button');
    const touch = async (name: string) => {
      const found = Array.from(library()).find((one) => one.textContent!.trim() === name)!;
      pointer(found, 'pointerdown');
      pointer(found, 'pointerup');
      await screen.settle();
      await vi.advanceTimersByTimeAsync(0);
    };
    await vi.advanceTimersByTimeAsync(0);

    await touch('Radios');
    await touch('Morning');

    expect(screen.calls()).toEqual([
      [
        'media_player',
        'play_media',
        {
          entity_id: 'media_player.salon',
          media_content_id: 'radio/1',
          media_content_type: 'music',
        },
      ],
    ]);
    expect(screen.read('h1')).toBe('Salon');
  });
});

describe('a television', () => {
  it('has its inputs, steps for the volume and the switch', async () => {
    const screen = await open(
      player('on', {
        device_class: 'tv',
        supported_features: 4 | 8 | 256 | 1024 | 2048,
        source: 'HDMI 1',
        source_list: ['HDMI 1', 'HDMI 2'],
      }),
    );

    expect(screen.read('header .state')).toBe('HDMI 1');
    expect(screen.all('.names .pill')).toEqual(['HDMI 1', 'HDMI 2']);
    expect(screen.all('.side-col .key')).toEqual(['Raise', 'Lower']);
    expect(screen.inside().querySelector('header .round.on')).not.toBeNull();
  });

  it('is an amplifier with a gauge and its sound modes', async () => {
    const screen = await open(
      player('on', {
        device_class: 'receiver',
        supported_features: 4 | 8 | 2048 | 65536,
        volume_level: 0.35,
        source: 'Vinyl',
        source_list: ['Vinyl', 'Radio'],
        sound_mode: 'Stereo',
        sound_mode_list: ['Stereo', 'Cinema'],
      }),
    );

    expect(screen.inside().querySelector('.side-col .gauge')).not.toBeNull();
    expect(screen.all('.names .pill')).toEqual(['Vinyl', 'Radio', 'Stereo', 'Cinema']);
  });
});

describe('a camera', () => {
  const camera = (value: string, features: number) =>
    entity('camera.porch', value, {
      friendly_name: 'Porch',
      entity_picture: '/api/camera_proxy/camera.porch?token=a',
      supported_features: features,
    });
  const television = entity('media_player.tv', 'off', {
    friendly_name: 'TV',
    device_class: 'tv',
    supported_features: 512,
  });

  it('shows a still, and says so', async () => {
    const screen = await open(camera('idle', 0));

    expect(screen.inside().querySelector('.picture img')).not.toBeNull();
    expect(screen.read('.hint')).toBe('Still picture, refreshed');
    expect(screen.all('.watched .key')).toEqual([]);
  });

  it('is switched on and off, and shown on the television', async () => {
    const screen = await open(camera('streaming', 3), { others: [television] });

    expect(screen.all('.watched .key')).toEqual(['Show on TV', 'Turn on', 'Turn off']);
    await screen.press('Show on TV');
    await screen.press('Turn off');
    expect(screen.calls()).toEqual([
      ['camera', 'play_stream', { entity_id: 'camera.porch', media_player: 'media_player.tv' }],
      ['camera', 'turn_off', { entity_id: 'camera.porch' }],
    ]);
  });
});

describe('the robots', () => {
  const vacuum = (features: number, extra: Record<string, unknown> = {}) =>
    entity('vacuum.robot', 'docked', {
      friendly_name: 'Robot',
      supported_features: features,
      ...extra,
    });
  const battery = entity('sensor.robot_battery', '76', { device_class: 'battery' });

  it('offers what it declares, its power and its battery', async () => {
    const screen = await open(
      vacuum(4 | 8 | 16 | 32 | 512 | 1024 | 8192, {
        fan_speed: 'quiet',
        fan_speed_list: ['quiet', 'max'],
      }),
      {
        others: [battery],
        device: {
          entities: [{ entity_id: 'sensor.robot_battery', name: 'Battery', group: 'info' }],
        },
      },
    );

    expect(screen.all('.orders .key')).toEqual([
      'Start',
      'Back to base',
      'Stop',
      'Spot',
      'Find it',
    ]);
    expect(screen.all('.names .pill')).toEqual(['quiet', 'max']);
    expect(screen.read('header .state')).toContain('76');
    expect(screen.all('header .key')).toEqual([]);
  });

  it('cleans the rooms picked, in the order they were touched', async () => {
    const rooms: Rooms = {
      areas: [
        { id: 'hall', name: 'Hall' },
        { id: 'kitchen', name: 'Kitchen' },
      ],
      lights: [],
      openings: [],
      safety: [],
      alarms: [],
      cleaners: [{ entity_id: 'vacuum.robot', area_ids: ['hall', 'kitchen'] }],
      persons: [],
      weather: [],
    };
    const screen = await open(vacuum(8192 | 16384), { rooms });
    await screen.press('Clean rooms');
    await screen.press('Kitchen');
    await screen.press('Hall');
    await screen.press('Clean 2 rooms');

    expect(screen.calls()).toEqual([
      [
        'vacuum',
        'clean_area',
        { entity_id: 'vacuum.robot', cleaning_area_id: ['kitchen', 'hall'] },
      ],
    ]);
  });

  it('mows, stops and goes home', async () => {
    const screen = await open(
      entity('lawn_mower.garden', 'docked', { friendly_name: 'Mower', supported_features: 15 }),
    );

    expect(screen.all('.orders .key')).toEqual(['Mow', 'Back to base', 'Stop']);
  });
});
