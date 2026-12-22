// How the editor writes (research.md, R19). A gesture changes the copy of an object that is in
// the page, which is drawn at once; then the whole object is sent, against the revision that was
// read, one write at a time. What comes meanwhile goes in one write after it. Nothing is ever
// sent over a connection that is down, and nothing is kept for later (FR-008).
import { homeTilesOf } from '@zellige/shared/formats';
import type { Hass } from '@zellige/shared/hass';
import type {
  Format,
  HomePage,
  Layout,
  Screen,
  Settings,
  SharedHome,
} from '@zellige/shared/layout';
import { saveHome } from '@zellige/shared/websocket/home-save';
import { saveScreen } from '@zellige/shared/websocket/screens-save';
import { saveSettings } from '@zellige/shared/websocket/settings-save';

/** What the indicator of the header says (data-model.md). */
export type SaveState = 'saving' | 'saved' | 'failed' | 'conflict' | 'offline';

export interface SaveStatus {
  state: SaveState;
  /** The code of the error, for `failed`: the page writes the sentence. */
  code?: string;
}

/** What is written: a screen, the shared "Home" page, or the settings of the installation. */
export type Target = { kind: 'screen'; id: string } | { kind: 'home' } | { kind: 'settings' };

type Doc = Screen | HomePage | Settings;

interface Slot {
  target: Target;
  /** What the page draws and changes. */
  copy: Doc;
  /** The revision the copy comes from. */
  rev: number;
  sending: boolean;
  /** Gestures came while a write was on its way. */
  dirty: boolean;
  state: SaveState;
  code: string | undefined;
  /** Dropped after an outage: waits for the layout as it is now, which is not here yet. */
  stale: boolean;
  /** Moves with each outage: an answer of an older one is not heard. */
  era: number;
  /** On the shared « Maison »: the formats whose tiles changed and are still to be written. */
  formats: Set<Format>;
}

const keyOf = (target: Target) => (target.kind === 'screen' ? `screen:${target.id}` : target.kind);

const clone = <T>(value: T): T => structuredClone(value);

/** The server's object, as the last layout has it. */
function found(layout: Layout | undefined, target: Target): (Doc & { rev?: number }) | undefined {
  if (!layout) return undefined;
  if (target.kind === 'home') return layout.home;
  if (target.kind === 'settings') return layout.settings;
  return layout.screens.find((screen) => screen.id === target.id);
}

const revisionOf = (doc: { rev?: number | undefined }) => doc.rev ?? 1;

// A revision is the server's alone: sending it back does no harm, but the twin of the settings
// does not take one.
function withoutRev<T extends object>(doc: T): Omit<T, 'rev'> {
  const rest = { ...doc } as T & { rev?: number };
  delete rest.rev;
  return rest;
}

/** `format` names the page of « Maison » that is written; the square one carries the weather. */
function send(hass: Hass, slot: Slot, format: Format) {
  const { target, copy, rev } = slot;
  switch (target.kind) {
    case 'screen':
      return saveScreen(hass, rev, copy as Screen);
    case 'home': {
      const home = copy as SharedHome;
      const page = { weather: home.weather, tiles: homeTilesOf(home, format) };
      return saveHome(hass, rev, page, format);
    }
    case 'settings':
      return saveSettings(hass, rev, withoutRev(copy as Settings));
  }
}

export class Saver {
  private readonly slots = new Map<string, Slot>();

  private hass: Hass | undefined;

  private online = true;

  /**
   * `changed` asks the page to draw again; `layout` gives the document the server sent last.
   */
  constructor(
    private readonly changed: () => void,
    private readonly layout: () => Layout | undefined,
  ) {}

  /** To call with every new `hass`: it holds the connection, and says when it goes. */
  update(hass: Hass | undefined) {
    this.hass = hass;
    if (!hass) return;
    const online = hass.connected !== false;
    if (online === this.online) return;
    this.online = online;
    for (const slot of this.slots.values()) {
      slot.era += 1;
      slot.sending = false;
      slot.dirty = false;
      slot.code = undefined;
      slot.formats.clear();
      if (online) {
        // What the server has now is not known until its next message: nothing is written on it.
        slot.state = 'saved';
        slot.stale = true;
      } else {
        // Back to what the server had: a gesture that did not get there is not kept.
        slot.state = 'offline';
        this.adopt(slot);
      }
    }
    this.changed();
  }

  /** To call with every new layout from the server. */
  observe() {
    let moved = false;
    for (const slot of this.slots.values()) {
      if (slot.sending || !this.online) continue;
      if (slot.stale) {
        if (this.adopt(slot)) {
          slot.stale = false;
          moved = true;
        } else {
          slot.state = 'conflict';
          moved = true;
        }
        continue;
      }
      if (slot.state === 'conflict') continue;
      const server = found(this.layout(), slot.target);
      if (!server || revisionOf(server) > slot.rev) {
        slot.state = 'conflict';
        moved = true;
      }
    }
    if (moved) this.changed();
  }

