// @vitest-environment happy-dom
// FR-024 (the preview of the editor): a tile drawn read-only never commands a device, whatever
// is done to it, for each of the 33 domains and each size it is given.
import '../setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DOMAINS } from '../../src/domains';
import type { Sender } from '../../src/draw/commands';
import { ZelligeTile } from '../../src/draw/tile';
import type { Size } from '../../src/layout';
import { fakeHass, pointer, SAMPLES, states, tileOf } from './samples';

/** What a wall hands its tiles, to see whether it is ever called. */
function sender() {
  const send = vi.fn();
  const commands: Sender = {
    revision: 0,
    view: (_entityId, state) => ({ state, status: undefined }),
    pending: () => undefined,
    send,
  };
  return { commands, send };
}

const heard: string[] = [];
const hear = (event: Event) => heard.push(event.type);

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  document.addEventListener('zellige-open', hear, true);
  document.addEventListener('zellige-visit', hear, true);
});

afterEach(() => {
  document.removeEventListener('zellige-open', hear, true);
  document.removeEventListener('zellige-visit', hear, true);
  heard.length = 0;
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function mount(entityId: string, size: Size, readonly: boolean) {
  const { hass, callService } = fakeHass(states(SAMPLES[entityId.split('.')[0]!]!));
  const { commands, send } = sender();
  const element = new ZelligeTile();
  element.hass = hass;
  element.commands = commands;
  element.readonly = readonly;
  element.tile = tileOf(entityId, { size });
  document.body.append(element);
  await element.updateComplete;
  return { element, callService, send };
}

/** Everything a finger, a mouse or a keyboard can do to what is drawn. */
function touchEverything(element: ZelligeTile) {
  const everything = [element, ...Array.from(element.shadowRoot!.querySelectorAll('*'))];
  for (const target of everything) {
    pointer(target, 'pointerdown');
    vi.advanceTimersByTime(600);
    pointer(target, 'pointerup');
    pointer(target, 'pointerdown', 50, 200);
    pointer(target, 'pointermove', 50, 20);
    pointer(target, 'pointermove', 50, 0);
    pointer(target, 'pointerup', 50, 0);
    (target as HTMLElement).click?.();
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  }
}

const domains = Object.keys(DOMAINS);
const cases = domains.flatMap((domain) =>
  DOMAINS[domain]!.sizes.map((size) => [domain, size] as [string, Size]),
);

describe('a tile that is only drawn', () => {
  it('is tried with one device of each of the 33 domains', () => {
    expect(Object.keys(SAMPLES).sort()).toEqual([...domains].sort());
    expect(domains).toHaveLength(33);
  });

  it.each(cases)('%s, %s: commands nothing and opens nothing', async (domain, size) => {
    vi.useFakeTimers();
    const { element, callService, send } = await mount(SAMPLES[domain]!.entity_id, size, true);

    touchEverything(element);
    vi.advanceTimersByTime(2000);
    await element.updateComplete;

    expect(callService).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(heard).toEqual([]);
  });

  it('has no button, so that nothing reads it as a control', async () => {
    const { element } = await mount('light.desk', 'large', true);

    expect(element.shadowRoot!.querySelector('button')).toBeNull();
  });

  it('draws what the tile on the wall draws', async () => {
    const drawn = await mount('light.desk', 'medium', true);
    const live = await mount('light.desk', 'medium', false);
    const read = (element: ZelligeTile, selector: string) =>
      element.shadowRoot!.querySelector(selector)?.textContent;

    for (const selector of ['.name', '.word', '.figure']) {
      expect(read(drawn.element, selector)).toBe(read(live.element, selector));
    }
    expect(drawn.element.shadowRoot!.querySelector('.tile')!.className).toBe(
      live.element.shadowRoot!.querySelector('.tile')!.className,
    );
  });

  it('draws the state of the device, never what a command asks of it', async () => {
    const { hass } = fakeHass(states(SAMPLES.light!));
    const asked = { ...SAMPLES.light!, state: 'off' };
    const waiting = sender();
    waiting.commands.view = () => ({ state: asked, status: 'sending' });
    const word = async (readonly: boolean) => {
      const element = new ZelligeTile();
      Object.assign(element, { hass, commands: waiting.commands, readonly });
      element.tile = tileOf('light.desk');
      document.body.append(element);
      await element.updateComplete;
      return element.shadowRoot!.querySelector('.word')!.textContent;
    };

    expect(await word(false)).toBe('Sending…');
    expect(await word(true)).toBe('word on');
  });

  it('does nothing even when its handlers are called directly', async () => {
    const { element, callService, send } = await mount('light.desk', 'large', true);
    const inside = element as unknown as Record<string, (command: unknown) => void>;
    const tap = { domain: 'light', service: 'toggle', entityId: 'light.desk' };

    inside.act!(tap);
    inside.act!('sheet');
    inside.act!('visit');
    inside.hold!(tap);

    expect(callService).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(heard).toEqual([]);
  });

  it('stops listening to a finger once it becomes read-only, and listens again after', async () => {
    vi.useFakeTimers();
    const { element, send } = await mount('light.desk', 'small', false);
    const main = () => element.shadowRoot!.querySelector<HTMLElement>('.main')!;

    pointer(main(), 'pointerdown');
    pointer(main(), 'pointerup');
    expect(send).toHaveBeenCalledTimes(1);

    element.readonly = true;
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector('button')).toBeNull();
    touchEverything(element);
    expect(send).toHaveBeenCalledTimes(1);

    element.readonly = false;
    await element.updateComplete;
    pointer(main(), 'pointerdown');
    pointer(main(), 'pointerup');
    expect(send).toHaveBeenCalledTimes(2);
  });
});
