// @vitest-environment happy-dom
// A panel that holds the document of the version 1.1 is drawn as it always was, and a document
// of the version 1.2 that says nothing more than 1.1 draws the same (research.md, R16). The
// drawing is written in `__snapshots__`, from the wall as it was before the lot that reads
// `home`, `remind_lights` and the address: a change of what it draws shows up there first.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import { resetIcons } from '@zellige/shared/icons';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';

import examples from '../../../script/example_screens.json';
import reference from '../../../tests/data/layout_1_1.json';
import { SAMPLES } from '../../shared/test/draw/samples';
import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, states } from './fake';
import { outline } from './outline';

const KEY = 'zellige.wall.screen';

const SETTINGS: Layout['settings'] = { color: '#FFE14D', icons: 'zellige' };

// The two documents the panels were given in the version 1.1: the file such a version wrote,
// and the screens `script/examples` loads.
const DOCUMENTS: Array<{ slug: string; name: string; layout: Layout }> = [
  {
    slug: 'file',
    name: 'the file of the version 1.1',
    layout: reference.data as unknown as Layout,
  },
  {
    slug: 'examples',
    name: 'the example screens',
    layout: { ...(examples as unknown as Layout), settings: SETTINGS },
  },
];

/** What version 1.2 makes of a document of 1.1 on its first reading (contracts/layout.md). */
function migrated(layout: Layout): Layout {
  return {
    screens: layout.screens.map((screen) => ({
      ...screen,
      rev: 1,
      remind_lights: true,
      home: null,
    })),
    home: { ...layout.home, rev: 1 },
    settings: { ...layout.settings, rev: 1 },
  };
}

function everyEntity(layout: Layout): string[] {
  const ids = new Set<string>();
  const tiles = [
    ...layout.screens.flatMap((screen) => screen.pages.flatMap((page) => page.tiles)),
    ...layout.home.tiles,
  ];
  for (const tile of tiles) if (tile.entity_id) ids.add(tile.entity_id);
  for (const screen of layout.screens) {
    for (const id of Object.values(screen.header)) if (id) ids.add(id);
  }
  if (layout.home.weather) ids.add(layout.home.weather);
  return [...ids].sort();
}

const SENSORS: Record<string, [string, string]> = {
  'sensor.outside_temperature': ['21.4', 'temperature'],
  'sensor.outside_humidity': ['48', 'humidity'],
  'sensor.carbon_dioxide': ['620', 'carbon_dioxide'],
};

// A device of each domain a document uses, with the state a tile of that domain reads.
function devicesOf(layout: Layout): HassState[] {
  return everyEntity(layout).map((id) => {
    const sensor = SENSORS[id];
    if (sensor) {
      return entity(id, sensor[0], { device_class: sensor[1], friendly_name: id.split('.')[1] });
    }
    const sample = SAMPLES[id.split('.')[0]!];
    const name = id.split('.')[1]!.replace(/_/g, ' ');
    return entity(id, sample?.state ?? 'on', {
      ...sample?.attributes,
      friendly_name: name[0]!.toUpperCase() + name.slice(1),
    });
  });
}

function roomsOf(layout: Layout): Rooms {
  const lights: Rooms['lights'] = [];
  for (const screen of layout.screens) {
    for (const page of screen.pages) {
      for (const tile of page.tiles) {
        if (tile.entity_id?.startsWith('light.')) {
          lights.push({ entity_id: tile.entity_id, area_id: screen.area_id ?? null });
        }
      }
    }
  }
  return {
    areas: layout.screens.flatMap((screen) =>
      screen.area_id ? [{ id: screen.area_id, name: screen.name }] : [],
    ),
    lights,
    openings: [],
    safety: [],
    alarms: [],
    cleaners: [],
    persons: ['person.alix'],
    weather: layout.home.weather ? [layout.home.weather] : [],
  };
}

/** The wall of the panel that was given `screen`, as it draws when awake and then asleep. */
async function drawn(layout: Layout, screen: Screen): Promise<{ awake: string; asleep: string }> {
  // The same minute for each drawing, whatever time the one before it took.
  vi.setSystemTime(new Date('2027-01-04T10:04:00Z'));
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass } = fakeHass(states(...devicesOf(layout), entity('person.alix', 'home')), {
    language: 'en',
    locale: { language: 'en', time_format: '24' },
    formatEntityState: (state) =>
      state.entity_id.startsWith('sensor.') ? `${state.state} unit` : `word ${state.state}`,
    formatEntityAttributeValue: (state, name) => `${state.attributes[name]} unit`,
    formatEntityName: (state) => state.attributes.friendly_name as string,
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  localStorage.setItem(KEY, screen.id);
  const wall = new ZelligeWall();
  wall.hass = hass;
  document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  feeds['zellige/layout/subscribe']!({ layout, wall: 'abc' });
  feeds['zellige/rooms/subscribe']!(roomsOf(layout));
  await settle();
  const awake = outline(wall.shadowRoot!);
  // Ten minutes: any screen that sleeps has gone dark by then.
  await vi.advanceTimersByTimeAsync(600_000);
  await wall.updateComplete;
  const asleep = wall.shadowRoot!.querySelector('.sleep')
    ? outline(wall.shadowRoot!.querySelector('.sleep')!)
    : 'never asleep\n';
  document.body.replaceChildren();
  return { awake, asleep };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('TZ', 'UTC');
  // Springs stand still: the drawing is where it ends up.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  localStorage.clear();
  resetIcons();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe.each(DOCUMENTS)('$name', ({ slug, layout }) => {
  describe.each(layout.screens.map((screen) => [screen.name, screen] as const))(
    'the screen %s',
    (_screen, screen) => {
      it('is drawn, awake and asleep, as it always was', async () => {
        const { awake, asleep } = await drawn(layout, screen);

        await expect(awake).toMatchFileSnapshot(`./__snapshots__/${slug}-${screen.id}-awake.txt`);
        await expect(asleep).toMatchFileSnapshot(`./__snapshots__/${slug}-${screen.id}-asleep.txt`);
      });

      it('is drawn the same when the document says what version 1.2 says of it', async () => {
        const before = await drawn(layout, screen);
        const next = migrated(layout);
        const after = await drawn(
          next,
          next.screens.find((one) => one.id === screen.id)!,
        );

        expect(after).toEqual(before);
      });
    },
  );
});
