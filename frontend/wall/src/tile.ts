// One tile, in its three sizes. It redraws when its own entity changes (B-12,
// B-13).
import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { domainOf } from '@zellige/shared/domains';
import type { Hass, HassState, Localize } from '@zellige/shared/hass';
import { iconBody, iconName } from '@zellige/shared/icons';
import type { Tile } from '@zellige/shared/layout';
import { text, type TextKey } from '@zellige/shared/strings';

import type { Commands, Pending, Status } from './commands';
import { listen } from './gestures';
import { Spring } from './motion';
import { tileStyles } from './styles';
import { templateFor } from './templates';
import { percent } from './templates/light';
import type { Figure, View } from './templates/types';

// The inner height of a large tile, and what stays filled at zero to hold the
// handle (FR-008).
const HEIGHT = 216;
const REST = 30;

const STATUS_TEXT: Record<Status, TextKey> = {
  sending: 'wall_sending',
  no_reply: 'wall_no_reply',
  failed: 'wall_failed',
};

interface Shown {
  name: string;
  word: string;
  icon: string;
  unavailable: boolean;
  view: View;
}

const NOTHING: View = { word: '', active: false, sheet: false };

// The fill travels above the part that stays filled: dragged, it keeps pace
// with the finger.
const climb = (from: number, by: number) =>
  Math.min(1, Math.max(0, from + (by * HEIGHT) / (HEIGHT - REST)));

function nameOf(hass: Hass, state: HassState): string {
  const written = hass.formatEntityName?.(state, [{ type: 'device' }, { type: 'entity' }], {
    separator: ' ',
  });
  const friendly = state.attributes.friendly_name as string | undefined;
  // As Home Assistant does for an entity without a name.
  return written || friendly || state.entity_id.split('.')[1]!.replace(/_/g, ' ');
}

export class ZelligeTile extends LitElement {
  static override properties = {
    hass: { attribute: false },
    tile: { attribute: false },
    commands: { attribute: false },
    pending: { attribute: false },
    localize: { attribute: false },
    label: { attribute: false },
    drag: { state: true },
    pressed: { state: true },
    poked: { state: true },
  };

  static override styles = tileStyles;

  declare hass?: Hass;

  declare tile?: Tile;

  declare commands?: Commands;

  declare pending?: Pending | undefined;

  declare localize?: Localize | undefined;

  /** The name of a tile that has no device: a room, an action. */
  declare label?: string | undefined;

  declare private drag: number | undefined;

  declare private pressed: boolean;

  declare private poked: boolean;

  private level: number | undefined;

  private gauge: Spring | undefined;

  protected override shouldUpdate(changed: PropertyValues) {
    if (!changed.has('hass') || changed.size > 1) return true;
    const before = changed.get('hass') as Hass | undefined;
    const id = this.tile?.entity_id;
    return (
      !before ||
      (!!id && before.states?.[id] !== this.hass?.states?.[id]) ||
      before.formatEntityState !== this.hass?.formatEntityState ||
      before.language !== this.hass?.language
    );
  }

  protected override willUpdate() {
    const state = this.hass?.states?.[this.tile?.entity_id ?? ''];
    this.level = (state && percent(state)) || this.level;
  }

  override disconnectedCallback() {
    this.gauge?.stop();
    super.disconnectedCallback();
  }

  protected override firstUpdated() {
    const main = this.renderRoot.querySelector<HTMLElement>('.main')!;
    const circle = this.renderRoot.querySelector<HTMLElement>('.hit')!;
    listen(main, () => ({
      tap: () => this.act(this.shown().view.tap),
      hold: () => this.hold(this.shown().view.tap),
      press: (pressed) => (this.pressed = pressed),
      ...this.dragging(),
    }));
    listen(circle, () => ({
      tap: () => this.act(this.shown().view.circle),
      hold: () => this.hold(this.shown().view.circle),
      press: (pressed) => (this.poked = pressed),
    }));
  }

  protected override render() {
    if (!this.tile) return nothing;
    const shown = this.shown();
    const { name, word, view } = shown;
    const large = this.tile.size === 'large';
    const figure = view.gauge && this.drag !== undefined ? view.gauge.figure(this.drag) : undefined;
    const spoken = [
      name,
      word,
      view.active && view.figure && `${view.figure.value} ${view.figure.unit}`.trim(),
    ];
    const classes = [
      'tile',
      this.tile.size,
      shown.unavailable ? 'unavailable' : '',
      this.pressed ? 'pressed' : '',
      this.poked ? 'poked' : '',
    ].join(' ');
    return html`<div class=${classes}>
      ${large ? this.renderLarge(shown, figure) : this.renderFlat(shown)}
      <button
        type="button"
        class="main"
        aria-label=${spoken.filter(Boolean).join(', ')}
        aria-pressed=${typeof view.tap === 'object' ? String(view.active) : nothing}
      ></button>
      <button
        type="button"
        class=${view.circle ? 'hit' : 'hit none'}
        aria-label=${`${name}: ${this.text(view.active ? 'wall_turn_off' : 'wall_turn_on')}`}
      ></button>
    </div>`;
  }

