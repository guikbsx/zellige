// @vitest-environment happy-dom
// What the bar opens on the wall: who is here, and the supply a leak offers to close
// (specs/008, FR-018 and FR-020).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Layout, Rooms, Screen } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import { swipe } from '../src/pager';
import { ZelligeWall } from '../src/zellige-wall';
import { homeAssistantLocalize } from '../../shared/test/localize';
import { entity, fakeHass, pointer, states } from './fake';

const SCREEN: Screen = {
  id: 'hall',
  name: 'Hall',
  area_ids: ['hall'],
  mode: 'dark',
  sleep_after: null,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [] }],
  bar: { order: ['people', 'lights', 'scenes'], events_off: [], shutoff: 'valve.water' },
};

const ROOMS = {
  areas: [{ id: 'hall', name: 'Hall' }],
  lights: [],
  openings: [],
  safety: [{ entity_id: 'binary_sensor.leak', area_id: 'hall', kind: 'moisture' }],
  alarms: [],
  cleaners: [],
  persons: ['person.alix', 'person.sam'],
  weather: [],
} as unknown as Rooms;

async function mount(leak: 'on' | 'off') {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(
    states(
      entity('person.alix', 'home', { friendly_name: 'Alix' }),
      entity('person.sam', 'not_home', { friendly_name: 'Sam' }),
      entity('binary_sensor.leak', leak, { device_class: 'moisture' }),
      entity('valve.water', 'open', { device_class: 'water' }),
    ),
    {
      language: 'en',
      loadBackendTranslation: async () => homeAssistantLocalize('en'),
      connection: {
        subscribeMessage: async (callback, message) => {
          feeds[message.type] = callback as (event: unknown) => void;
          return () => {};
        },
      },
    },
  );
  localStorage.setItem('zellige.wall.screen', 'hall');
  const wall = new ZelligeWall();
  wall.hass = hass;
  document.body.append(wall);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await wall.updateComplete;
    const pages = wall.shadowRoot!.querySelectorAll('zellige-page');
    for (const page of pages) await (page as unknown as ZelligeWall).updateComplete;
  };
  await settle();
  const layout: Layout = {
    screens: [SCREEN],
    home: { weather: null },
    settings: { color: '#FFE14D', icons: 'zellige' },
  };
  feeds['zellige/layout/subscribe']!({ layout, wall: 'abc' });
  feeds['zellige/rooms/subscribe']!(ROOMS);
  await settle();
  const root = wall.shadowRoot!;
  return { root, settle, callService };
}

const tap = (element: Element) => {
  pointer(element, 'pointerdown');
  pointer(element, 'pointerup');
};

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('who is here', () => {
  it('opens from the people capsule, and says where each one is', async () => {
    const { root, settle } = await mount('off');

    tap(root.querySelector('zellige-page .capsule')!);
    await settle();

    const lines = Array.from(root.querySelectorAll('.bar-card .line'), (line) =>
      line.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(root.querySelector('.bar-card h2')!.textContent).toBe('Who is here');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('Alix');
    expect(root.querySelectorAll('.bar-card .line.dim')).toHaveLength(1);

    root.querySelector<HTMLButtonElement>('.bar-card .shut')!.click();
    await settle();
    expect(root.querySelector('.bar-card')).toBeNull();
  });
});

describe('a leak', () => {
  it('offers to close the supply chosen, and only to close it', async () => {
    const { root, settle, callService } = await mount('on');
    const say = sayer(() => homeAssistantLocalize('en'));

    // The keys stay on « I have seen it ».
    expect((root as ShadowRoot).activeElement?.classList.contains('alert-shut')).toBe(false);
    const shut = root.querySelector<HTMLButtonElement>('.alert-shut')!;
    expect(shut.textContent!.trim()).toBe(say('wall_close_water'));
    shut.click();
    await settle();

    expect(callService.mock.calls[0]!.slice(0, 3)).toEqual([
      'valve',
      'close_valve',
      { entity_id: 'valve.water' },
    ]);
  });
});

describe('a finger on a bar that scrolls', () => {
  it.each([
    [600, 0],
    [300, 1],
  ])('with %d px of capsules turns %d page', (scrollWidth, turned) => {
    const element = document.createElement('div');
    element.innerHTML = '<div class="row"><button></button></div>';
    const row = element.firstElementChild!;
    Object.defineProperty(row, 'scrollWidth', { value: scrollWidth });
    Object.defineProperty(row, 'clientWidth', { value: 480 });
    const settled = vi.fn();
    swipe(element, {
      enabled: () => true,
      count: () => 2,
      index: () => 0,
      pageWidth: () => 480,
      follow: () => {},
      settle: settled,
    });
    const button = row.firstElementChild!;

    pointer(button, 'pointerdown', 400, 20);
    pointer(button, 'pointermove', 100, 20);
    pointer(button, 'pointerup', 100, 20);

    expect(settled.mock.calls).toEqual(turned ? [[1]] : []);
  });
});
