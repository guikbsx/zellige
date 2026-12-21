// The only module that stays subscribed to a command of Zellige (B-18, B-19;
// research.md, R5).
import type { Hass, HassConnection } from './hass';

const RETRY_AFTER = 5000;

export class Subscription<T> {
  private connection: HassConnection | undefined;

  // Each attempt has a number: what an older one brings back is dropped.
  private attempt = 0;

  private state: 'idle' | 'pending' | 'live' = 'idle';

  private unsubscribe: (() => void | Promise<void>) | undefined;

  private retry: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly message: { type: string },
    private readonly onEvent: (event: T) => void,
  ) {}

  /** To call with every new `hass`. */
  update(hass: Hass | undefined) {
    if (!hass?.connection) return;
    if (hass.connected === false) {
      // The command died with the connection: ask again once it is back.
      this.stop();
      return;
    }
    this.connection = hass.connection;
    if (this.state === 'idle' && this.retry === undefined) void this.subscribe();
  }

  stop() {
    this.attempt += 1;
    this.state = 'idle';
    clearTimeout(this.retry);
    this.retry = undefined;
    this.drop(this.unsubscribe);
    this.unsubscribe = undefined;
  }

  private async subscribe() {
    const attempt = ++this.attempt;
    this.state = 'pending';
    try {
      const unsubscribe = await this.connection!.subscribeMessage<T>(
        (event) => {
          if (attempt === this.attempt) this.onEvent(event);
        },
        this.message,
        // Home Assistant would not hear the refusal of its own retry (R5).
        { resubscribe: false },
      );
      if (attempt !== this.attempt) {
        this.drop(unsubscribe);
        return;
      }
      this.unsubscribe = unsubscribe;
      this.state = 'live';
    } catch {
      if (attempt !== this.attempt) return;
      // Zellige is not loaded yet, or Home Assistant is still starting.
      this.state = 'idle';
      this.retry = setTimeout(() => {
        this.retry = undefined;
        void this.subscribe();
      }, RETRY_AFTER);
    }
  }

  private drop(unsubscribe: (() => void | Promise<void>) | undefined) {
    // It fails when the connection is already gone: there is nothing to let go.
    void Promise.resolve()
      .then(unsubscribe)
      .catch(() => {});
  }
}