  private renderFlat(shown: Shown) {
    const { name, word, view } = shown;
    const medium = this.tile!.size === 'medium';
    return html`<div class="face" aria-hidden="true">
      <span class="left">
        ${this.renderCircle(shown)}
        <span class="label"
          ><span class="name">${name}</span><span class="word">${word}</span></span
        >
      </span>
      ${medium && view.active && view.figure ? this.renderFigure(view.figure) : ''}
    </div>`;
  }

  private renderLarge(shown: Shown, dragged: Figure | undefined) {
    const { name, word, view } = shown;
    const { gauge } = view;
    const value = this.gaugeValue(view);
    const lit = value > 0 && (view.active || this.drag !== undefined);
    const height = gauge ? Math.round(REST + (HEIGHT - REST) * value) : 0;
    const figure = dragged ?? view.figure ?? gauge?.figure(0);
    const layer = () =>
      html`<span class=${lit ? 'layer' : 'layer off'}>
        <span class="head">
          ${this.renderCircle(shown)}
          <span class="label"
            ><span class="name">${name}</span><span class="word">${word}</span></span
          >
        </span>
        <span class="what">${gauge?.label}</span>
        ${figure ? this.renderFigure(figure) : ''}
      </span>`;
    return html`<div class="face" aria-hidden="true">
      ${layer()}
      ${
        gauge
          ? html`<span class=${lit ? 'fill lit' : 'fill'} style="height:${height}px">
                <span class="hatch"></span>${layer()}
              </span>
              <span class="handle" style="bottom:${height - 13}px"></span>`
          : ''
      }
    </div>`;
  }

  private renderCircle({ icon, view }: Shown) {
    // An action is drawn filled, a state in the accent.
    const look =
      this.tile!.kind === 'lights_off' ? 'circle go' : view.active ? 'circle on' : 'circle';
    return html`<span class=${look}
      ><svg viewBox="0 0 24 24">${unsafeSVG(iconBody(icon))}</svg></span
    >`;
  }

  private renderFigure({ value, unit }: Figure) {
    return html`<span class="figure">${value}${unit ? html`<small> ${unit}</small>` : ''}</span>`;
  }

  // The fill springs to its new height, and sticks to the finger while dragged.
  private gaugeValue(view: View) {
    const target = this.drag ?? view.gauge?.value ?? 0;
    this.gauge ??= new Spring(target, () => this.requestUpdate());
    if (this.drag !== undefined) this.gauge.jump(target);
    else this.gauge.to(target);
    return Math.min(1, Math.max(0, this.gauge.value));
  }

  private shown(): Shown {
    const tile = this.tile!;
    if (tile.kind !== 'entity') {
      const lightsOff = tile.kind === 'lights_off';
      return {
        name: tile.name || (lightsOff ? this.text('wall_lights_off') : (this.label ?? '')),
        word: '',
        icon: tile.icon ?? (lightsOff ? 'power' : 'home'),
        unavailable: false,
        view: NOTHING,
      };
    }
    const entityId = tile.entity_id!;
    const domain = domainOf(entityId);
    const { state, status } = this.commands!.view(entityId, this.hass?.states?.[entityId]);
    const icon = tile.icon ?? iconName(domain, state?.attributes.device_class as string);
    const name = tile.name || (state && nameOf(this.hass!, state));
    if (!state || state.state === 'unavailable') {
      return {
        name: name || this.text('wall_missing_device'),
        word: this.text('wall_unavailable'),
        icon,
        unavailable: true,
        view: NOTHING,
      };
    }
    const view = templateFor(domain)({
      hass: this.hass!,
      entityId,
      state,
      level: this.level,
      text: (key) => this.text(key),
    });
    const word = status ? this.text(STATUS_TEXT[status]) : view.word;
    return { name: name!, word, icon, unavailable: false, view };
  }

  private act(command: View['tap']) {
    // The full screens come with their story: until then, nothing happens.
    if (typeof command === 'object') this.commands!.send(this.hass!, command);
  }

  private hold(command: View['tap']) {
    if (!this.shown().view.sheet) this.act(command);
  }

  private dragging() {
    const gauge = this.tile?.size === 'large' ? this.shown().view.gauge : undefined;
    if (!gauge) return {};
    // It moves from where it stands, not to where the finger is.
    const from = gauge.value;
    return {
      drag: {
        move: (by: number) => (this.drag = climb(from, by)),
        end: (by: number) => {
          const value = climb(from, by);
          // A gauge that has not moved asks nothing of the device.
          if (value !== from) this.act(this.shown().view.gauge?.set(value));
          this.drag = undefined;
        },
        cancel: () => (this.drag = undefined),
      },
    };
  }

  private text(key: TextKey) {
    return text(this.localize, key);
  }
}

if (!customElements.get('zellige-tile')) {
  customElements.define('zellige-tile', ZelligeTile);
}
