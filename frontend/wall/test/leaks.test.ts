// @vitest-environment happy-dom
// A panel on the wall stays on for months: what it draws and then drops must not stay
// in memory. Each gesture that listens is given back when its element goes (the set
// of live gestures is where a forgotten one would stay, and keep its element with it).
import './setup';
import { html, nothing, render } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { listening, listen } from '@zellige/shared/draw/gestures';
import { touch } from '../src/touch';
import { ZelligeTile } from '@zellige/shared/draw/tile';
import { Commands } from '../src/commands';
import { entity, fakeHass, pointer, states, tile } from './fake';
import { layout, mountWall } from './mount';

const DESK = entity('light.desk', 'on', {
  friendly_name: 'Desk lamp',
  supported_color_modes: ['brightness'],
  brightness: 153,
});
const FAN = entity('switch.fan', 'off', { friendly_name: 'Fan' });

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

describe('what listens to the finger', () => {
  it('is given back by the function that listen() returns', () => {
    const before = listening();
    const element = document.createElement('button');

    const stop = listen(element, () => ({ tap: () => {}, press: () => {} }));
    expect(listening()).toBe(before + 1);
    stop();

    expect(listening()).toBe(before);
  });

  it('goes with the element of a template that is dropped, and comes back with it', () => {
    const before = listening();
    const host = document.createElement('div');
    document.body.append(host);
    const taps = vi.fn();
    const drawn = (on: boolean) =>
      render(on ? html`<button ${touch(() => ({ tap: taps }))}></button>` : nothing, host);

    drawn(true);
    expect(listening()).toBe(before + 1);
    drawn(false);
    expect(listening()).toBe(before);
    drawn(true);
    expect(listening()).toBe(before + 1);

    const button = host.querySelector('button')!;
    pointer(button, 'pointerdown');
    pointer(button, 'pointerup');
    expect(taps).toHaveBeenCalledTimes(1);
  });
});

describe('a tile', () => {
  const mountTile = async () => {
    const { hass, callService } = fakeHass(states(FAN));
    const element = new ZelligeTile();
    element.commands = new Commands(() => element.requestUpdate());
    element.hass = hass;
    element.tile = tile('switch.fan');
    document.body.append(element);
    await element.updateComplete;
    return { element, callService, main: element.shadowRoot!.querySelector('.main')! };
  };

  it('gives its two buttons back when it leaves the page', async () => {
    const before = listening();
    const { element } = await mountTile();
    expect(listening()).toBe(before + 2);

    element.remove();

    expect(listening()).toBe(before);
  });

  it('is not left pressed when it is moved while a finger is down', async () => {
    const { element, main } = await mountTile();
    const classes = () => element.shadowRoot!.querySelector('.tile')!.className;

    pointer(main, 'pointerdown');
    await element.updateComplete;
    expect(classes()).toContain('pressed');

    element.remove();
    document.body.append(element);
    await element.updateComplete;

    expect(classes()).not.toContain('pressed');
    expect(classes()).not.toContain('poked');
  });

  it('listens again when it comes back to the page, and does not listen twice', async () => {
    const before = listening();
    const { element, callService, main } = await mountTile();

    element.remove();
    document.body.append(element);
    await element.updateComplete;
    expect(listening()).toBe(before + 2);

    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await vi.advanceTimersByTimeAsync(0);
    expect(callService).toHaveBeenCalledTimes(1);
  });
});

describe('the wall', () => {
  it('gives back what a full screen listened to, each time it is closed', async () => {
    const wall = await mountWall(
      [DESK, FAN],
      [tile('light.desk', { size: 'large' }), tile('switch.fan', { col: 2 })],
    );
    const before = listening();

    for (let time = 0; time < 3; time += 1) {
      await wall.hold(0);
      expect(wall.sheet()).not.toBeNull();
      expect(listening()).toBeGreaterThan(before);
      await wall.press('Close');
      await vi.advanceTimersByTimeAsync(2000);
      await wall.settle();
      expect(wall.sheet()).toBeNull();
    }

    expect(listening()).toBe(before);
  });

  it('does not listen again when a late answer reaches a full screen that has closed', async () => {
    const SHOPPING = entity('todo.shopping', '2', {
      friendly_name: 'Shopping',
      supported_features: 4,
    });
    let answer!: (value: { items: unknown[] }) => void;
    const callWS = vi.fn(() => new Promise<{ items: unknown[] }>((resolve) => (answer = resolve)));
    const wall = await mountWall([SHOPPING], [tile('todo.shopping')], { callWS: callWS as never });
    const before = listening();

    await wall.hold(0);
    expect(wall.sheet()).not.toBeNull();
    await wall.press('Close');
    await vi.advanceTimersByTimeAsync(2000);
    await wall.settle();
    expect(wall.sheet()).toBeNull();
    expect(listening()).toBe(before);

    answer({ items: [{ uid: 'a', summary: 'Bread', status: 'needs_action' }] });
    await vi.advanceTimersByTimeAsync(0);
    await wall.settle();

    expect(listening()).toBe(before);
  });

  it('gives back everything when the layout is drawn again, tile by tile', async () => {
    const wall = await mountWall([DESK, FAN], [tile('light.desk'), tile('switch.fan', { col: 1 })]);
    const before = listening();

    await wall.send(layout([tile('switch.fan')]));
    expect(listening()).toBe(before - 2);
    await wall.send(layout([tile('light.desk'), tile('switch.fan', { col: 1 })]));

    expect(listening()).toBe(before);
  });

  it('gives back everything when it leaves the page', async () => {
    const baseline = listening();
    const wall = await mountWall([DESK, FAN], [tile('light.desk'), tile('switch.fan', { col: 1 })]);
    expect(listening()).toBeGreaterThan(baseline);

    wall.wall.remove();

    expect(listening()).toBe(baseline);
  });
});
