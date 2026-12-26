// One tile, in its four shapes. It redraws when its own entity changes (B-12,
// B-13).
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Hass, Localize } from '../hass';
import { accentOf, hex } from '../theme/accent';
import { iconBody } from '../icons';
import type { Rooms, Screen, Tile } from '../layout';
import { sayer } from '../strings';

import { NOTHING_ON_ITS_WAY, type Pending, type Sender } from './commands';
import { energyOf, liveIds } from '../energy/data';
import { energyStyles, energyTile } from '../energy/tile';
import { dialFace } from './dial';
import { type Scene, sceneOf } from './scene';
import { fitFigures, onFontLoaded } from './fit';
import { listen } from './gestures';
import { IconFollower } from './icon-follower';
import { Spring } from './motion';
import { type Shown, shownDevice } from './shown';
import { tileStyles } from './styles';
import { percent } from './templates/light';
import { room } from './templates/room';
import { type Button, type Figure, NOTHING, type View } from './templates/types';
import { touch } from './touch';

// The inner height of a tile two cells tall, what stays filled at zero to hold the handle
// (FR-008), and what stays above a full gauge for its name (specs/005, FR-005): more on a
// narrow one, whose name stands under the round icon (specs/006, FR-031).
const HEIGHT = 216;
const REST = 30;
const HEAD = { large: 66, tall: 80 };

type Gauged = keyof typeof HEAD;

/** How far the top of the fill travels on a tile of this height inside. */
const course = (inner: number, shape: Gauged) => inner - HEAD[shape] - REST;

// Dragged, the fill keeps pace with the finger along that course.
const climb = (from: number, by: number, inner: number, shape: Gauged) =>
  Math.min(1, Math.max(0, from + (by * inner) / course(inner, shape)));

const same = (one: string, other: string) => one.replace(/\s/g, '') === other.replace(/\s/g, '');

// Home Assistant writes the decimals of a state (« 15.0 »), a figure has dropped them.
const bare = (written: string) => written.replace(/[.,]0+(?!\d)/, '');

/** The colour of the installation, replaced by that of the lamp on its own tile. */
export function tinted(colour: [number, number, number]): string {
  const accent = accentOf(hex(colour));
  return [
    `--accent:${accent.color}`,
    `--accent-stripe:${accent.stripe}`,
    `--on-accent:${accent.ink}`,
    `--on-accent-sub:${accent.soft}`,
  ].join(';');
}

export class ZelligeTile extends LitElement {
  readonly icons = new IconFollower(this);

  static override properties = {
    hass: { attribute: false },
    tile: { attribute: false },
    commands: { attribute: false },
    pending: { attribute: false },
    localize: { attribute: false },
    target: { attribute: false },
    rooms: { attribute: false },
    room: { attribute: false },
    readonly: { attribute: false },
    inner: { attribute: false },
    scrolls: { type: Boolean, reflect: true },
    drag: { state: true },
    pressed: { state: true },
    poked: { state: true },
    picked: { state: true },
  };

  static override styles = css`
    ${tileStyles}${energyStyles}
  `;

  declare hass?: Hass;

  declare tile?: Tile;

  declare commands?: Sender;

  declare pending?: Pending | undefined;

  declare localize?: Localize | undefined;

  /** For a tile of a room: the screen of that room. */
  declare target?: Screen | undefined;

  declare rooms?: Rooms | undefined;

  /** The name of the room of its page, which its devices need not repeat. */
  declare room?: string | undefined;

  /**
   * Drawn and nothing more: no gesture is heard, no command is sent and no full screen is
   * asked for, whatever the tile is given (the editor draws the wall this way, FR-002).
   */
  declare readonly?: boolean;

  /** For a tile two cells tall whose rows stand apart: its height inside, 216 otherwise. */
  declare inner?: number | undefined;

  /**
   * In a view that scrolls (« Maison »): a finger that moves scrolls, and a wide tile has no
   * button to brush against (FR-023).
   */
  declare scrolls?: boolean;

  declare private drag: number | undefined;

  declare private pressed: boolean;

  declare private poked: boolean;

  /** The setpoint of two that « less » and « more » move. */
  declare private picked: number | undefined;

