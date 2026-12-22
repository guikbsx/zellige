// @vitest-environment happy-dom
// The two ways a risky action is confirmed: a gauge pushed to the top (FR-011)
// and the code of an alarm on a keypad (FR-012).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Commands } from '../src/commands';
import type { ZelligeKeypad } from '../src/sheets/keypad';
import type { ZelligePush } from '../src/sheets/push';
import '../src/sheets/keypad';
import '../src/sheets/push';
import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

const ARMED = entity('alarm_control_panel.house', 'armed_away', {
  friendly_name: 'House',
  supported_features: 7,
  code_format: 'number',
  code_arm_required: true,
});
const DISARMED = { ...ARMED, state: 'disarmed' };
const NO_CODE = entity('alarm_control_panel.shed', 'armed_home', {
  friendly_name: 'Shed',
  supported_features: 7,
  code_format: null,
});
const LETTERS = entity('alarm_control_panel.vault', 'armed_away', {
  friendly_name: 'Vault',
  supported_features: 7,
  code_format: 'text',
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the gauge to push', () => {
  async function mountPush() {
    const element = document.createElement('zellige-push') as ZelligePush;
    Object.assign(element, {
      label: 'Unlock',
      symbol: 'lock-open',
      over: 'Up to here',
      push: 'To push',
      way: 'to the top, without letting go',
    });
    const pushed = vi.fn();
    element.addEventListener('zellige-pushed', pushed);
    document.body.append(element);
    await element.updateComplete;
    const slide = element.shadowRoot!.querySelector<HTMLElement>('.slide')!;
    slide.getBoundingClientRect = () => ({ top: 0, height: 386 }) as DOMRect;
    const climb = async (by: number) => {
      pointer(slide, 'pointerdown', 50, 400);
      pointer(slide, 'pointermove', 50, 400 - by);
      await element.updateComplete;
      pointer(slide, 'pointerup', 50, 400 - by);
      await element.updateComplete;
    };
    const key = async (name: string, repeat = false) => {
      slide.dispatchEvent(new KeyboardEvent('keydown', { key: name, repeat }));
      await element.updateComplete;
    };
    return { element, slide, pushed, climb, key };
  }

  it('says what it does and what to do', async () => {
    const { element } = await mountPush();
    const said = element.shadowRoot!.textContent!.replace(/\s+/g, ' ');

    expect(said).toContain('Unlock');
    expect(said).toContain('To push');
    expect(said).toContain('to the top, without letting go');
  });

  it.each([0, 10, 120, 250, 300])('does nothing when it is let go after %i px', async (by) => {
    const { pushed, climb } = await mountPush();

    await climb(by);

    expect(pushed).not.toHaveBeenCalled();
  });

  it('asks only when it is let go at the very top', async () => {
    const { pushed, climb } = await mountPush();

    await climb(340);

    expect(pushed).toHaveBeenCalledTimes(1);
  });

  it('shows the top when it is reached, while the finger is down', async () => {
    const { element, slide } = await mountPush();

    pointer(slide, 'pointerdown', 50, 400);
    pointer(slide, 'pointermove', 50, 40);
    await element.updateComplete;

    expect(element.shadowRoot!.querySelector('.face')!.classList).toContain('reached');
  });

  it('a finger that goes back down before letting go asks nothing', async () => {
    const { element, slide, pushed } = await mountPush();

    pointer(slide, 'pointerdown', 50, 400);
    pointer(slide, 'pointermove', 50, 40);
    pointer(slide, 'pointermove', 50, 300);
    await element.updateComplete;
    pointer(slide, 'pointerup', 50, 300);

    expect(pushed).not.toHaveBeenCalled();
  });

  it('is not pushed by one key, or by the keys of a tap', async () => {
    const { pushed, key } = await mountPush();

    await key('Enter');
    await key(' ');
    await key('ArrowUp');
    await key('ArrowUp');
    await key('ArrowUp');

    expect(pushed).not.toHaveBeenCalled();
  });

  it('is pushed by the arrow keys, four steps up', async () => {
    const { pushed, key } = await mountPush();

    for (let step = 0; step < 4; step += 1) await key('ArrowUp');

    expect(pushed).toHaveBeenCalledTimes(1);
  });

  it('is not pushed by a key held down: only each press counts', async () => {
    const { pushed, key } = await mountPush();

    await key('ArrowUp');
    for (let repeat = 0; repeat < 20; repeat += 1) await key('ArrowUp', true);

    expect(pushed).not.toHaveBeenCalled();
    for (let step = 0; step < 3; step += 1) await key('ArrowUp');
    expect(pushed).toHaveBeenCalledTimes(1);
  });

  it('starts again from the bottom when the focus leaves it', async () => {
    const { slide, pushed, key } = await mountPush();

    await key('ArrowUp');
    await key('ArrowUp');
    await key('ArrowUp');
    slide.dispatchEvent(new Event('blur'));
    await key('ArrowUp');

    expect(pushed).not.toHaveBeenCalled();
  });
});

