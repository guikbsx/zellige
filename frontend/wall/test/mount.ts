// A whole wall on a hand-made Home Assistant, with the devices and the tiles it
// is given, and what the tests of the full screens do with it.
import { vi } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';
import type { Layout, Screen, Tile } from '@zellige/shared/layout';

import type { ZelligeSheet } from '../src/sheets/sheet';
import type { ZelligeTile } from '@zellige/shared/draw/tile';
import { ZelligeWall } from '../src/zellige-wall';
import { fakeHass, pointer, states } from './fake';

export const layout = (tiles: Tile[]): Layout => ({
  screens: [
    {
      id: 'living',
      name: 'Living room',
      area_id: 'living',
      mode: 'light',
      sleep_after: 60,
      header: { temperature: null, humidity: null, third: null },
      pages: [{ tiles }],
    } satisfies Screen,
  ],
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

export async function mountWall(devices: HassState[], tiles: Tile[], extra: Hass = {}) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(states(...devices), {
    language: 'en',
    formatEntityName: (state, name) =>
      name[0]!.type === 'area' ? 'Living room' : (state.attributes.friendly_name as string),
    ...extra,
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
      ...extra.connection,
    },
  });
  // A panel shows the screen it was given.
  localStorage.setItem('zellige.wall.screen', 'living');
  const wall = new ZelligeWall();
  wall.hass = hass;
  document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
    await sheet()?.updateComplete;
  };
  const root = () => wall.shadowRoot!;
  const sheet = () => root().querySelector<ZelligeSheet>('zellige-sheet');
  const send = async (document: Layout) => {
    feeds['zellige/layout/subscribe']!({ layout: document, wall: 'abc' });
    await settle();
  };
  const change = async (...next: HassState[]) => {
    wall.hass = { ...wall.hass!, states: { ...wall.hass!.states, ...states(...next) } };
    await settle();
  };
  /** The link to Home Assistant goes down or comes back. */
  const connect = async (connected: boolean) => {
    wall.hass = { ...wall.hass!, connected };
    await settle();
  };
  await settle();
  await send(layout(tiles));

  const part = async (index: number, selector: string) => {
    const element = root().querySelectorAll<ZelligeTile>('zellige-tile')[index]!;
    await element.updateComplete;
    return element.shadowRoot!.querySelector<HTMLElement>(selector)!;
  };
  const hold = async (index: number) => {
    const main = await part(index, '.main');
    pointer(main, 'pointerdown');
    await vi.advanceTimersByTimeAsync(450);
    pointer(main, 'pointerup');
    await settle();
  };
  const inside = () => sheet()!.shadowRoot!;
  const read = (selector: string) =>
    inside().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const button = (name: string) =>
    Array.from(inside().querySelectorAll<HTMLButtonElement>('button')).find(
      (one) => (one.getAttribute('aria-label') ?? one.textContent!.trim()) === name,
    )!;
  const press = async (name: string) => {
    const found = button(name);
    pointer(found, 'pointerdown');
    pointer(found, 'pointerup');
    await settle();
  };
  const slide = () => {
    const found = inside().querySelector<HTMLElement>('.slide')!;
    found.getBoundingClientRect = () => ({ top: 0, height: 386 }) as DOMRect;
    return found;
  };
  return {
    wall,
    feeds,
    callService,
    sheet,
    send,
    change,
    connect,
    part,
    hold,
    read,
    button,
    press,
    slide,
    settle,
  };
}
