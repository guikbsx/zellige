// An element that draws icons draws them again when Home Assistant's arrive, or
// when the installation changes its style (FR-034).
import type { ReactiveController, ReactiveControllerHost } from 'lit';

import { onIcons } from '@zellige/shared/icons';

export class IconFollower implements ReactiveController {
  private stop: (() => void) | undefined;

  constructor(private readonly host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostConnected() {
    this.stop = onIcons(() => this.host.requestUpdate());
  }

  hostDisconnected() {
    this.stop?.();
    this.stop = undefined;
  }
}
