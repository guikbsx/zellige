// @vitest-environment happy-dom
// When things go wrong (FR-021 to FR-024): the wall does not lie about what is
// real, says nothing technical, and gets back by itself.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

const DESK = entity('light.desk', 'on', {
  friendly_name: 'Desk',
  supported_color_modes: ['onoff'],
});
const GONE = entity('light.gone', 'unavailable', { friendly_name: 'Gone' });
const FAN = entity('switch.fan', 'off', { friendly_name: 'Fan' });

const TILES = [
  tile('light.desk', { col: 0 }),
  tile('light.gone', { col: 1 }),
  tile('light.missing', { col: 2 }),
  tile('switch.fan', { col: 3 }),
];
const [DESK_AT, GONE_AT, MISSING_AT, FAN_AT] = [0, 1, 2, 3];

async function mount(extra = {}) {
  const wall = await mountWall([DESK, GONE, FAN], TILES, extra);
  const word = async (index: number) =>
    (await wall.part(index, '.word')).textContent!.replace(/\s+/g, ' ').trim();
  const circle = async (index: number) => (await wall.part(index, '.circle')).classList;
  const tap = async (index: number) => {
    const main = await wall.part(index, '.main');
    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await wall.settle();
  };
  const card = () => wall.wall.shadowRoot!.querySelector('.lost');
  return { ...wall, word, circle, tap, card };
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

describe('a device that does not answer', () => {
  it('is greyed in its place, and says it is unreachable', async () => {
    const wall = await mount();

    const element = await wall.part(GONE_AT, '.tile');

    expect(element.classList).toContain('unavailable');
    expect(await wall.word(GONE_AT)).toBe('Unreachable');
    expect((await wall.part(GONE_AT, '.name')).textContent).toBe('Gone');
  });

  it('does nothing when it is touched', async () => {
    const wall = await mount();

    await wall.tap(GONE_AT);

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('is an unknown device when it has gone from Home Assistant', async () => {
    const wall = await mount();

    expect((await wall.part(MISSING_AT, '.name')).textContent).toBe('Unknown device');
    expect((await wall.part(MISSING_AT, '.tile')).classList).toContain('unavailable');
  });

  it('is back to normal the moment it answers again', async () => {
    const wall = await mount();

    await wall.change(entity('light.gone', 'off', { friendly_name: 'Gone' }));

    expect((await wall.part(GONE_AT, '.tile')).classList).not.toContain('unavailable');
  });
});

describe('a command', () => {
  it('shows at once what was asked, with « Sending… »', async () => {
    const wall = await mount();

    await wall.tap(FAN_AT);

    expect(await wall.word(FAN_AT)).toBe('Sending…');
    expect(await wall.circle(FAN_AT)).toContain('on');
  });

  it('goes when Home Assistant confirms it', async () => {
    const wall = await mount();
    await wall.tap(FAN_AT);

    await wall.change(entity('switch.fan', 'on', { friendly_name: 'Fan' }));

    expect(await wall.word(FAN_AT)).toBe('word on');
  });

  it('goes back to the previous state with « No reply » after five seconds, for a few seconds', async () => {
    const wall = await mount();
    await wall.tap(FAN_AT);

    await vi.advanceTimersByTimeAsync(5000);
    await wall.settle();

    expect(await wall.word(FAN_AT)).toBe('No reply');
    expect(await wall.circle(FAN_AT)).not.toContain('on');

    await vi.advanceTimersByTimeAsync(3000);
    await wall.settle();

    expect(await wall.word(FAN_AT)).toBe('word off');
  });

  it('says « Failed » when Home Assistant refuses it, and nothing technical', async () => {
    const wall = await mount();
    wall.callService.mockRejectedValueOnce(new Error('Service switch.turn_on not found: boom'));

    await wall.tap(FAN_AT);
    await vi.advanceTimersByTimeAsync(0);
    await wall.settle();

    expect(await wall.word(FAN_AT)).toBe('Failed');
    const page = wall.wall.shadowRoot!.textContent!;
    expect(page).not.toContain('boom');
    expect(page).not.toContain('not found');
  });
});

describe('the connection', () => {
  const locale = { language: 'en', time_format: '24' } as const;

  it('shows nothing while it holds', async () => {
    const wall = await mount();

    expect(wall.card()).toBeNull();
    expect(wall.wall.shadowRoot!.querySelector('.stage')!.classList).not.toContain('offline');
  });

  it('keeps the last state, greyed, under a card that says it and when', async () => {
    vi.setSystemTime(new Date(2027, 0, 5, 19, 38));
    const wall = await mount({ locale });

    await wall.connect(false);

    const card = wall.card()!;
    expect(card.getAttribute('role')).toBe('alert');
    expect(card.textContent).toContain('Connection lost');
    expect(card.textContent).toContain('Last known state at 19:38.');
    expect(card.textContent).toContain('The wall gets back by itself.');
    expect(wall.wall.shadowRoot!.querySelector('.stage')!.classList).toContain('offline');
    expect(await wall.word(DESK_AT)).toBe('word on');
  });

  it('keeps the time of the last state, not the time it is now', async () => {
    vi.setSystemTime(new Date(2027, 0, 5, 19, 38));
    const wall = await mount({ locale });
    await wall.connect(false);

    await vi.advanceTimersByTimeAsync(30 * 60_000);
    await wall.connect(false);

    expect(wall.card()!.textContent).toContain('19:38');
  });

  it('shows the real state again, not what was asked, when it goes down', async () => {
    const wall = await mount();
    await wall.tap(FAN_AT);
    expect(await wall.word(FAN_AT)).toBe('Sending…');

    await wall.connect(false);

    expect(await wall.word(FAN_AT)).toBe('word off');
  });

  it('sends nothing while it is down, and nothing later when it is back', async () => {
    const wall = await mount();
    await wall.connect(false);

    await wall.tap(FAN_AT);
    await wall.tap(DESK_AT);
    await wall.connect(true);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('gets back by itself, and the card goes', async () => {
    const wall = await mount();
    await wall.connect(false);

    await wall.connect(true);

    expect(wall.card()).toBeNull();
    expect(wall.wall.shadowRoot!.querySelector('.stage')!.classList).not.toContain('offline');
  });

  it('is not lost for a Home Assistant that does not say', async () => {
    const wall = await mount({ connected: undefined });

    expect(wall.card()).toBeNull();
  });

  it('tries again at once on the button, and says so for a moment', async () => {
    const reconnect = vi.fn();
    const wall = await mount({ connection: { reconnect } });
    await wall.connect(false);

    wall.card()!.querySelector<HTMLButtonElement>('.retry')!.click();
    await wall.settle();

    expect(reconnect).toHaveBeenCalledWith(true);
    expect(wall.card()!.querySelector('.retry')!.textContent).toContain('Trying…');

    await vi.advanceTimersByTimeAsync(3000);
    await wall.settle();

    expect(wall.card()!.querySelector('.retry')!.textContent).toContain('Try again');
  });

  it('does not fail on a connection that cannot try again', async () => {
    const wall = await mount();
    await wall.connect(false);

    expect(() => wall.card()!.querySelector<HTMLButtonElement>('.retry')!.click()).not.toThrow();
  });
});
