import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '../src/hass';
import { iconBody, iconBodyIn, onIcons, resetIcons, setIcons } from '../src/icons';
import homeNames from '../icons/home-assistant.json';

const names = homeNames as Record<string, string>;
const BULB = names['light-bulb']!;
const FAN = names['fan']!;
const PATH = 'M12 2A10 10 0 0 0 2 12 10 10 0 0 0 12 22';

const hassWith = (icons: Record<string, string>) => {
  const callWS = vi.fn(async (message: Record<string, unknown>) => {
    const asked = message.names as string[];
    return {
      icons: Object.fromEntries(
        asked.filter((name) => name in icons).map((name) => [name, icons[name]]),
      ),
    };
  });
  return { callWS, hass: { callWS } as unknown as Hass };
};

const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  resetIcons();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the two styles of icons', () => {
  it('draws the line icons of Zellige, and asks Home Assistant for nothing', async () => {
    const { callWS, hass } = hassWith({ [BULB]: PATH });
    setIcons('zellige', hass);

    const body = iconBody('light-bulb');
    await settle();

    expect(body).toContain('<path');
    expect(body).not.toContain(PATH);
    expect(callWS).not.toHaveBeenCalled();
  });

  it('draws Zellige first in the other style, then the icon of Home Assistant', async () => {
    const { callWS, hass } = hassWith({ [BULB]: PATH });
    setIcons('home_assistant', hass);
    const arrived = vi.fn();
    onIcons(arrived);

    const before = iconBody('light-bulb');
    expect(before).not.toContain(PATH);
    await settle();

    expect(callWS).toHaveBeenCalledWith({ type: 'zellige/icons/get', names: [BULB] });
    expect(arrived).toHaveBeenCalled();
    expect(iconBody('light-bulb')).toBe(`<path d="${PATH}" fill="currentColor" stroke="none"/>`);
  });

  it('asks only for the icons that are drawn, once, in one question', async () => {
    const { callWS, hass } = hassWith({ [BULB]: PATH, [FAN]: PATH });
    setIcons('home_assistant', hass);

    iconBody('light-bulb');
    iconBody('fan');
    iconBody('light-bulb');
    await settle();
    iconBody('light-bulb');
    iconBody('fan');
    await settle();

    expect(callWS).toHaveBeenCalledTimes(1);
    expect(callWS.mock.calls[0]![0]!.names).toEqual([BULB, FAN]);
  });

  it('keeps the drawing of Zellige for an icon Home Assistant does not have', async () => {
    const { callWS, hass } = hassWith({});
    setIcons('home_assistant', hass);
    const arrived = vi.fn();
    onIcons(arrived);

    const first = iconBody('light-bulb');
    await settle();

    expect(callWS).toHaveBeenCalledTimes(1);
    expect(arrived).not.toHaveBeenCalled();
    expect(iconBody('light-bulb')).toBe(first);
    await settle();
    expect(callWS).toHaveBeenCalledTimes(1);
  });

  it('keeps the drawing of Zellige when Home Assistant does not answer, and asks again later', async () => {
    const callWS = vi.fn(async () => {
      throw new Error('unknown_command');
    });
    setIcons('home_assistant', { callWS } as unknown as Hass);

    iconBody('light-bulb');
    await settle();
    expect(iconBody('light-bulb')).toContain('<path');
    expect(callWS).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(31_000);
    iconBody('light-bulb');
    await settle();

    expect(callWS).toHaveBeenCalledTimes(2);
  });

  it('draws nothing it was not sent as path data', async () => {
    const { hass } = hassWith({ [BULB]: '"/><script>alert(1)</script>' });
    setIcons('home_assistant', hass);

    iconBody('light-bulb');
    await settle();

    expect(iconBody('light-bulb')).not.toContain('script');
  });

  it('draws the icons of Zellige again when the style goes back', async () => {
    const { hass } = hassWith({ [BULB]: PATH });
    setIcons('home_assistant', hass);
    iconBody('light-bulb');
    await settle();
    const changed = vi.fn();
    onIcons(changed);

    setIcons('zellige', hass);

    expect(changed).toHaveBeenCalledTimes(1);
    expect(iconBody('light-bulb')).not.toContain(PATH);
  });

  it('does not ask without a connection, and asks when it is there', async () => {
    setIcons('home_assistant', undefined);
    iconBody('light-bulb');
    await settle();

    const { callWS, hass } = hassWith({ [BULB]: PATH });
    setIcons('home_assistant', hass);
    iconBody('light-bulb');
    await settle();

    expect(callWS).toHaveBeenCalledTimes(1);
  });

  it('stops telling a listener that has gone', async () => {
    const { hass } = hassWith({ [BULB]: PATH });
    const listener = vi.fn();
    const stop = onIcons(listener);
    stop();

    setIcons('home_assistant', hass);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe("an icon in a style that is not the installation's", () => {
  it('shows both styles at once, which is what the editor offers the choice with', async () => {
    const { callWS, hass } = hassWith({ [BULB]: PATH });
    setIcons('zellige', hass);

    const mine = iconBodyIn('zellige', 'light-bulb');
    const theirs = iconBodyIn('home_assistant', 'light-bulb');
    expect(theirs).toBe(mine);
    await settle();

    expect(callWS).toHaveBeenCalledWith({ type: 'zellige/icons/get', names: [BULB] });
    expect(iconBodyIn('home_assistant', 'light-bulb')).toBe(
      `<path d="${PATH}" fill="currentColor" stroke="none"/>`,
    );
    expect(iconBodyIn('zellige', 'light-bulb')).toBe(mine);
    expect(iconBody('light-bulb')).toBe(mine);
  });

  it('keeps the drawing of Zellige for an icon Home Assistant does not have', async () => {
    const { hass } = hassWith({});
    setIcons('zellige', hass);

    const before = iconBodyIn('home_assistant', 'light-bulb');
    await settle();

    expect(iconBodyIn('home_assistant', 'light-bulb')).toBe(before);
    expect(before).toBe(iconBodyIn('zellige', 'light-bulb'));
  });
});
