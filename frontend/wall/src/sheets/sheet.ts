// The full screen of a tile (FR-006): it grows out of the tile and goes back
// into it. A device with settings or measures has more pages, turned sideways.
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { domainOf } from '@zellige/shared/domains';
import { energyOf } from '@zellige/shared/energy/data';
import type { Hass, HassState, Localize } from '@zellige/shared/hass';
import { iconBody } from '@zellige/shared/icons';
import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { EnergyView, Rooms, Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import { getDevice, type Player, type Sibling } from '@zellige/shared/websocket/device-get';

import type { Command, Commands, Pending } from '../commands';
import { dialFace } from '@zellige/shared/draw/dial';
import { sceneOf } from '@zellige/shared/draw/scene';
import { Spring } from '@zellige/shared/draw/motion';
import { roomName, type Scope } from '@zellige/shared/draw/rooms';
import { type Shown, shownDevice } from '@zellige/shared/draw/shown';
import { percent } from '@zellige/shared/draw/templates/light';
import { flip } from '@zellige/shared/draw/templates/switch';
import { tinted } from '@zellige/shared/draw/tile';
import type {
  Bar,
  Choice,
  Controls,
  Gauge,
  Group,
  LampTab,
  Picture,
  Push,
  Reading,
  Stage,
  Stepper,
} from '@zellige/shared/draw/templates/types';
import { swipe } from '../pager';
import { touch } from '../touch';
import { panelFor, sheetFor } from '.';
import type { PanelHost } from './panel';
import type { ZelligeKeypad } from './keypad';
import { type Held, type LampHost, lampPanel, segmentsPage } from './lamp';
import { plugPage, socketsOf, socketsOn } from './plug';
import {
  choicesPage,
  devicePages,
  type Entry,
  type Host,
  infoPage,
  type Page,
  settingsPage,
} from './pages';
import { loaderFor } from './remote';
import { helperStyles } from './helper-styles';
import { sheetStyles } from './styles';
import './bar';
import { arcsOf, Turning } from '../energy/geometry';
import type { EnergyState } from '../energy/pages';
import { energyScreen } from '../energy/screen';
import { energyScreenStyles } from '../energy/styles';
import './keypad';
import './push';

/** Where the tile stands, in the measures of the full screen. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

/** On a page bigger than the full screen: the page, whose top left stands `x`, `y` before it. */
export interface Around {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The corners of the full screen at rest, when the page shows around it. */
const CARD = 28;

const PAGE = 480;

/** From this point of the opening, the content takes touches. */
const READY = 0.95;

// The inner height of the gauge, and what stays filled at zero to hold the
// handle (FR-008).
const HEIGHT = 384;
const REST = 44;

const within = (value: number) => Math.min(1, Math.max(0, value));

const climb = (from: number, by: number, height = HEIGHT) =>
  within(from + (by * height) / (height - REST));

/** The gauge that stands beside its figure, in the column of the heat and the air. */
const SHORT = 290;

/** The gauge of the volume of a player, above its mute. */
const UPRIGHT = 296;

const percentFigure = (part: number) => ({ value: String(Math.round(part * 100)), unit: '%' });

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

// « Chauffage/Climatisation » goes to the next line after its slash, never within a word.
const breakable = (label: string) =>
  label.split('/').map((part, at) => (at ? html`/<wbr />${part}` : part));

export class ZelligeSheet extends LitElement {
  readonly icons = new IconFollower(this);

  static override properties = {
    hass: { attribute: false },
    tile: { attribute: false },
    commands: { attribute: false },
    pending: { attribute: false },
    localize: { attribute: false },
    from: { attribute: false },
    around: {
      attribute: false,
      // A holder works it out anew at each drawing: only a change of place counts.
      hasChanged: (next?: Around, before?: Around) =>
        next?.x !== before?.x ||
        next?.y !== before?.y ||
        next?.width !== before?.width ||
        next?.height !== before?.height,
    },
    rooms: { attribute: false },
    view: { attribute: false },
    energy: { state: true },
    scope: { attribute: false },
    revision: { attribute: false },
    drag: { state: true },
    unfolded: { state: true },
    choosing: { state: true },
    picked: { state: true },
    tab: { state: true },
    segment: { state: true },
    held: { state: true },
    tone: { state: true },
    duration: { state: true },
    volume: { state: true },
  };

  static override styles = css`
    ${sheetStyles}${helperStyles}${energyScreenStyles}
  `;

  declare hass?: Hass;

  declare tile?: Tile;

  declare commands?: Commands;

  declare pending?: Pending | undefined;

  declare localize?: Localize | undefined;

  declare from?: Frame;

  declare around?: Around | undefined;

  declare rooms?: Rooms | undefined;

  /** How the energy is shown now, chosen for the installation. */
  declare view?: EnergyView | undefined;

  /** Where the finger is in the pages of the energy. */
  declare private energy: EnergyState | undefined;

  private readonly turning = new Turning(() => this.requestUpdate());

  /** The energy opens on the page that its tile asks for, once. */
  private landed = false;

  declare scope?: Scope | undefined;

  declare private drag: number | undefined;

  /** The title of the folded group that is shown in the place of the others. */
  declare private unfolded: string | undefined;

  /** The setting whose choices are shown over its page. */
  declare private choosing: string | undefined;

  /** The rooms picked for a vacuum, in order. */
  declare private picked: string[] | undefined;

  /** The players a speaker can play with. */
  private players: Player[] = [];

  /** The tab of a light that was asked for; the one of its state otherwise. */
  declare private tab: LampTab | undefined;

  /** The segment of a strip in front. */
  declare private segment: number | undefined;

  /** The column of one lamp that a finger is on. */
  declare private held: Held | undefined;

  /** What a siren is to sound, chosen before the push; nothing keeps its own. */
  declare private tone: string | number | undefined;

  declare private duration: number | undefined;

  declare private volume: number | undefined;

  /** Goes up with the commands: those of the settings are not of the tile's entity. */
  declare revision?: number;

  /** The other entities of the device, and whose they are. */
  private siblings: Sibling[] = [];

  private siblingsOf: string | undefined;

  /** The page in front, and how many there are. */
  private page = 0;

  private pages = 1;

  /** Where the pages stand, in pages. */
  private readonly slide = new Spring(0, () => this.requestUpdate(), 0.34, 1);

  private unswipe: (() => void) | undefined;

  /** The lists that were already brought to their choice in force. */
  private readonly placed = new WeakMap<Element, string>();

  private level: number | undefined;

  private gauge: Spring | undefined;

  /** From 0, in the tile, to 1, on the whole page. */
  private morph = new Spring(0, () => this.paint(), 0.46, 0.76, 0.001);

  private closing = false;

  /** What the device was asked for: nothing yet, or null when it did not answer. */
  private data: unknown;

  private loadedFor: HassState | undefined;

  private loading = 0;

  /** A picture asked again now and then, such as a camera: the timer of that. */
  private refresher: ReturnType<typeof setInterval> | undefined;

  private refreshing = 0;

  private refreshEvery = 0;

  /** A timer that runs counts down on the full screen too: drawn again every second. */
  private counter: ReturnType<typeof setInterval> | undefined;

  private ticking = false;

  /** In a dashboard card: the window is not the wall's, which hears Escape on itself. */
  declare local?: boolean;

  // One level down, Escape goes back up first.
  private readonly escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    if (this.energy?.device) this.energy = { devices: true };
    else if (this.energy?.devices) this.energy = {};
    else if (this.choosing) this.choosing = undefined;
    else if (this.unfolded) this.unfolded = undefined;
    else this.close();
  };

  override connectedCallback() {
    super.connectedCallback();
    if (!this.local) window.addEventListener('keydown', this.escape);
  }

  override disconnectedCallback() {
    window.removeEventListener('keydown', this.escape);
    this.refresh(0);
    this.tick(false);
    this.gauge?.stop();
    this.morph.stop();
    this.slide.stop();
    this.turning.stop();
    this.unswipe?.();
    this.unswipe = undefined;
    super.disconnectedCallback();
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    // No overshoot on the way back: the tile does not bounce.
    this.morph.stop();
    this.morph = new Spring(this.morph.value, () => this.paint(), 0.34, 1, 0.001);
    this.morph.to(0);
    this.paint();
  }

  protected override shouldUpdate(changed: PropertyValues) {
    if (!changed.has('hass') || changed.size > 1) return true;
    const before = changed.get('hass') as Hass | undefined;
    // Many sensors are read, and which is not told by the tile.
    if (this.tile?.kind === 'energy') return true;
    const id = this.tile?.entity_id;
    // The lamps of a group are read too.
    const attributes = this.hass?.states?.[id ?? '']?.attributes;
    const members = (attributes?.entity_id ?? attributes?.group_members ?? []) as string[];
    return (
      !before ||
      (!!id && before.states?.[id] !== this.hass?.states?.[id]) ||
      this.siblings.some(
        ({ entity_id }) => before.states?.[entity_id] !== this.hass?.states?.[entity_id],
      ) ||
      (Array.isArray(members) &&
        members.some((one) => before.states?.[one] !== this.hass?.states?.[one])) ||
      before.formatEntityState !== this.hass?.formatEntityState ||
      before.language !== this.hass?.language
    );
  }

  /** The keyboard was on the button that unfolds or folds, which is about to go. */
  private moving = false;

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('unfolded') || changed.has('choosing')) {
      const focused = this.shadowRoot?.activeElement;
      this.moving = !!focused && (focused.matches('.more') || focused.matches('.back'));
    }
    const state = this.hass?.states?.[this.tile?.entity_id ?? ''];
    this.level = (state && percent(state)) || this.level;
    this.load(state);
    this.loadDevice(state);
  }

  // Asked once for the entity. A failure, such as Zellige reloading (B-18), is
  // asked again when the entity next changes; until then there is one page.
  private failed: HassState | undefined;

  private loadDevice(state: HassState | undefined, id = this.tile?.entity_id) {
    if (!id || !state || !this.hass?.callWS || this.siblingsOf === id || this.failed === state) {
      return;
    }
    this.siblingsOf = id;
    // Never those of the device looked at before, while the answer is on its way.
    this.siblings = [];
    this.players = [];
    getDevice(this.hass, id).then(
      ({ entities, players }) => {
        if (!this.isConnected || this.siblingsOf !== id) return;
        this.siblings = entities;
        this.players = players;
        this.requestUpdate();
      },
      () => {
        this.failed = state;
        this.siblingsOf = undefined;
      },
    );
  }

  // Asked again only when the state of the entity is a new one: a ticked item
  // or a new event changes it.
  private load(state: HassState | undefined) {
    const id = this.tile?.entity_id;
    const loader = id ? loaderFor(id) : undefined;
    if (!loader || !state || !this.hass || state === this.loadedFor) return;
    this.loadedFor = state;
    const mine = ++this.loading;
    const arrived = (data: unknown) => {
      // An answer that comes after the full screen has closed has nobody to draw for.
      if (mine !== this.loading || !this.isConnected) return;
      this.data = data;
      this.requestUpdate();
    };
    loader(this.hass, state).then(arrived, () => arrived(null));
  }

  private refresh(every: number) {
    if (every === this.refreshing) return;
    clearInterval(this.refresher);
    this.refresher = every > 0 ? setInterval(() => this.requestUpdate(), every) : undefined;
    this.refreshing = every;
  }

  protected override updated(changed: PropertyValues) {
    // Closed, and drawn once more by something late: no interval to start for nobody.
    if (!this.isConnected) return;
    if (this.moving) {
      this.moving = false;
      const next = this.unfolded || this.choosing ? 'header .back' : '.side .more';
      this.renderRoot.querySelector<HTMLElement>(next)?.focus();
    }
    // A page that changes size writes the styles again: the shape is put back where it is.
    if (changed.has('around')) this.paint();
    this.listenToSwipe();
    this.showChoice();
    this.refresh(this.refreshEvery);
    this.tick(this.ticking);
  }

  private listenToSwipe() {
    const body = this.renderRoot.querySelector<HTMLElement>('.body');
    if (this.unswipe || !body) return;
    this.unswipe = swipe(body, {
      enabled: () => this.pages > 1 && !this.unfolded && !this.choosing && !this.closing,
      count: () => this.pages,
      index: () => this.page,
      follow: (position) => {
        this.slide.jump(position);
        this.requestUpdate();
      },
      settle: (index) => {
        this.page = index;
        this.slide.to(index);
        this.requestUpdate();
      },
    });
  }

  // A list longer than its place opens on the choice in force (FR-015); after
  // that it stays where the finger left it.
  private showChoice() {
    for (const list of Array.from(this.renderRoot.querySelectorAll<HTMLElement>('[data-list]'))) {
      const key = list.dataset.list!;
      if (this.placed.get(list) === key) continue;
      this.placed.set(list, key);
      const item = list.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current="true"]');
      list.scrollTop = item
        ? Math.max(0, item.offsetTop - (list.clientHeight - item.offsetHeight) / 2)
        : 0;
    }
  }

  private tick(on: boolean) {
    if (on && !this.counter) {
      this.counter = setInterval(() => this.requestUpdate(), 1000);
    } else if (!on && this.counter) {
      clearInterval(this.counter);
      this.counter = undefined;
    }
  }

  protected override firstUpdated() {
    // In a card, the keyboard comes in, so that its keys reach the wall.
    if (this.local) {
      this.tabIndex = -1;
      this.focus({ preventScroll: true });
    }
    this.morph.to(1);
    this.paint();
  }

  private renderEnergy() {
    const state = this.energy ?? {};
    const screen = energyScreen({
      hass: this.hass!,
      text: this.text,
      what: this.tile!.what!,
      view: this.view ?? 'a',
      state,
      set: (patch) => (this.energy = { ...state, ...patch }),
      changed: () => this.requestUpdate(),
      arcsTo: (flows) => this.turning.to(arcsOf(flows)),
      siblings: (entityId) => {
        this.loadDevice(this.hass!.states?.[entityId], entityId);
        return this.siblingsOf === entityId ? this.siblings : [];
      },
      toggle: (entityId) =>
        this.send(flip(entityId, 'switch', this.hass!.states?.[entityId]?.state !== 'on')),
    });
    // The figures of the day are asked again now and then, though nothing changes.
    this.ticking = true;
    this.pages = screen.pages.length;
    if (!this.landed && energyOf(this.hass!, () => this.requestUpdate())) {
      this.landed = true;
      this.page = screen.first;
      this.slide.jump(this.page);
    }
    if (this.page >= this.pages) this.slide.jump((this.page = this.pages - 1));
    const front = screen.pages[this.page]!;
    return this.shell(
      {
        label: front.title,
        lead: screen.back ? this.renderBack(screen.back) : this.renderClose(),
        title: front.title,
        subtitle: front.subtitle,
        actions: screen.action ?? nothing,
        classes: ' nrg-sheet',
        dots: this.pages > 1,
      },
      screen.pages.map((one) => one.body),
    );
  }

  /** A page out of sight takes no touch and no focus. */
  private sheetPage(index: number) {
    return this.pages > 1 && Math.abs(index - this.slide.value) >= 0.999
      ? 'visibility:hidden'
      : nothing;
  }

  private shell(
    head: {
      label: string;
      lead: unknown;
      title: string;
      subtitle: string;
      actions: unknown;
      classes: string;
      fill?: string;
      dots: boolean;
    },
    bodies: unknown[],
  ) {
    const { around } = this;
    // The shape takes the whole page, so that it can start in a tile that stands around the
    // full screen; its content stays in the square of the full screen.
    const stage = around
      ? `left:${-around.x}px;top:${-around.y}px;right:auto;bottom:auto;width:${around.width}px;height:${around.height}px`
      : nothing;
    const square = around
      ? `left:${around.x}px;top:${around.y}px;right:auto;bottom:auto;width:${PAGE}px;height:${PAGE}px`
      : nothing;
    return html`${around ? html`<div class="veil" style=${stage}></div>` : nothing}
      <div
        class=${`sheet${head.classes}`}
        role="dialog"
        aria-label=${head.label}
        style=${[stage === nothing ? '' : stage, head.fill ?? ''].filter(Boolean).join(';') || nothing}
      >
        <div class="backdrop" style=${square}></div>
        <div class="content" style=${square}>
          <header>
            ${head.lead}
            <div class="titles">
              <h1>${head.title}</h1>
              ${head.subtitle ? html`<span class="state">${head.subtitle}</span>` : nothing}
            </div>
            ${head.actions}
          </header>
          <div class=${this.pages > 1 ? 'body paged' : 'body'}>
            <div
              class="track"
              style=${this.pages > 1 ? `transform:translateX(${-100 * this.slide.value}%)` : nothing}
            >
              ${bodies.map(
                (body, index) =>
                  html`<div class="sheet-page" style=${this.sheetPage(index)}>${body}</div>`,
              )}
            </div>
          </div>
          ${
            head.dots
              ? html`<div class="page-dots" aria-hidden="true">
                  ${Array.from(
                    { length: this.pages },
                    (_, index) => html`<span class=${index === this.page ? 'on' : ''}></span>`,
                  )}
                </div>`
              : nothing
          }
        </div>
      </div>`;
  }

  protected override render() {
    if (this.tile?.kind === 'energy') return this.hass ? this.renderEnergy() : nothing;
    if (!this.tile?.entity_id) return nothing;
    const shown = this.shown();
    const { name, view, context } = shown;
    const domain = context?.entityId.split('.')[0];
    const { gauge } = view;
    const panel = domain ? panelFor(domain)?.(this.panelHost(shown)) : undefined;
    const controls: Controls = context && !panel ? sheetFor(domain!)(context) : { groups: [] };
    this.refreshEvery = panel?.refresh ?? controls.picture?.refresh ?? 0;
    this.ticking = view.ticking === true || panel?.ticking === true;
    const { lamp, plug } = controls;
    // The tab asked for, as long as the lamp still offers it.
    const tab = lamp?.tabs.some(({ key }) => key === this.tab) ? this.tab : lamp?.first;
    const side =
      controls.groups.length > 0 || controls.reading !== undefined || controls.help !== undefined;
    const ways =
      panel ||
      gauge ||
      side ||
      controls.stage ||
      controls.modes ||
      controls.push ||
      controls.keypad ||
      controls.picture ||
      controls.top ||
      lamp ||
      plug;
    const power = panel
      ? panel.power
      : typeof view.circle === 'object' && !view.noSwitch && !controls.noPower;
    // A folded group that was asked for is a level of its own: it gives the screen its title.
    const level = controls.groups.find((group) => group.folded && group.title === this.unfolded);
    // Names to choose from need the width: the gauge stands narrow beside them.
    const grid = level?.grid ?? controls.groups.some((group) => group.grid && !group.folded);
    // With nothing but a switch, the switch takes the page.
    const bare = !ways && power;
    // Grown out of a filled tile, the shape starts in its colour.
    const filled = view.active && !view.go && !view.unlit && !(this.tile.size === 'large' && gauge);
    const others = devicePages(this.hass!, this.siblings);
    const segments = lamp
      ? this.siblings
          .filter(({ entity_id, group }) => group === 'segment' && this.hass!.states?.[entity_id])
          .map(({ entity_id }) => entity_id)
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      : [];
    // The segments of a strip stand before its settings and its measures.
    const before = segments.length ? 2 : 1;
    this.pages = before + others.length;
    if (this.page >= this.pages) this.slide.jump((this.page = this.pages - 1));
    const turned: Page | undefined = others[this.page - before];
    const onSegments = segments.length > 0 && this.page === 1;
    const segment = Math.min(this.segment ?? 0, segments.length - 1);
    const deeper = panel?.level;
    // The choices of a setting, over its page.
    const chosen: Entry | undefined = turned?.entries.find((entry) => entry.id === this.choosing);
    const host: Host = {
      hass: this.hass!,
      commands: this.commands!,
      text: this.text,
      send: (command) => this.send(command),
      pick: (id) => (this.choosing = id),
    };
    const lampHost: LampHost = {
      ...host,
      held: this.held,
      hold: (held) => (this.held = held),
      room: this.scope?.kind === 'room' ? roomName(this.rooms, this.scope.area) : undefined,
    };
    const entityId = this.tile.entity_id;
    const sockets = plug ? socketsOf(host, this.siblings) : [];
    // While a command waits or has failed, the word says so.
    const own = () => {
      if (this.commands?.pending(entityId)?.status) return shown.word;
      if (lamp) return lamp.subtitle(tab);
      if (sockets.length) {
        const count = socketsOn(host, entityId, this.siblings);
        return count === 0
          ? this.text('wall_sockets_none')
          : this.text(count === 1 ? 'wall_sockets_one' : 'wall_sockets_many', { count });
      }
      if (plug && !shown.unavailable) {
        const outlet = this.hass!.states?.[entityId]?.attributes.device_class === 'outlet';
        return this.text(outlet ? 'wall_plug' : 'wall_switch');
      }
      if (shown.unavailable) return shown.word;
      return panel?.subtitle ?? controls.subtitle ?? shown.word;
    };
    const subtitle =
      level || deeper || chosen || (controls.triggered && !turned)
        ? name
        : turned
          ? this.text(turned.key === 'settings' ? 'wall_page_settings' : 'wall_page_info')
          : onSegments
            ? this.text('wall_segment', { number: segment + 1 })
            : own();
    // The colour of the lamp fills the gauge, and the shape that grows out of its tile.
    const tint = view.tint && view.active ? tinted(view.tint) : '';
    return this.shell(
      {
        label: name,
        lead: level || deeper || chosen ? this.renderBack() : this.renderClose(),
        title:
          level?.title ??
          deeper?.title ??
          chosen?.name ??
          ((controls.triggered ? shown.word : (!turned && panel?.title) || name) as string),
        subtitle: subtitle ?? '',
        actions: html`${panel && !deeper && !turned ? (panel.actions ?? nothing) : nothing}
        ${
          power && !bare && !plug && (panel || !view.action) && !level && !deeper && !turned
            ? this.renderPower(shown, 'round')
            : nothing
        }`,
        classes: `${filled ? ' filled' : ''}${controls.triggered ? ' triggered' : ''}`,
        fill: filled ? tint : '',
        dots: this.pages > 1 && !level && !deeper && !chosen,
      },
      [
        html`${
          panel
            ? (deeper?.body ?? panel.body)
            : plug && !shown.unavailable
              ? plugPage(host, { id: entityId, name, icon: shown.icon }, this.siblings)
              : controls.top
                ? this.renderStack(shown, controls)
                : lamp
                  ? html`${
                      gauge && tab !== 'lamps'
                        ? this.renderGauge(
                            shown,
                            gauge,
                            lamp.tabs.length ? 'lamp narrow' : 'lamp solo',
                            tint,
                          )
                        : nothing
                    }${
                      lamp.tabs.length
                        ? lampPanel(lampHost, lamp, tab, entityId, (next) => (this.tab = next))
                        : nothing
                    }`
                  : controls.keypad
                    ? this.renderKeypad(controls)
                    : controls.modes
                      ? this.renderModes(controls)
                      : controls.stage
                        ? this.renderStage(shown, controls)
                        : controls.push
                          ? // The gauge to push stands against the right edge, whatever is beside it.
                            html`${side ? this.renderSide(controls) : this.renderMark(shown)}${this.renderPush(controls.push)}`
                          : html`${
                              gauge
                                ? this.renderGauge(
                                    shown,
                                    gauge,
                                    grid ? 'slim' : !side || controls.narrow === true ? 'wide' : '',
                                  )
                                : controls.picture
                                  ? this.renderPicture(controls.picture)
                                  : nothing
                            }${side ? this.renderSide(controls) : nothing}`
        }
        ${bare ? this.renderPower(shown, 'card power') : nothing}`,
        ...(segments.length
          ? [segmentsPage(lampHost, segments, segment, (index) => (this.segment = index))]
          : []),
        ...others.map(
          (other) =>
            html`${
              chosen && other === turned
                ? choicesPage(host, chosen)
                : other.key === 'settings'
                  ? settingsPage(host, other)
                  : infoPage(host, other)
            }`,
        ),
      ],
    );
  }

  /** What a family that draws its own full screen is given. */
  private panelHost(shown: Shown): PanelHost {
    const { entityId, state } = shown.context!;
    const { gauge } = shown.view;
    const domain = domainOf(entityId);
    return {
      hass: this.hass!,
      entityId,
      state,
      name: shown.name,
      data: this.data,
      draft: this.duration,
      setDraft: (value) => (this.duration = value),
      clearDone: () => void this.clearDone(entityId),
      text: this.text,
      send: (command) => this.send(command),
      level: this.unfolded,
      open: (level) => (this.unfolded = level),
      siblings: this.siblings,
      players: this.players,
      picked: this.picked ?? [],
      pick: (picked) => (this.picked = picked),
      rooms: this.rooms?.areas ?? [],
      area: shown.context!.area,
      cleans: shown.context!.cleans,
      gauge: () => {
        if (!gauge) return nothing;
        // The gauge of a number is filled with the colour, whatever its tile does.
        return domain === 'number' || domain === 'input_number'
          ? this.renderGauge({ ...shown, view: { ...shown.view, active: true } }, gauge, 'number')
          : this.renderGauge(shown, gauge, 'slim upright', '', UPRIGHT);
      },
      pill: (choice) => this.renderPill(choice),
    };
  }

  // The list says nothing new when ticked items go: it is asked again.
  private async clearDone(entityId: string) {
    await this.hass!.callService?.('todo', 'remove_completed_items', { entity_id: entityId });
    this.loadedFor = undefined;
    this.requestUpdate();
  }

  private renderPower({ name, view }: Shown, look: string) {
    const action = view.action?.label ?? this.text(view.active ? 'wall_turn_off' : 'wall_turn_on');
    return html`<button
      type="button"
      class=${view.active && !view.action ? `${look} on` : look}
      aria-label=${`${name}: ${action}`}
      aria-pressed=${view.action ? nothing : String(view.active)}
      ${touch(() => ({ tap: () => this.send(this.shown().view.circle) }))}
    >
      ${icon(view.action?.icon ?? 'power')}${
        look === 'card power' ? html`<span>${action}</span>` : nothing
      }
    </button>`;
  }

  private renderPush({ label, command }: Push, run?: () => void) {
    return html`<zellige-push
      label=${this.text('wall_push_to', { verb: label.toLocaleLowerCase(this.hass?.language) })}
      release=${this.text('wall_release')}
      @zellige-pushed=${() => (run ? run() : this.send(command))}
    ></zellige-push>`;
  }

  // The modes of an alarm, large, and the gauge to push when it can be set off.
  private renderModes({ modes, push }: Controls) {
    const big = modes!.length <= 2 && !push;
    return html`<div class=${big ? 'modes big' : 'modes'} role="group">
        ${modes!.map((choice) => this.renderPill(choice))}
      </div>
      ${push ? this.renderPush(push) : nothing}`;
  }

  // What opens, locks and sounds: the picture or a card, what moves it, and the gauges.
  private renderStage(shown: Shown, { stage, push, latch, siren }: Controls) {
    const { moves, bars, hint } = stage!;
    // With nothing else beside it, the moves stand in a column at the right.
    const column = moves.length > 0 && !push && !latch && !bars.length && !siren;
    return html`<div class=${bars.length ? 'stage barred' : 'stage'}>
        <div class="main-col">
          ${siren ? this.renderSiren(siren) : this.renderView(shown, stage!)}
          ${
            moves.length > 0 && !column
              ? html`<div class="moving under">
                  ${moves.map((choice) => this.renderWay(choice))}
                </div>`
              : hint
                ? html`<p class="hint">${hint}</p>`
                : nothing
          }
        </div>
        ${column ? html`<div class="moving column">${moves.map((c) => this.renderWay(c))}</div>` : nothing}
        ${bars.map((bar) => this.renderBar(bar))}
      </div>
      ${
        siren?.volume
          ? html`<div class="bar-col">
              <zellige-bar
                heading=${this.text('wall_volume')}
                .value=${this.volume}
                .step=${0.1}
                .figure=${percentFigure}
                empty=${this.text('wall_default')}
                @zellige-set=${(event: CustomEvent<number>) => (this.volume = event.detail)}
              ></zellige-bar>
            </div>`
          : nothing
      }
      ${push ? this.renderPush(push, siren ? () => this.sound(push) : undefined) : nothing}
      ${latch ? this.renderPush(latch) : nothing}`;
  }

  private renderView({ view }: Shown, stage: Stage) {
    const { scene, card, drag, figure } = stage;
    if (!scene) {
      return html`<div class=${card?.on ? 'view card on' : 'view card'} aria-hidden="true">
        ${icon(card!.icon)}${card?.note ? html`<span class="by">${card.note}</span>` : nothing}
      </div>`;
    }
    const { gauge } = view;
    const value = drag && gauge ? this.gaugeValue(gauge) : undefined;
    const closed = value === undefined ? scene.closed : scene.kind === 'awning' ? value : 1 - value;
    const written = drag && gauge && this.drag !== undefined ? gauge.figure(this.drag) : figure;
    return html`<div class="view">
      ${sceneOf({ ...scene, closed })}
      ${
        written
          ? html`<span class="shown" aria-hidden="true"
              >${written.value}${written.unit ? html`<small> ${written.unit}</small>` : nothing}</span
            >`
          : nothing
      }
      ${
        drag && gauge
          ? html`<div
              class="slide"
              role="slider"
              tabindex="0"
              aria-label=${gauge.label}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow=${Math.round(gauge.value * 100)}
              @keydown=${this.arrows}
              ${touch(() => this.dragging())}
            ></div>`
          : nothing
      }
    </div>`;
  }

  private renderWay(choice: Choice) {
    return html`<button
      type="button"
      class=${choice.selected ? 'way on' : 'way'}
      ${this.choose(choice)}
    >
      ${choice.icon ? icon(choice.icon) : nothing}<span>${choice.label}</span>
    </button>`;
  }

  private renderBar({ title, value, step, figure, set, foot }: Bar) {
    return html`<div class="bar-col">
      <zellige-bar
        heading=${title}
        .value=${value}
        .step=${step}
        .figure=${figure}
        empty=${this.text('wall_default')}
        @zellige-set=${(event: CustomEvent<number>) => this.send(set(event.detail))}
      ></zellige-bar>
      ${foot?.map((choice) => this.renderPill(choice))}
    </div>`;
  }

  private renderSiren({ tones, durations }: NonNullable<Controls['siren']>) {
    const option = (label: string, on: boolean, pick: () => void) =>
      html`<button
        type="button"
        class=${on ? 'pill on' : 'pill'}
        aria-pressed=${String(on)}
        ${touch(() => ({ tap: pick }))}
      >
        <span>${label}</span>
      </button>`;
    return html`<div class="options">
      ${
        tones.length
          ? html`<span class="over">${this.text('wall_tone')}</span>
              <div class="grid-of tones" data-list="tones">
                ${tones.map(({ value, label }) =>
                  option(label, this.tone === value, () => (this.tone = value)),
                )}
              </div>`
          : nothing
      }
      ${
        durations.length
          ? html`<span class="over">${this.text('wall_duration')}</span>
              <div class="grid-of">
                ${durations.map((seconds) =>
                  option(
                    `${seconds} s`,
                    this.duration === seconds,
                    () => (this.duration = seconds),
                  ),
                )}
              </div>`
          : nothing
      }
    </div>`;
  }

  // The tone, the duration and the volume go with the push, and only with it.
  private sound({ command }: Push) {
    const data = {
      ...(this.tone !== undefined ? { tone: this.tone } : {}),
      ...(this.duration !== undefined ? { duration: this.duration } : {}),
      ...(this.volume !== undefined ? { volume_level: Math.round(this.volume * 100) / 100 } : {}),
    };
    this.send({ ...command, data: { ...command.data, ...data } });
  }

  /** Alone, the gauge to push has the drawing of the device beside it. */
  private renderMark({ icon: symbol }: Shown) {
    return html`<div class="mark-card" aria-hidden="true">${icon(symbol)}</div>`;
  }

  private renderClose() {
    return html`<button
      type="button"
      class="round"
      aria-label=${this.text('wall_close')}
      ${touch(() => ({ tap: () => this.close() }))}
    >
      ${icon('ui-close')}
    </button>`;
  }

  // The code goes from the keypad to the call and nowhere else (FR-012).
  private renderKeypad(controls: Controls) {
    const keypad = controls.keypad!;
    const { enter } = keypad;
    const failed = this.commands?.pending(this.tile!.entity_id!)?.status === 'failed';
    return html`<zellige-keypad
      heading=${keypad.heading}
      hint=${keypad.hint}
      format=${keypad.format}
      .submit=${enter !== undefined}
      .refused=${failed}
      .labels=${{
        confirm: this.text('wall_confirm'),
        erase: this.text('wall_erase'),
        refused: this.text('wall_code_refused'),
      }}
      @zellige-code=${(event: CustomEvent<{ code: string }>) =>
        this.send(enter, { code: event.detail.code })}
      >${
        keypad.choices?.length
          ? html`<div class="modes keyed">${keypad.choices.map((c) => this.renderPill(c))}</div>`
          : nothing
      }</zellige-keypad
    >`;
  }

  private renderGaugeSteps() {
    return html`<button
        type="button"
        class="step raise"
        aria-label=${this.text('wall_raise')}
        ${touch(() => ({ tap: () => this.step(1) }))}
      ></button>
      <button
        type="button"
        class="step lower"
        aria-label=${this.text('wall_lower')}
        ${touch(() => ({ tap: () => this.step(-1) }))}
      ></button>`;
  }

  private renderGauge({ view }: Shown, gauge: Gauge, look: string, style = '', tall = HEIGHT) {
    const value = this.gaugeValue(gauge);
    const lit = value > 0 && (view.active || this.drag !== undefined);
    const height = Math.round(REST + (tall - REST) * value);
    const figure =
      this.drag === undefined
        ? (view.figure ?? gauge.figure(gauge.value))
        : gauge.figure(this.drag);
    const face = () =>
      html`<span class=${lit ? 'layer' : 'layer off'}>
        <span class="steps"
          ><span class="round">${icon('ui-plus')}</span
          ><span class="round">${icon('ui-minus')}</span></span
        >
        <span class="figure"
          >${figure.value}${figure.unit ? html`<small> ${figure.unit}</small>` : ''}</span
        >
      </span>`;
    // A word, « Off », in the place of a figure.
    const written = figure.unit === '' && look.startsWith('lamp');
    return html`<div class=${`gauge ${look}${written ? ' word' : ''}`} style=${style || nothing}>
      <div class="face" aria-hidden="true">
        ${face()}
        <span class=${lit ? 'fill lit' : 'fill'} style="height:${height}px">
          <span class="hatch"></span>${face()}
        </span>
        ${
          gauge.mark === undefined
            ? nothing
            : html`<span
                class="level"
                style="bottom:${REST + (tall - REST) * gauge.mark}px"
              ></span>`
        }
        ${Array.from(
          { length: (gauge.cuts ?? 1) - 1 },
          (_, at) =>
            html`<span
              class="cut"
              style="bottom:${REST + ((tall - REST) * (at + 1)) / gauge.cuts!}px"
            ></span>`,
        )}
        <span class="handle" style="bottom:${height - 18}px"></span>
      </div>
      <div
        class="slide"
        role="slider"
        tabindex="0"
        aria-label=${gauge.label}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow=${Math.round(gauge.value * 100)}
        aria-valuetext=${`${figure.value} ${figure.unit}`.trim()}
        @keydown=${this.arrows}
        ${touch(() => this.dragging(tall))}
      ></div>
      ${
        // The number has its two large steps beside the gauge.
        look === 'number' ? nothing : this.renderGaugeSteps()
      }
    </div>`;
  }

  // Heat and air: what is set at the top, every choice under it, the modes at the bottom.
  private renderStack(shown: Shown, { top, bar, stepper, reading, groups, big }: Controls) {
    const { view } = shown;
    const { gauge } = view;
    const tint = view.tint && view.active ? tinted(view.tint) : '';
    // Under a dial there is one line left for a value: it must be seen whole.
    const under = top === 'dial' && !!view.dial && !!stepper;
    const column = !under
      ? 'column'
      : view.dial!.ends.length > 1
        ? 'column under two'
        : 'column under';
    const beside = html`${stepper ? this.renderStepper(stepper, under) : nothing}${
      reading ? this.renderReading(reading) : nothing
    }`;
    const pair =
      gauge && (top === 'gauge' || top === 'tank')
        ? html`<div class="pair">
            ${this.renderGauge(shown, gauge, `bare mute ${top}`, tint, SHORT)}
            <div class="beside">${this.renderTarget(shown, gauge)}${beside}</div>
          </div>`
        : gauge && top === 'fan'
          ? html`<div class="pair">
              <div class="beside">
                <span class=${view.spins ? 'rotor spin' : 'rotor'} aria-hidden="true"
                  >${icon(shown.icon)}</span
                >
              </div>
              ${this.renderGauge(shown, gauge, 'bare slim', '', SHORT)}
            </div>`
          : html`${top === 'dial' && view.dial ? this.renderDial(shown, tint) : nothing}${beside}`;
    return html`<div class="stack">
      <div class=${column}>
        ${pair}
        ${groups.map(
          (group) =>
            html`<div role="group" aria-label=${group.title}>
              ${group.style === 'moves' ? nothing : html`<span class="over">${group.title}</span>`}
              <div class=${big ? 'pills big' : 'pills'}>
                ${group.choices.map((choice) => this.renderPill(choice))}
              </div>
            </div>`,
        )}
      </div>
      ${
        bar
          ? html`<div class=${bar.length > 4 ? 'bar wrap' : 'bar'} role="group">
              ${bar.map(
                (choice) =>
                  html`<button
                    type="button"
                    class=${choice.selected ? `mode on ${choice.tone ?? ''}` : 'mode'}
                    aria-pressed=${String(choice.selected)}
                    ${this.choose(choice)}
                  >
                    ${icon(choice.icon!)}<span>${breakable(choice.label)}</span>
                  </button>`,
              )}
            </div>`
          : nothing
      }
    </div>`;
  }

  /** A round button of a value: it sends what it was drawn with. */
  private renderStep(label: string, symbol: string, run: () => void, look = '') {
    return html`<button
      type="button"
      class=${`round ${look}`}
      aria-label=${label}
      ${touch(() => ({ tap: run }))}
    >
      ${icon(symbol)}
    </button>`;
  }

  private renderPair(less: () => void, more: () => void, look = '') {
    return html`<span class="steps-row"
      >${this.renderStep(this.text('wall_lower'), 'ui-minus', less, look)}${this.renderStep(
        this.text('wall_raise'),
        'ui-plus',
        more,
        look,
      )}</span
    >`;
  }

  private renderStepper({ title, value, unit, note, less, more }: Stepper, line = false) {
    if (line) {
      return html`<div class="stepper line" role="group" aria-label=${title}>
        ${this.renderStep(this.text('wall_lower'), 'ui-minus', () => this.send(less))}
        <span class="said"
          ><span class="over">${title}</span
          ><span class="big">${value}${unit ? html`<small> ${unit}</small>` : nothing}</span
          >${note ? html`<span class="note">${note}</span>` : nothing}</span
        >
        ${this.renderStep(this.text('wall_raise'), 'ui-plus', () => this.send(more))}
      </div>`;
    }
    return html`<div class="stepper" role="group" aria-label=${title}>
      <span class="over">${title}</span>
      <span class="big">${value}${unit ? html`<small> ${unit}</small>` : nothing}</span>
      ${this.renderPair(
        () => this.send(less),
        () => this.send(more),
      )}
      ${note ? html`<span class="note">${note}</span>` : nothing}
    </div>`;
  }

  /** What a gauge is set to, said beside it. */
  private renderTarget({ view }: Shown, gauge: Gauge) {
    const { value, unit } =
      this.drag === undefined
        ? (view.figure ?? gauge.figure(gauge.value))
        : gauge.figure(this.drag);
    return html`<div class="stepper" role="group" aria-label=${gauge.label}>
      <span class="over">${gauge.label}</span>
      <span class="big">${value}${unit ? html`<small> ${unit}</small>` : nothing}</span>
      ${this.renderPair(
        () => this.step(-1),
        () => this.step(1),
      )}
    </div>`;
  }

  private renderDial({ view }: Shown, tint: string) {
    const dial = view.dial!;
    const { gauge } = view;
    const drag =
      this.drag === undefined || !gauge
        ? undefined
        : { at: this.drag, text: gauge.figure(this.drag).value };
    return html`<div class="dial-box" style=${tint || nothing}>
        <div aria-hidden="true">${dialFace(dial, drag ? { drag } : {})}</div>
        ${
          gauge
            ? html`<div
                class="slide"
                role="slider"
                tabindex="0"
                aria-label=${gauge.label}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow=${Math.round(gauge.value * 100)}
                aria-valuetext=${dial.ends[0]!.text}
                @keydown=${this.arrows}
                ${touch(() => this.dragging())}
              ></div>`
            : nothing
        }
      </div>
      <div class=${dial.ends.length > 1 ? 'dial-steps two' : 'dial-steps'}>
        ${dial.ends.map((end) =>
          this.renderPair(
            () => this.send(end.less),
            () => this.send(end.more),
            dial.ends.length > 1 ? end.tone : '',
          ),
        )}
      </div>`;
  }

  private renderPicture({ url, label }: Picture) {
    return html`<div class="picture"><img src=${url} alt=${label} /></div>`;
  }

  // What is folded takes the place of the rest once asked for, with the way back
  // (specs/005, FR-012). The round buttons stay beside it: « Stop » must not be a tap away.
  private renderSide({ groups, reading, help, narrow }: Controls) {
    const opened = groups.find((group) => group.folded && group.title === this.unfolded);
    const shown = groups.filter((group) =>
      opened ? group === opened || group.style === 'moves' : !group.folded,
    );
    const dots = shown.filter((group) => group.style === 'swatches');
    const moves = shown.filter((group) => group.style === 'moves');
    const lists = shown.filter((group) => group.style === 'list' && !group.grid);
    const grids = shown.filter((group) => group.grid);
    const folded = opened ? [] : groups.filter((group) => group.folded);
    // A column holds one button below its dots: with two, both are drawn smaller.
    const slender = narrow && !grids.length;
    return html`<div
      class=${slender ? (folded.length > 1 ? 'side narrow crowded' : 'side narrow') : 'side'}
    >
      ${
        opened
          ? nothing
          : html`${reading ? this.renderReading(reading) : nothing}
            ${help ? this.renderHelp(help) : nothing}`
      }
      ${moves.map((group) => this.renderMoves(group, moves.length > 1 || !!group.titled))}
      ${dots.map((group) => this.renderDots(group))}
      ${lists.length ? this.renderLists(lists) : nothing}
      ${grids.map((group) => this.renderGrid(group))}
      ${folded.map((group) => this.renderMore(group, !!slender))}
    </div>`;
  }

  // Many names, in two columns that scroll.
  private renderGrid({ title, choices }: Group) {
    return html`<div class="list choices" role="group" aria-label=${title} data-list=${title}>
      ${choices.map((choice) => this.renderPill(choice))}
    </div>`;
  }

  private renderPill(choice: Choice) {
    return html`<button
      type="button"
      class=${choice.selected ? `pill on ${choice.tone ?? ''}` : 'pill'}
      aria-pressed=${String(choice.selected)}
      ${this.choose(choice)}
    >
      ${choice.icon ? icon(choice.icon) : nothing}<span>${choice.label}</span>
    </button>`;
  }

  private renderLists(lists: Group[]) {
    return html`<div
      class="card grow"
      role="group"
      aria-label=${lists.map((group) => group.title).join(', ')}
    >
      <div class="list" data-list=${lists.map((group) => group.title).join(' ')}>
        ${lists.map(
          (group) =>
            html`${
              lists.length > 1 || group.titled
                ? html`<span class="over">${group.title}</span>`
                : nothing
            }${group.choices.map((choice) => this.renderPill(choice))}`,
        )}
      </div>
    </div>`;
  }

  // The button to what is folded. It keeps telling what is in force there.
  private renderMore({ title, style, icon: symbol, choices }: Group, narrow: boolean) {
    const current = choices.find((choice) => choice.selected && !choice.idle);
    // Red, green, blue and purple, as far as there are dots of colour.
    const dots = style === 'swatches' ? [0, 2, 4, 5].map((at) => choices[at]?.swatch) : [];
    return html`<button
      type="button"
      class=${`${narrow ? 'more' : 'more wide'}${current ? ' current' : ''}`}
      aria-expanded="false"
      ${touch(() => ({ tap: () => (this.unfolded = title) }))}
    >
      <span class="knob"
        >${
          dots.length
            ? html`<span class="four"
                >${dots.map((colour) => html`<span style="background:${colour}"></span>`)}</span
              >`
            : icon(symbol ?? 'ui-more')
        }</span
      ><span class="what">${title}</span
      >${!narrow && current ? html`<span class="now">${current.label}</span>` : nothing}
    </button>`;
  }

  private renderBack(back?: () => void) {
    return html`<button
      type="button"
      class="round back"
      aria-label=${this.text('wall_back')}
      ${touch(() => ({
        tap: () => {
          if (back) back();
          else if (this.choosing) this.choosing = undefined;
          else this.unfolded = undefined;
        },
      }))}
    >
      ${icon('ui-back')}
    </button>`;
  }

  private renderMoves({ title, choices }: Group, titled: boolean) {
    return html`<div class="card" role="group" aria-label=${title}>
      ${titled ? html`<span class="over">${title}</span>` : nothing}
      <div class="moves">
        ${choices.map(
          (choice) =>
            html`<button
              type="button"
              class=${choice.selected ? 'round on' : 'round'}
              aria-label=${choice.label}
              ${this.choose(choice)}
            >
              ${icon(choice.icon ?? 'ui-more')}
            </button>`,
        )}
      </div>
    </div>`;
  }

  private renderHelp(help: string[]) {
    return html`<div class="card help">${help.map((line) => html`<p>${line}</p>`)}</div>`;
  }

  private renderDots({ title, named, choices }: Group) {
    return html`<div class="card" role="group" aria-label=${title}>
      <div class=${named ? 'dots named' : 'dots'}>
        ${choices.map(
          (choice) =>
            html`<button
              type="button"
              class="dot"
              aria-label=${named ? nothing : choice.label}
              aria-pressed=${String(choice.selected)}
              ${this.choose(choice)}
            >
              <span class="swatch" style="background:${choice.swatch}"></span
              >${named ? choice.label : nothing}
            </button>`,
        )}
      </div>
    </div>`;
  }

  private renderReading({ title, value, unit, note, quiet }: Reading) {
    return html`<div class="card reading" role="group" aria-label=${title}>
      ${quiet ? nothing : html`<span class="over">${title}</span>`}
      <span class="big">${value}${unit ? html`<small> ${unit}</small>` : nothing}</span>
      ${note ? html`<span class="note">${note}</span>` : nothing}
    </div>`;
  }

  // The element stays while the choices change: the command is read at the tap.
  private choose(choice: Choice) {
    return touch(() => ({ tap: () => this.pick(choice) }));
  }

  private pick(choice: Choice) {
    if (!choice.coded) return this.send(choice.command);
    // The code typed on the keypad goes with this one call.
    const keypad = this.renderRoot.querySelector<ZelligeKeypad>('zellige-keypad');
    const code = keypad?.take();
    if (code) this.send(choice.command, { code });
    else keypad?.ask();
  }

  private send(command: Command | 'sheet' | 'visit' | undefined, secret?: Record<string, unknown>) {
    if (typeof command === 'object') this.commands!.send(this.hass!, command, secret);
  }

  private step(direction: number) {
    const { gauge } = this.shown().view;
    if (!gauge) return;
    const value = within(Math.round((gauge.value + direction * gauge.step) * 1000) / 1000);
    if (value !== gauge.value) this.send(gauge.set(value));
  }

  private readonly arrows = (event: KeyboardEvent) => {
    const up = event.key === 'ArrowUp' || event.key === 'ArrowRight';
    if (!up && event.key !== 'ArrowDown' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    this.step(up ? 1 : -1);
  };

  private dragging(height = HEIGHT) {
    const gauge = this.shown().view.gauge;
    if (!gauge) return {};
    // It moves from where it stands, not to where the finger is.
    const from = gauge.value;
    return {
      drag: {
        move: (by: number) => (this.drag = climb(from, by, height)),
        end: (by: number) => {
          const value = climb(from, by, height);
          // A gauge that has not moved asks nothing of the device.
          if (value !== from) this.send(this.shown().view.gauge?.set(value));
          this.drag = undefined;
        },
        cancel: () => (this.drag = undefined),
      },
    };
  }

  private gaugeValue(gauge: Gauge) {
    const target = this.drag ?? gauge.value;
    this.gauge ??= new Spring(target, () => this.requestUpdate());
    if (this.drag !== undefined) this.gauge.jump(target);
    else this.gauge.to(target);
    return within(this.gauge.value);
  }

  // Written straight to the elements, frame by frame, without a new render.
  private paint() {
    const root = this.renderRoot;
    const sheet = root.querySelector<HTMLElement>('.sheet');
    const { from } = this;
    if (!sheet || !from) return;
    const at = this.morph.value;
    const left = 1 - within(at);
    const { x, y, width, height } = from;
    sheet.style.clipPath = this.clip(left, from);
    // The first and last frames cross-fade with the tile.
    sheet.style.opacity = at >= 1 ? '' : String(within(at / 0.15));
    // The shape keeps the tile's colour for most of the way, then turns into the page.
    root.querySelector<HTMLElement>('.backdrop')!.style.opacity = String(within((at - 0.4) / 0.6));
    const content = root.querySelector<HTMLElement>('.content')!;
    content.style.opacity = String(within((at - 0.2) / 0.6));
    // While it opens, a second quick tap would land on whatever is under the finger: a mode
    // of the heating, a mode of the alarm, a key of the pad. The spring takes about 0.3 s.
    content.style.pointerEvents = at < READY ? 'none' : '';
    content.style.transformOrigin = `${x + width / 2}px ${y + height / 2}px`;
    const veil = root.querySelector<HTMLElement>('.veil');
    if (veil) veil.style.opacity = String(within(at));
    // The spring overshoots a little: this is where the bounce shows.
    content.style.transform = at === 1 ? '' : `scale(${0.9 + 0.1 * at})`;
    this.style.pointerEvents = this.closing ? 'none' : '';
    if (this.closing && at === 0) this.dispatchEvent(new CustomEvent('zellige-closed'));
  }

  // From the tile, `left` of the way still to go, to the full screen: the whole box, or the
  // square of 480 in the middle of the page around it.
  private clip(left: number, { x, y, width, height, radius }: Frame) {
    const { around } = this;
    const rest = around ? CARD : 0;
    if (left < 0.001 && !around) return '';
    const ax = around?.x ?? 0;
    const ay = around?.y ?? 0;
    const wide = around?.width ?? PAGE;
    const high = around?.height ?? PAGE;
    const top = ay + y * left;
    const right = wide - ax - PAGE + (PAGE - x - width) * left;
    const bottom = high - ay - PAGE + (PAGE - y - height) * left;
    return `inset(${top}px ${right}px ${bottom}px ${ax + x * left}px round ${rest + (radius - rest) * left}px)`;
  }

  private shown(): Shown {
    const id = this.tile!.entity_id!;
    const area = this.scope?.kind === 'room' ? (this.scope.area ?? undefined) : undefined;
    return shownDevice({
      hass: this.hass!,
      tile: this.tile!,
      commands: this.commands!,
      level: this.level,
      localize: this.localize,
      room: this.scope?.kind === 'room' ? roomName(this.rooms, this.scope.area) : undefined,
      extra: {
        data: this.data,
        area,
        cleans: this.rooms?.cleaners.find((cleaner) => cleaner.entity_id === id)?.area_ids,
      },
    });
  }

  private readonly text = sayer(() => this.localize);
}

if (!customElements.get('zellige-sheet')) {
  customElements.define('zellige-sheet', ZelligeSheet);
}