  private level: number | undefined;

  private gauge: Spring | undefined;

  /** Draws the tile every second while its figure counts time. */
  private counter: ReturnType<typeof setInterval> | undefined;

  private unwatchFont: (() => void) | undefined;

  /** Fits the figures again: the tile has changed its width. */
  refit() {
    if (this.hasUpdated) fitFigures(this.renderRoot, true);
  }

  protected override shouldUpdate(changed: PropertyValues) {
    if (!changed.has('hass') || changed.size > 1) return true;
    const before = changed.get('hass') as Hass | undefined;
    if (this.tile?.kind === 'energy') {
      const energy = this.hass && energyOf(this.hass, () => this.requestUpdate());
      const moved = (id: string) => before?.states?.[id] !== this.hass?.states?.[id];
      return (
        !before || before.language !== this.hass?.language || !energy || liveIds(energy).some(moved)
      );
    }
    // A room reads lights that are not its own.
    if (this.tile?.kind !== 'entity') return true;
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

  override connectedCallback() {
    super.connectedCallback();
    // Back in the page after having left it: the buttons are still there.
    if (this.hasUpdated) this.listenToTouch();
    // A font that arrives later changes the width of every text.
    this.unwatchFont = onFontLoaded(this.ownerDocument, () => {
      if (this.hasUpdated) fitFigures(this.renderRoot, true);
    });
  }

  override disconnectedCallback() {
    this.unwatchFont?.();
    this.unwatchFont = undefined;
    this.gauge?.stop();
    clearInterval(this.counter);
    this.counter = undefined;
    this.stopListening();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues) {
    if (changed.has('readonly') && this.hasUpdated) {
      if (this.readonly) this.stopListening();
      else this.listenToTouch();
    }
    // Taken out of the page and drawn once more: no interval to start for nobody.
    if (!this.isConnected) return;
    // The statistics of the day are asked again now and then, though nothing changes.
    const slow = this.tile?.kind === 'energy';
    const ticking = slow || (!!this.tile && this.shown().view.ticking === true);
    if (ticking && !this.counter) {
      this.counter = setInterval(() => this.requestUpdate(), slow ? 5 * 60_000 : 1000);
    } else if (!ticking && this.counter) {
      clearInterval(this.counter);
      this.counter = undefined;
    }
    fitFigures(this.renderRoot);
  }

  protected override firstUpdated() {
    this.listenToTouch();
  }

  private stoppers: Array<() => void> = [];

  private listenToTouch() {
    if (this.readonly || this.stoppers.length > 0) return;
    const main = this.renderRoot.querySelector<HTMLElement>('.main');
    const circle = this.renderRoot.querySelector<HTMLElement>('.hit');
    if (!main || !circle) return;
    this.stoppers = [
      listen(main, () => ({
        tap: () => this.act(this.shown().view.tap),
        hold: () => this.hold(this.shown().view.tap),
        press: (pressed) => (this.pressed = pressed),
        ...this.dragging(),
      })),
      listen(circle, () => ({
        tap: () => this.act(this.shown().view.circle),
        hold: () => this.hold(this.shown().view.circle),
        press: (pressed) => (this.poked = pressed),
      })),
    ];
  }

  private stopListening() {
    this.stoppers.forEach((stop) => stop());
    this.stoppers = [];
    // A finger that was down will not be heard lifting: nothing stays pressed.
    this.pressed = false;
    this.poked = false;
  }

  protected override render() {
    if (!this.tile) return nothing;
    if (this.tile.kind === 'energy') return this.hass ? this.renderEnergy() : nothing;
    const shown = this.shown();
    const { name, word, view } = shown;
    const shape = this.shape();
    if (shape && view.lights) view.active = true;
    // Without a gauge, a state is written whether on or off.
    const written = !!view.written && !shape;
    const switched = view.circle && !(view.noSwitch && shape === 'large');
    // On is what colours the circle; an action is never on.
    const on = view.active && !view.go;
    const off = !on && !view.go && !view.reading && !shown.unavailable;
    // A lit tile is filled with the colour. A gauge stays neutral above its fill, which says
    // how much.
    const lit = on && !view.unlit && !(shape && view.gauge);
    const moves = this.moves(view, shown);
    const dialled = !!shape && !!view.dial;
    // What the state line says: each shape has its own words.
    const line = !shape
      ? written
        ? (this.tile.size === 'medium' && view.wide) || view.note || word
        : word
      : (view.head ?? word);
    // What the word says must be seen: it waits, it failed, or something is wrong.
    const telling = !!this.pending?.status || shown.unavailable || !!view.alert;
    // Nothing is written twice: not a state that is the name itself, and not what the figure
    // of a medium tile says in large.
    const echoed =
      same(line.toLowerCase(), name.toLowerCase()) ||
      // The gauge of a number writes its value large already.
      (!!shape && !!view.lights) ||
      (this.tile.size === 'medium' &&
        !view.keys &&
        !!view.figure &&
        !!(view.active || view.reading) &&
        same(bare(word), bare(`${view.figure.value}${view.figure.unit}`)));
    const figure = view.gauge && this.drag !== undefined ? view.gauge.figure(this.drag) : undefined;
    const spoken = [
      name,
      view.wide ?? word,
      view.active &&
        !view.lights &&
        view.figure &&
        !view.wide?.endsWith(view.figure.value) &&
        `${view.figure.value} ${view.figure.unit}`.trim(),
    ];
    // A tile two cells tall is drawn at the height of the mockups unless the page stretches it.
    const stretched = !!shape && this.inner !== undefined && this.inner !== HEIGHT;
    const classes = [
      'tile',
      this.tile.size,
      moves.length > 0 ? `moves moves-${moves.length}` : '',
      telling ? 'telling' : '',
      shown.unavailable ? 'unavailable' : '',
      lit ? 'lit' : '',
      off ? 'off' : '',
      view.chevron ? 'nav' : '',
      view.plain ? 'plain' : '',
      view.alert ? 'alert' : '',
      (view.quiet && !written) || echoed ? 'quiet' : '',
      this.pressed ? 'pressed' : '',
      this.poked ? 'poked' : '',
    ]
      .join(' ')
      .concat(
        written ? ' written' : '',
        moves.length > 0 && view.keys ? ' keys' : '',
        moves.length > 0 && shape === 'large' && !dialled ? ' low' : '',
        dialled ? ' dialled' : '',
        this.asking(shown) ? ' asks' : view.beside && this.tile.size === 'medium' ? ' beside' : '',
        view.bold && this.tile.size === 'medium' ? ' bold' : '',
        view.scene && shape ? ' scenic' : '',
        view.danger ? ' danger' : '',
        view.sky ? ' sky' : '',
        view.dim ? ' dim' : '',
      );
    const style = [
      stretched ? `--inner:${this.inner}px` : '',
      view.tint && view.active && (shape || !view.tintGauge) ? tinted(view.tint) : '',
    ]
      .filter(Boolean)
      .join(';');
    return html`<div class=${classes} style=${style || nothing}>
      ${shape ? this.renderGauged(shown, figure, shape, line) : this.renderFlat(shown, line)}
      ${
        this.readonly
          ? nothing
          : html`<button
                type="button"
                class="main"
                aria-label=${spoken.filter(Boolean).join(', ')}
                aria-pressed=${typeof view.tap === 'object' && !view.action ? String(view.active) : nothing}
              ></button>
              <button
                type="button"
                class=${switched ? 'hit' : 'hit none'}
                aria-label=${`${name}: ${view.action?.label ?? this.text(view.active ? 'wall_turn_off' : 'wall_turn_on')}`}
              ></button>`
      }
      ${this.renderMoves(name, moves)} ${this.renderEnds(view, shape)}
    </div>`;
  }

  /** A wide tile whose risky way is pushed: its words stand at the top right. */
  private asking({ view, unavailable }: Shown) {
    return this.tile!.size === 'medium' && !!view.ask && !unavailable;
  }

  /** A tile two cells tall has a gauge: the large one, or the narrow tall one. */
  private shape(): Gauged | undefined {
    const size = this.tile?.size;
    return size === 'large' || size === 'tall' ? size : undefined;
  }

  /** The round buttons of a wide tile, where nothing scrolls under the finger. */
  private moves(view: View, shown: Shown): Button[] {
    const { size } = this.tile!;
    if (this.scrolls || shown.unavailable) return [];
    if (size === 'large' && view.dial) return this.steps(view);
    if (size === 'large') return view.low ?? [];
    return size === 'medium' ? (view.buttons ?? []) : [];
  }

  private steps({ dial }: View): Button[] {
    const end = dial!.ends[this.picked ?? 0] ?? dial!.ends[0]!;
    if (!end.less && !end.more) return [];
    return [
      { label: this.text('wall_lower'), icon: 'ui-minus', command: end.less },
      { label: this.text('wall_raise'), icon: 'ui-plus', command: end.more },
    ];
  }

  // The two setpoints are touched to say which one the buttons move.
  private renderEnds({ dial }: View, shape: Gauged | undefined) {
    if (this.readonly || shape !== 'large' || !dial || dial.ends.length < 2) return nothing;
    return html`<span class="ends"
      >${dial.ends.map(
        (end, index) =>
          html`<button
            type="button"
            aria-label=${end.text}
            aria-pressed=${String(index === (this.picked ?? 0))}
            ${touch(() => ({ tap: () => (this.picked = index) }))}
          ></button>`,
      )}</span
    >`;
  }

  private renderMoves(name: string, moves: Button[]) {
    if (moves.length === 0) return nothing;
    const drawn = (move: Button) =>
      html`<span class="ring"
        >${move.text ?? html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(move.icon))}</svg>`}</span
      >`;
    return html`<span class="buttons" aria-hidden=${this.readonly ? 'true' : nothing}>
      ${moves.map((move, at) =>
        this.readonly
          ? html`<span class="move">${drawn(move)}</span>`
          : html`<button
              type="button"
              class="move"
              aria-label=${`${name}: ${move.label}`}
              aria-disabled=${move.command ? nothing : 'true'}
              ${touch(() => ({
                tap: () => this.press(at),
                hold: () => this.hold(this.shown().view.tap),
              }))}
            >
              ${drawn(move)}
            </button>`,
      )}
    </span>`;
  }

  // Read again when pressed: the next step of a setpoint follows the last one asked for.
  private press(at: number) {
    const { view } = this.shown();
    const large = view.dial ? this.steps(view) : view.low;
    this.act((this.shape() ? large : view.buttons)?.[at]?.command);
  }

  private renderFlat(shown: Shown, line: string) {
    const { name, view } = shown;
    const medium = this.tile!.size === 'medium';
    const on = medium && (view.active || view.reading);
    // Keys, a switch or a ring take the top right of a wide tile, in the place of the figure.
    const figure =
      view.figure && (view.shows ? !(medium && view.keys) : on && !view.keys)
        ? this.renderFigure(view.figure)
        : '';
    // Under keys, a figure that still has to be read stands at the bottom right.
    const foot =
      medium && view.keys && view.shows && !view.wide && view.figure
        ? this.renderFigure(view.figure)
        : medium && view.cue
          ? html`<span class="cue">${view.cue}</span>`
          : undefined;
    const label = html`<span class="label"
      ><span class="name">${name}</span><span class="word">${line}</span></span
    >`;
    const asking = this.asking(shown);
    if (medium && view.beside && !asking) return this.renderBeside(shown, label);
    return html`<div class="face" aria-hidden="true">
      <span class="top">
        ${this.renderCircle(shown)} ${figure}
        ${medium && view.toggle ? html`<span class=${view.active ? 'flip on' : 'flip'}></span>` : ''}
        ${medium && view.busy ? html`<span class="ring-busy"></span>` : ''}
        ${view.dot ? html`<span class="rec"></span>` : ''}
        ${
          asking
            ? html`<span class="ask"
                ><span>${view.ask}</span
                ><svg viewBox="0 0 24 24">${unsafeSVG(iconBody('ui-up'))}</svg></span
              >`
            : ''
        }
        ${!medium && view.badge ? html`<span class="badge">${view.badge}</span>` : ''}
      </span>
      ${foot ? html`<span class="foot">${label}${foot}</span>` : label}
      ${view.chevron && !asking ? this.renderChevron() : ''}
    </div>`;
  }

  // Wide: the name beside the circle, and at the bottom the state, or a large word.
  private renderBeside(shown: Shown, label: unknown) {
    const { view, word } = shown;
    return html`<div class="face" aria-hidden="true">
      <span class="top">${this.renderCircle(shown)}${label}</span>
      ${
        view.bold
          ? html`<span class="ask strong"
              >${view.over ? html`<span class="over">${view.over}</span>` : ''}${word}</span
            >`
          : ''
      }
    </div>`;
  }

  // A shutter, a garage: their picture in the place of the fill, and its edge to hold.
  private renderScene(
    shown: Shown,
    dragged: Figure | undefined,
    shape: Gauged,
    line: string,
    scene: Scene,
  ) {
    const { name, view } = shown;
    const framed = ['garage', 'gate', 'door'].indexOf(scene.kind) >= 0;
    const value = view.gauge ? this.gaugeValue(view) : undefined;
    const closed = value === undefined ? scene.closed : scene.kind === 'awning' ? value : 1 - value;
    const figure = dragged ?? view.figure;
    const written = figure ? this.renderFigure(figure) : '';
    // Over the sky, the name needs a ground of its own.
    const bare = !framed && closed < 0.35;
    const label = html`<span class="label"
      ><span class="name">${name}</span><span class="word">${line}</span></span
    >`;
    return html`<div class="face" aria-hidden="true">
      <span class=${framed ? 'window framed' : 'window'}>${sceneOf({ ...scene, closed })}</span>
      <span class=${bare ? 'head bare' : 'head'}
        >${this.renderCircle(shown)}${shape === 'large' || framed ? label : ''}</span
      >
      ${
        shape === 'tall' && !framed
          ? html`<span class="tag">${label}${written}</span>`
          : html`<span class=${framed ? 'count framed' : 'count'}
              >${written || (framed ? html`<span class="state">${line}</span>` : '')}</span
            >`
      }
      ${view.chevron ? this.renderChevron() : ''}
    </div>`;
  }

  private renderGauged(shown: Shown, dragged: Figure | undefined, shape: Gauged, line: string) {
    const { name, view } = shown;
    const { dial } = view;
    if (dial && shape === 'large') return this.renderDial(name, view, dragged);
    if (view.scene) return this.renderScene(shown, dragged, shape, line, view.scene);
    const gauge = dial ? undefined : view.gauge;
    const value = gauge ? this.gaugeValue(view) : 0;
    const lit = value > 0 && (view.active || this.drag !== undefined);
    const inner = this.inner ?? HEIGHT;
    const height = gauge ? Math.round(REST + course(inner, shape) * value) : 0;
    const figure = dragged ?? view.figure ?? gauge?.figure(gauge.value);
    // Buttons over the fill take the place of the figure, which is seen while dragged.
    const covered = shape === 'large' && !this.scrolls && !!view.low?.length && !dragged;
    const written = figure && !covered ? this.renderFigure(figure) : '';
    const layer = lit || (dial && view.active) ? 'layer' : 'layer off';
    const chevron = view.chevron ? this.renderChevron() : '';
    const circle = view.noSwitch && shape === 'large' ? '' : this.renderCircle(shown);
    // The figure is drawn twice, on the tile and on the fill, each in the ink that reads
    // there. The name is above the course of the fill: once is enough.
    return html`<div class="face" aria-hidden="true">
      <span class=${layer}>
        <span class="head">
          ${circle}
          <span class="label"
            ><span class="name">${name}</span><span class="word">${line}</span></span
          >
        </span>
        ${written}
      </span>
      ${
        gauge
          ? html`<span class=${lit ? 'fill lit' : 'fill'} style="height:${height}px">
                <span class="hatch"></span><span class=${layer}>${written}</span>
              </span>
              ${
                gauge.mark === undefined
                  ? ''
                  : html`<span
                      class="level"
                      style="bottom:${Math.round(REST + course(inner, shape) * gauge.mark)}px"
                    ></span>`
              }
              <span class="handle" style="bottom:${height - 15}px"></span>`
          : ''
      }
      ${chevron}
    </div>`;
  }

  // Dragged up or down as a gauge is; the name stands under the arc.
  private renderDial(name: string, view: View, dragged: Figure | undefined) {
    const drag = dragged && { at: this.drag!, text: dragged.value };
    return html`<div class="face" aria-hidden="true">
      ${dialFace(view.dial!, { ...(drag ? { drag } : {}), picked: this.picked ?? 0 })}
      <span class="name">${name}</span>
    </div>`;
  }

  private renderCircle({ icon, view }: Shown) {
    // An outline until the device is on: an action is never on.
    const on = view.active && !view.go;
    const look = `circle${on ? ' on' : ''}${view.spins ? ' spin' : ''}`;
    return html`<span class=${look}
      ><svg viewBox="0 0 24 24">${unsafeSVG(iconBody(icon))}</svg></span
    >`;
  }

  // The way to the risky side goes through a full screen: the chevron says so.
  private renderChevron() {
    return html`<span class="chevron" aria-hidden="true"
      ><svg viewBox="0 0 24 24">${unsafeSVG(iconBody('ui-chevron'))}</svg></span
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
    const text = this.text;
    if (tile.kind === 'energy') {
      const view: View = { ...NOTHING, tap: 'sheet', sheet: true };
      return { name: '', word: '', icon: '', unavailable: false, view };
    }
    if (tile.kind === 'screen') {
      return room({ hass: this.hass!, tile, rooms: this.rooms, target: this.target, text });
    }
    return shownDevice({
      hass: this.hass!,
      tile,
      commands: this.readonly ? NOTHING_ON_ITS_WAY : this.commands!,
      level: this.level,
      localize: this.localize,
      room: this.room,
    });
  }