describe('the code of an alarm', () => {
  async function mount(...devices: ReturnType<typeof entity>[]) {
    const [first] = devices;
    const wall = await mountWall(devices, [tile(first!.entity_id)]);
    await wall.hold(0);
    const keypad = () => wall.sheet()!.shadowRoot!.querySelector<ZelligeKeypad>('zellige-keypad')!;
    const inside = () => keypad().shadowRoot!;
    const key = async (name: string) => {
      const found = Array.from(inside().querySelectorAll<HTMLElement>('button')).find(
        (one) => one.getAttribute('aria-label') === name,
      )!;
      pointer(found, 'pointerdown');
      pointer(found, 'pointerup');
      await keypad().updateComplete;
    };
    const type = async (code: string) => {
      for (const digit of code) await key(digit);
    };
    const field = () => inside().querySelector('.field')!.textContent!.trim();
    return { ...wall, keypad, inside, key, type, field };
  }

  it('is typed on a keypad, shown as dots, and sent with the call', async () => {
    const wall = await mount(ARMED);

    await wall.type('1234');
    expect(wall.field()).toBe('●●●●');
    expect(wall.inside().textContent).not.toContain('1234');
    await wall.key('Confirm');

    expect(wall.callService).toHaveBeenCalledTimes(1);
    expect(wall.callService).toHaveBeenCalledWith(
      'alarm_control_panel',
      'alarm_disarm',
      { entity_id: 'alarm_control_panel.house', code: '1234' },
      undefined,
      false,
    );
  });

  it('is erased from the screen as soon as it is sent', async () => {
    const wall = await mount(ARMED);

    await wall.type('1234');
    await wall.key('Confirm');

    expect(wall.field()).toBe('');
  });

  it('is kept nowhere: not in the page, not in a command that waits for its answer', async () => {
    const wall = await mount(ARMED);

    await wall.type('4821');
    await wall.key('Confirm');
    await wall.settle();

    const page = document.body.innerHTML + wall.wall.shadowRoot!.innerHTML;
    // What waits for its answer, with everything it holds.
    const waiting = (wall.wall as unknown as { commands: Commands }).commands.pending(
      'alarm_control_panel.house',
    );
    expect(waiting).toBeDefined();
    expect(page).not.toContain('4821');
    expect(
      JSON.stringify(waiting, (_key, value) => (typeof value === 'function' ? 'fn' : value)),
    ).not.toContain('4821');
    // The only thing the panel keeps is the screen it was given.
    expect(Object.keys(localStorage)).toEqual(['zellige.wall.screen']);
    expect(localStorage.getItem('zellige.wall.screen')).toBe('living');
  });

  it('is never written to the console', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) =>
      vi.spyOn(console, name).mockImplementation(() => {}),
    );
    const wall = await mount(ARMED);

    await wall.type('4821');
    await wall.key('Confirm');
    await wall.settle();

    for (const spy of spies) expect(JSON.stringify(spy.mock.calls)).not.toContain('4821');
  });

  it('is erased when the full screen closes', async () => {
    const wall = await mount(ARMED);
    await wall.type('12');

    await wall.press('Close');
    await wall.hold(0);

    expect(wall.field()).toBe('');
  });

  it('can be erased one key at a time', async () => {
    const wall = await mount(ARMED);

    await wall.type('123');
    await wall.key('Erase');

    expect(wall.field()).toBe('●●');
  });

  it('sends nothing when there is no code to send', async () => {
    const wall = await mount(ARMED);

    await wall.key('Confirm');

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('is told wrong, and erased, when Home Assistant refuses it', async () => {
    const wall = await mount(ARMED);
    wall.callService.mockRejectedValueOnce(new Error('Invalid code'));

    await wall.type('0000');
    await wall.key('Confirm');
    await wall.settle();
    await vi.advanceTimersByTimeAsync(0);
    await wall.settle();

    expect(wall.inside().textContent).toContain('Code refused.');
    expect(wall.field()).toBe('');
  });

  it('arms with the code typed, when Home Assistant asks for it', async () => {
    const wall = await mount(DISARMED);

    await wall.type('2580');
    await wall.press('Away');

    expect(wall.callService).toHaveBeenCalledWith(
      'alarm_control_panel',
      'alarm_arm_away',
      { entity_id: 'alarm_control_panel.house', code: '2580' },
      undefined,
      false,
    );
    expect(wall.field()).toBe('');
  });

  it('does not arm before the code is typed', async () => {
    const wall = await mount(DISARMED);

    await wall.press('Away');

    expect(wall.callService).not.toHaveBeenCalled();
    expect(wall.inside().querySelector('.field')!.classList).toContain('asking');
  });

  it('arms at a tap when no code is asked to arm', async () => {
    const wall = await mount({
      ...DISARMED,
      attributes: { ...DISARMED.attributes, code_arm_required: false },
    });

    await wall.press('Night');

    expect(wall.callService).toHaveBeenCalledWith(
      'alarm_control_panel',
      'alarm_arm_night',
      { entity_id: 'alarm_control_panel.house' },
      undefined,
      false,
    );
  });

  it('offers only the modes the alarm declares', async () => {
    const wall = await mount({
      ...DISARMED,
      attributes: { ...DISARMED.attributes, supported_features: 2 },
    });

    expect(wall.button('Away')).toBeDefined();
    expect(wall.button('Night')).toBeUndefined();
    expect(wall.button('Home')).toBeUndefined();
  });

  it('is not asked at all when Home Assistant has none: a push disarms', async () => {
    const wall = await mount(NO_CODE);
    expect(wall.sheet()!.shadowRoot!.querySelector('zellige-keypad')).toBeNull();
    const slide = wall
      .sheet()!
      .shadowRoot!.querySelector('zellige-push')!
      .shadowRoot!.querySelector<HTMLElement>('.slide')!;
    slide.getBoundingClientRect = () => ({ top: 0, height: 386 }) as DOMRect;

    pointer(slide, 'pointerdown', 50, 400);
    pointer(slide, 'pointermove', 50, 40);
    pointer(slide, 'pointerup', 50, 40);
    await wall.settle();

    expect(wall.callService).toHaveBeenCalledWith(
      'alarm_control_panel',
      'alarm_disarm',
      { entity_id: 'alarm_control_panel.shed' },
      undefined,
      false,
    );
  });

  it('is typed on a field when it has letters, and erased from it too', async () => {
    const wall = await mount(LETTERS);
    const field = wall.inside().querySelector<HTMLInputElement>('input.field')!;

    field.value = 'open sesame';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await wall.settle();

    expect(wall.callService).toHaveBeenCalledWith(
      'alarm_control_panel',
      'alarm_disarm',
      { entity_id: 'alarm_control_panel.vault', code: 'open sesame' },
      undefined,
      false,
    );
    expect(field.value).toBe('');
  });

  it('opens at a tap of the tile, never disarms from it', async () => {
    const wall = await mountWall([ARMED], [tile('alarm_control_panel.house')]);
    const main = await wall.part(0, '.main');

    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await wall.settle();

    expect(wall.sheet()).not.toBeNull();
    expect(wall.callService).not.toHaveBeenCalled();
  });
});
