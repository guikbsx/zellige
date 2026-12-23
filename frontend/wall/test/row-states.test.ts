// @vitest-environment happy-dom
// A capsule on the wall while its command goes, and when it fails (specs/006-home-screens,
// FR-003; SC-003).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Rooms } from '@zellige/shared/layout';

import { entity, pointer } from './fake';
import { layout, mountWall } from './mount';

const ROOMS: Rooms = {
  areas: [{ id: 'living', name: 'Living room' }],
  lights: [{ entity_id: 'light.ceiling', area_id: 'living' }],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

const DEVICES = [
  entity('light.ceiling', 'on', { supported_color_modes: ['onoff'] }),
  entity('button.reboot', 'unknown', { device_class: 'restart', friendly_name: 'Reboot' }),
  entity('script.night', 'off', { friendly_name: 'Night' }),
];

async function mount(callService = vi.fn(async () => {})) {
  const wall = await mountWall(DEVICES, [], { callService });
  const document_ = layout([]);
  document_.screens[0]!.area_ids = ['living'];
  document_.screens[0]!.actions = [
    { kind: 'lights' },
    { kind: 'entity', entity_id: 'button.reboot' },
    { kind: 'entity', entity_id: 'script.night' },
  ];
  await wall.send(document_);
  wall.feeds['zellige/rooms/subscribe']!(ROOMS);
  await wall.settle();
  const capsules = () =>
    Array.from(wall.wall.shadowRoot!.querySelectorAll<HTMLButtonElement>('.capsule'));
  const words = () => capsules().map((one) => one.textContent!.trim());
  const press = async (at: number) => {
    pointer(capsules()[at]!, 'pointerdown');
    pointer(capsules()[at]!, 'pointerup');
    await wall.settle();
  };
  return { ...wall, capsules, words, press, callService };
}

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

describe('a full screen under a row', () => {
  it('grows out of the tile where the row moved it', async () => {
    const wall = await mount();
    const document_ = layout([
      { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.ceiling' },
    ]);
    document_.screens[0]!.area_ids = ['living'];
    await wall.send(document_);
    await wall.hold(0);

    expect((wall.wall as unknown as { open: { from: { y: number } } }).open.from.y).toBe(116);
  });
});

describe('a capsule', () => {
  it('leaves out a button that restarts, which only a full screen may run', async () => {
    const wall = await mount();

    expect(wall.words()).toEqual(['All lights off', 'Night']);
  });

  it('says it is sending until the states confirm it', async () => {
    const wall = await mount();

    await wall.press(0);
    expect(wall.words()[0]).toBe('Sending…');
    expect(wall.capsules()[0]!.getAttribute('aria-label')).toBe('All lights off, Sending…');

    await wall.change(entity('light.ceiling', 'off', { supported_color_modes: ['onoff'] }));

    expect(wall.words()[0]).toBe('All lights on');
  });

  it('says « No reply » after five seconds, then its name again', async () => {
    const wall = await mount();
    await wall.press(0);

    await vi.advanceTimersByTimeAsync(5000);
    await wall.settle();
    expect(wall.words()[0]).toBe('No reply');
    expect(wall.capsules()[0]!.classList).toContain('alert');
    await vi.advanceTimersByTimeAsync(3000);
    await wall.settle();

    expect(wall.words()[0]).toBe('All lights off');
  });

  it('says « Failed » when Home Assistant refuses it', async () => {
    const wall = await mount(vi.fn(async () => Promise.reject(new Error('refused'))));

    await wall.press(1);

    expect(wall.words()[1]).toBe('Failed');
  });

  it('confirms a script once it has run', async () => {
    const wall = await mount();
    await wall.press(1);
    expect(wall.words()[1]).toBe('Sending…');

    await wall.change(entity('script.night', 'on', { friendly_name: 'Night' }));

    expect(wall.words()[1]).toBe('Night');
  });
});