  /** Takes the server's object as the copy to change. Does nothing if it is open already. */
  open(target: Target): boolean {
    if (this.slots.has(keyOf(target))) return true;
    const server = found(this.layout(), target);
    if (!server) return false;
    this.slots.set(keyOf(target), {
      target,
      copy: clone(server),
      rev: revisionOf(server),
      sending: false,
      dirty: false,
      state: this.online ? 'saved' : 'offline',
      code: undefined,
      stale: false,
      era: 0,
      formats: new Set(),
    });
    return true;
  }

  /** Lets go of the copy: what is not written is lost, which is what leaving a screen means. */
  close(target: Target) {
    this.slots.delete(keyOf(target));
  }

  /** What the page draws: the copy it changes, or the server's object when none is open. */
  current<T extends Doc>(target: Target): T | undefined {
    const slot = this.slots.get(keyOf(target));
    return (slot ? slot.copy : found(this.layout(), target)) as T | undefined;
  }

  status(target: Target): SaveStatus {
    const slot = this.slots.get(keyOf(target));
    if (!slot) return { state: 'saved' };
    return slot.code === undefined ? { state: slot.state } : { state: slot.state, code: slot.code };
  }

  /** The open objects that were changed elsewhere. */
  conflicts(): Target[] {
    return Array.from(this.slots.values())
      .filter((slot) => slot.state === 'conflict')
      .map((slot) => slot.target);
  }

  /**
   * A gesture: `change` takes the copy and gives the next one. Says whether it was accepted;
   * it is not when nothing can be written (no connection, a change elsewhere, nothing open).
   * `format`: the gesture changed the tiles of the « Maison » of that format.
   */
  edit<T extends Doc>(target: Target, change: (copy: T) => T, format?: Format): boolean {
    const slot = this.slots.get(keyOf(target));
    if (!slot || !this.hass || !this.online || slot.stale || slot.state === 'conflict') {
      return false;
    }
    if (format) slot.formats.add(format);
    slot.copy = change(slot.copy as T);
    slot.code = undefined;
    slot.state = 'saving';
    if (slot.sending) {
      slot.dirty = true;
    } else {
      this.write(slot);
    }
    this.changed();
    return true;
  }

  /** Sends the copy again after a failure. */
  retry(target: Target) {
    const slot = this.slots.get(keyOf(target));
    if (!slot || slot.state !== 'failed' || slot.sending || !this.online) return;
    slot.code = undefined;
    slot.state = 'saving';
    this.write(slot);
    this.changed();
  }

  /** Takes the object as the server has it now. False when the server no longer has it. */
  reload(target: Target): boolean {
    const slot = this.slots.get(keyOf(target));
    if (!slot) return found(this.layout(), target) !== undefined;
    slot.dirty = false;
    slot.code = undefined;
    slot.era += 1;
    slot.sending = false;
    slot.stale = false;
    slot.formats.clear();
    if (!this.adopt(slot)) {
      this.slots.delete(keyOf(target));
      this.changed();
      return false;
    }
    slot.state = this.online ? 'saved' : 'offline';
    this.changed();
    return true;
  }

  private adopt(slot: Slot): boolean {
    const server = found(this.layout(), slot.target);
    if (!server) return false;
    slot.copy = clone(server);
    slot.rev = revisionOf(server);
    return true;
  }

  // One page of « Maison » by write: the server takes one format at a time.
  private write(slot: Slot) {
    slot.sending = true;
    slot.dirty = false;
    const { era } = slot;
    const [format = 'square'] = slot.formats;
    const changed = slot.formats.delete(format);
    send(this.hass!, slot, format).then(
      ({ rev }) => {
        if (era !== slot.era) return;
        slot.sending = false;
        slot.rev = rev;
        const server = found(this.layout(), slot.target);
        if (!server || revisionOf(server) > rev) {
          // Somebody else wrote right after, or took it away: nothing more goes on top of it.
          slot.dirty = false;
          slot.state = 'conflict';
        } else if (slot.dirty || slot.formats.size > 0) {
          this.write(slot);
          return;
        } else {
          slot.state = 'saved';
        }
        this.changed();
      },
      (error: unknown) => {
        if (era !== slot.era) return;
        slot.sending = false;
        slot.dirty = false;
        if (changed) slot.formats.add(format);
        const code = (error as { code?: unknown } | undefined)?.code;
        if (code === 'conflict' || code === 'not_found') {
          slot.state = 'conflict';
        } else {
          slot.state = 'failed';
          slot.code = typeof code === 'string' ? code : undefined;
        }
        this.changed();
      },
    );
  }
}
