// What the wall says of itself to Home Assistant: « I am here, I show this screen, this page, and
// I am asleep or not » (contracts/wall.md, 4; research.md, R14, R21). The editor reads it to tell
// whether a panel is there; the device of the screen says the page and the sleep to the
// automations. Nothing personal goes: an identifier drawn at random, a screen of the document, a
// page number, and the server puts the time.
import type { Hass } from '@zellige/shared/hass';
import { pingPanel, type Shown } from '@zellige/shared/websocket/panels-ping';

/** Where a panel keeps the identifier it drew. A permanent name. */
export const PANEL_ID = 'zellige.wall.panel';

/** A signal every 30 seconds: the editor takes a panel for online up to 120 s after it. */
export const SIGNAL_EVERY = 30_000;

const FORM = /^[a-z0-9]{16,32}$/;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const LENGTH = 24;

// Refused for a reason that lasts a while: not worth asking again at once.
const WAIT_CODES = ['not_loaded', 'limit_reached'];

function draw(): string {
  const bytes = new Uint8Array(LENGTH);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    // Chrome 67 has `crypto`; this is for a browser that turns it off.
    for (let at = 0; at < LENGTH; at += 1) bytes[at] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
}

export class Presence {
  // Storage can be turned off in a kiosk browser: the identifier then lasts until the page is
  // closed, and the editor sees one more panel at the next start.
  private kept: string | null = null;

  private hass: Hass | undefined;

  private screen: string | null = null;

  private eligible = false;

  private shown: Shown = { page: null, asleep: false };

  /** What the last signal carried: `undefined` when nothing has to be counted. */
  private sent: string | undefined;

  private holdUntil = 0;

  private timer: ReturnType<typeof setInterval> | undefined;

  /**
   * To call with every new state of the wall. `screen` is the one the panel kept; a wall that
   * was opened on the address of a screen is a look, not a panel, and says nothing. A page or a
   * sleep that changes is said at once, like another screen.
   */
  update(
    hass: Hass | undefined,
    screen: string | null,
    byAddress: boolean,
    shown: Shown = { page: null, asleep: false },
  ) {
    this.hass = hass;
    this.screen = screen;
    this.shown = shown;
    this.eligible = !byAddress && !!hass?.callWS && hass.connected !== false;
    if (!this.eligible) {
      // The next time it can, it says so at once.
      this.sent = undefined;
      return;
    }
    this.timer ??= setInterval(() => this.signal(), SIGNAL_EVERY);
    if (this.sent !== this.words()) this.signal();
  }

  /** When the wall leaves the page. */
  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.sent = undefined;
  }

  /** To call before the next `update` when the server waits for this wall to say it again. */
  again() {
    this.sent = undefined;
  }

  private signal() {
    if (!this.eligible || !this.hass || Date.now() < this.holdUntil) return;
    this.sent = this.words();
    const shown = this.shown;
    // `resolve` and `then`: whatever Home Assistant gives back, nothing here may throw.
    Promise.resolve()
      .then(() => pingPanel(this.hass!, this.id(), this.screen, shown))
      .catch((error: unknown) => {
        const code = (error as { code?: string } | undefined)?.code;
        if (code && WAIT_CODES.includes(code)) this.holdUntil = Date.now() + SIGNAL_EVERY;
      });
  }

  private words(): string {
    return `${this.screen}|${this.shown.page}|${this.shown.asleep}`;
  }

  /** The identifier this panel drew, and keeps: what it follows its own state by. */
  id(): string {
    if (this.kept !== null) return this.kept;
    let id: string | null = null;
    try {
      id = localStorage.getItem(PANEL_ID);
    } catch {
      // Turned off: drawn below, and kept here.
    }
    if (!id || !FORM.test(id)) {
      id = draw();
      try {
        localStorage.setItem(PANEL_ID, id);
      } catch {
        // Kept below.
      }
    }
    this.kept = id;
    return id;
  }
}