  private energy() {
    return energyTile(this.hass!, this.tile!, this.text, () => this.requestUpdate());
  }

  private renderEnergy() {
    const { face, label, classes } = this.energy();
    const tile = this.tile!;
    const stretched = tile.size === 'tall' && this.inner !== undefined && this.inner !== HEIGHT;
    return html`<div
      class=${`tile ${tile.size} ${classes}${this.pressed ? ' pressed' : ''}`}
      style=${stretched ? `--inner:${this.inner}px` : nothing}
    >
      ${face}
      ${
        this.readonly
          ? nothing
          : html`<button type="button" class="main" aria-label=${label}></button>
              <button type="button" class="hit none" aria-hidden="true" tabindex="-1"></button>`
      }
    </div>`;
  }

  private act(command: View['tap']) {
    if (this.readonly) return;
    if (command === 'sheet') this.open();
    else if (command === 'visit') this.visit();
    else if (command) this.commands!.send(this.hass!, command);
  }

  private hold(command: View['tap']) {
    if (this.readonly) return;
    if (this.shown().view.sheet) this.open();
    else this.act(command);
  }

  private open() {
    this.dispatchEvent(new CustomEvent('zellige-open', { bubbles: true }));
  }

  private visit() {
    const id = this.tile?.screen_id;
    if (id) this.dispatchEvent(new CustomEvent('zellige-visit', { detail: id, bubbles: true }));
  }

  private dragging() {
    const shape = this.tile ? this.shape() : undefined;
    const gauge = shape ? this.shown().view.gauge : undefined;
    // A closed garage or valve on a tall tile: nothing moves, a tap asks on the full screen.
    if (!shape || !gauge || (gauge.pushOnly && shape === 'tall')) return {};
    // A tall tile of a heating shows no gauge to move.
    if (shape === 'tall' && this.shown().view.dial) return {};
    // It moves from where it stands, not to where the finger is.
    const from = gauge.value;
    const height = () => this.inner ?? HEIGHT;
    return {
      drag: {
        move: (by: number) => (this.drag = climb(from, by, height(), shape)),
        end: (by: number) => {
          const value = climb(from, by, height(), shape);
          // A gauge that has not moved asks nothing of the device.
          if (value !== from) this.act(this.shown().view.gauge?.set(value));
          this.drag = undefined;
        },
        cancel: () => (this.drag = undefined),
      },
    };
  }

  private readonly text = sayer(() => this.localize);
}

if (!customElements.get('zellige-tile')) {
  customElements.define('zellige-tile', ZelligeTile);
}
