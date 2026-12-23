// The wall that nobody touches goes dark, and wakes at a touch that does
// nothing else (FR-031). It also loads itself again when Zellige is updated.
import { css, html } from 'lit';

import type { Hass } from '@zellige/shared/hass';
import type { Screen } from '@zellige/shared/layout';

import { clockText } from '@zellige/shared/draw/clock';

/** Seconds, when the screen says nothing. */
export const DEFAULT_DELAY = 60;

/** Milliseconds the shield stays after the finger that woke the panel is lifted: the click follows it. */
export const SHIELD_TAIL = 400;

/** A day: a browser runs a longer timer at once (the server refuses more, too). */
export const MAX_DELAY = 86_400;

/** The delay of a screen, in seconds, or never. */
export function delayOf(screen: Screen | undefined): number | null {
  const delay = screen?.sleep_after;
  if (delay === undefined) return DEFAULT_DELAY;
  return delay === null ? null : Math.min(delay, MAX_DELAY);
}

export interface SleepHooks {
  /** The panel fell asleep or woke up. */
  changed: () => void;
  /** Load the page again, to get the version of Zellige that Home Assistant serves. */
  reload: () => void;
  /** Nobody has touched the panel for the delay of its screen, or a minute if it never sleeps. */
  idle?: () => void;
}

export class Sleep {
  asleep = false;

  private delay: number | null = DEFAULT_DELAY;

  private blocked = false;

  private running = false;

  private timer: ReturnType<typeof setTimeout> | undefined;

  /** The timer is counting: it has not gone off, nor been stopped. */
  private counting = false;

  /** The script the wall was loaded with, as Home Assistant fingerprinted it. */
  private build: string | null | undefined;

  private stale = false;

  constructor(private readonly hooks: SleepHooks) {}

  start() {
    this.running = true;
    this.arm();
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
  }

  /** `blocked`: something that must be seen, an alert, keeps the panel awake. */
  configure(delay: number | null, blocked: boolean) {
    if (delay === this.delay && blocked === this.blocked) return;
    this.delay = delay;
    this.blocked = blocked;
    if (blocked && this.asleep) this.wake();
    this.arm();
  }

  /** The fingerprint of the script Home Assistant serves now (`null`: it cannot say). */
  serve(build: string | null) {
    if (!build) return;
    if (this.build === undefined) {
      this.build = build;
      return;
    }
    if (build === this.build) return;
    this.stale = true;
    // Nobody is looking: now is the time.
    if (this.asleep) this.hooks.reload();
    // A panel that never sleeps has let its timer go off long ago: it counts again, so
    // that it loads the new version once nobody has touched it for a while.
    else if (!this.counting) this.arm();
  }

  /** A finger or a key. True when the panel was asleep: that touch only woke it. */
  touch(): boolean {
    const woke = this.asleep;
    if (woke) this.wake();
    this.arm();
    return woke;
  }

  private wake() {
    this.asleep = false;
    this.hooks.changed();
  }

  private arm() {
    clearTimeout(this.timer);
    this.counting = false;
    if (!this.running || this.asleep || this.blocked) return;
    // A panel that never sleeps is still updated once nobody has touched it.
    this.counting = true;
    this.timer = setTimeout(() => this.idle(), (this.delay ?? DEFAULT_DELAY) * 1000);
  }

  private idle() {
    this.counting = false;
    if (this.stale) {
      this.hooks.reload();
      return;
    }
    this.hooks.idle?.();
    if (this.delay === null) return;
    this.asleep = true;
    this.hooks.changed();
  }
}

export interface Dark {
  hass: Hass | undefined;
  now: Date;
  /** The temperature of the room, as it is written, if the screen has one. */
  temperature?: string | undefined;
  /** What the room says about its lights. */
  lights: string;
  /** The panel is awake again, but the finger that woke it is still down. */
  shield: boolean;
  unshield: () => void;
}

/** The dark screen: the time, the date, the temperature and the lights left on. */
export function sleepView(dark: Dark) {
  const language = dark.hass?.locale?.language ?? dark.hass?.language;
  const date = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(dark.now);
  const time = clockText(dark.hass, dark.now);
  const line = [dark.temperature, dark.lights].filter(Boolean).join(' · ');
  // Awake and shielded, it is clear and still in front, so that the touch that
  // woke it ends on it and acts on nothing underneath.
  return html`<div
    class=${dark.shield ? 'sleep shield' : 'sleep'}
    role="img"
    aria-label=${`${time}, ${date}${line ? `, ${line}` : ''}`}
    @pointerup=${dark.unshield}
    @pointercancel=${dark.unshield}
  >
    <div class="sleep-time">${time}</div>
    <div class="sleep-date">${date}</div>
    <div class="sleep-line">${line}</div>
  </div>`;
}

// Pure black, the dimmest greys: a panel on the wall all night.
export const sleepStyles = css`
  .sleep {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 10;
    display: -webkit-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: #000;
    color: #c9c9c2;
    text-align: center;
    touch-action: none;
  }
  .sleep.shield {
    background: transparent;
    color: transparent;
  }
  .sleep-time {
    font-size: 24vmin;
    font-weight: 300;
    letter-spacing: -0.02em;
    line-height: 1;
  }
  .sleep-date {
    margin-top: 3vmin;
    font-size: 5.5vmin;
    color: #8c8d86;
  }
  .sleep-date::first-letter {
    text-transform: uppercase;
  }
  .sleep-line {
    margin-top: 2.5vmin;
    font-size: 5vmin;
    color: #8c8d86;
  }
`;
