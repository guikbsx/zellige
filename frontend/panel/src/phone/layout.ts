// Which layout the editor takes: three columns, or the phone's (FR-054). It is decided by the
// width of the iframe, which `matchMedia` reports for the document it runs in; `narrow`, the
// property that Home Assistant sets when its own sidebar is hidden, says nothing about it
// (contracts/editor.md).
import type { ReactiveController, ReactiveControllerHost } from 'lit';

/**
 * Below this width the three columns no longer fit: the list of devices, a preview that is
 * still readable and the settings of a tile. It is a default, and the same number is in the
 * styles that stack the columns (research.md, R120).
 */
export const PHONE_WIDTH = 1000;

export const PHONE_QUERY = `(max-width: ${PHONE_WIDTH}px)`;

/** Where a finger is the pointer: a narrow window, or a screen that says it is touched (FR-056). */
export const TOUCH_QUERY = `${PHONE_QUERY}, (pointer: coarse)`;

/** Draws the host again when the window crosses the width of the phone layout. */
export class PhoneLayout implements ReactiveController {
  private media: MediaQueryList | undefined;

  constructor(private readonly host: ReactiveControllerHost) {
    host.addController(this);
  }

  get phone(): boolean {
    return this.media?.matches === true;
  }

  hostConnected() {
    this.media = window.matchMedia?.(PHONE_QUERY);
    this.media?.addEventListener('change', this.changed);
  }

  hostDisconnected() {
    this.media?.removeEventListener('change', this.changed);
    this.media = undefined;
  }

  private readonly changed = () => this.host.requestUpdate();
}
