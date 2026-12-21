import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '../src/hass';
import { Subscription } from '../src/subscription';

interface Call {
  send: (event: unknown) => void;
  message: { type: string };
  options: unknown;
  stop: ReturnType<typeof vi.fn>;
}

// What `refuse` holds is answered to the next commands, as Home Assistant would.
function fake(refuse: Array<{ code: string }> = []) {
  const calls: Call[] = [];
  const hass: Hass = {
    connected: true,
    connection: {
      subscribeMessage: async (callback, message, options) => {
        const error = refuse.shift();
        const stop = vi.fn();
        calls.push({ send: callback as (event: unknown) => void, message, options, stop });
        if (error) throw error;
        return stop;
      },
    },
  };
  return { hass, calls };
}

const MESSAGE = { type: 'zellige/layout/subscribe' };
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Subscription', () => {
  it('subscribes once and passes the events on, without the own retry of the library', async () => {
    const events: unknown[] = [];
    const { hass, calls } = fake();
    const subscription = new Subscription(MESSAGE, (event) => events.push(event));

    subscription.update(hass);
    subscription.update({ ...hass });
    await settle();
    calls[0]!.send('screens');

    expect(calls).toHaveLength(1);
    expect(calls[0]!.message).toEqual(MESSAGE);
    expect(calls[0]!.options).toEqual({ resubscribe: false });
    expect(events).toEqual(['screens']);
  });

  it('waits for Home Assistant to give the connection', async () => {
    const subscription = new Subscription(MESSAGE, () => {});

    subscription.update(undefined);
    subscription.update({});

    const { hass, calls } = fake();
    subscription.update(hass);
    await settle();
    expect(calls).toHaveLength(1);
  });

  it('lets go when it is stopped, even before Home Assistant answered', async () => {
    const events: unknown[] = [];
    const { hass, calls } = fake();
    const subscription = new Subscription(MESSAGE, (event) => events.push(event));

    subscription.update(hass);
    subscription.stop();
    await settle();
    calls[0]!.send('late');

    expect(calls[0]!.stop).toHaveBeenCalledTimes(1);
    expect(events).toEqual([]);
  });

  it('subscribes again after being stopped and shown again', async () => {
    const { hass, calls } = fake();
    const subscription = new Subscription(MESSAGE, () => {});
    subscription.update(hass);
    await settle();

    subscription.stop();
    subscription.update(hass);
    await settle();

    expect(calls).toHaveLength(2);
    expect(calls[0]!.stop).toHaveBeenCalledTimes(1);
  });

  it('starts over when the connection comes back', async () => {
    const events: unknown[] = [];
    const { hass, calls } = fake();
    const subscription = new Subscription(MESSAGE, (event) => events.push(event));
    subscription.update(hass);
    await settle();

    subscription.update({ ...hass, connected: false });
    calls[0]!.send('from before the cut');
    subscription.update({ ...hass, connected: false });
    expect(calls).toHaveLength(1);
    subscription.update(hass);
    await settle();

    expect(calls).toHaveLength(2);
    expect(events).toEqual([]);
  });

  it.each(['not_loaded', 'unknown_command'])('tries again after %s', async (code) => {
    const { hass, calls } = fake([{ code }, { code }]);
    const subscription = new Subscription(MESSAGE, () => {});

    subscription.update(hass);
    await settle();
    subscription.update(hass);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(calls).toHaveLength(3);
    subscription.update(hass);
    expect(calls).toHaveLength(3);
  });

  it('stops trying when it is stopped', async () => {
    const { hass, calls } = fake([{ code: 'not_loaded' }]);
    const subscription = new Subscription(MESSAGE, () => {});
    subscription.update(hass);
    await settle();

    subscription.stop();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(calls).toHaveLength(1);
  });
});
