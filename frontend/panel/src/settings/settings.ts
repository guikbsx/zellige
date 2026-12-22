// The settings of a screen (story 5, FR-040 to FR-042, FR-047; mockup ED-5): its name and room,
// its format and colour (specs/004-screen-formats), its mode, its sleep, the measures of its header, the panels that show it, its device in Home
// Assistant (FR-053), and the three things
// that touch the whole screen: duplicate, regenerate from the room, delete. Like every page of
// the editor it writes by gestures, with the saver, and has no button that saves. The theme is
// not asked: Zellige has one.
import { css, html, LitElement, nothing, unsafeCSS } from 'lit';
import { live } from 'lit/directives/live.js';

import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Format, Mode, Screen, Tile } from '@zellige/shared/layout';
import { fold } from '@zellige/shared/search';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { DEFAULT_COLOR } from '@zellige/shared/theme';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import { createScreen } from '@zellige/shared/websocket/screens-create';
import { deleteScreen } from '@zellige/shared/websocket/screens-delete';

import { formatChoices, formatStyles } from '../format';
import { iconStyles, iconSvg } from '../icon';
import { textLanguage } from '../language';
import '../panels/line';
import '../preview';
import { go } from '../route';
import type { Saver, Target } from '../saving';
import { errorKey } from '../errors';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import './ask';
import { ColorChoice, colorStyles } from './color-choice';
import { convertScreen } from './convert';
import { deletionLines } from './delete';
import { devicePath, INTEGRATION_PATH } from './device';
import { asNew, copyName, MAX_NAME } from './duplicate';
import { TOUCH_QUERY } from '../phone/layout';
import { labelOf } from '../screen/devices';
import './regenerate';

const MODES: Array<[Mode, PlainKey]> = [
  ['light', 'editor_create_mode_light'],
  ['dark', 'editor_create_mode_dark'],
  ['auto', 'editor_create_mode_auto'],
];

/** The delays of the mockup; any other delay is « Custom » and stays as it is. */
const SLEEPS: Array<[string, PlainKey]> = [
  ['30', 'editor_settings_sleep_30'],
  ['60', 'editor_settings_sleep_60'],
  ['300', 'editor_settings_sleep_300'],
  ['never', 'editor_settings_sleep_never'],
];

type Slot = keyof Screen['header'];

const MEASURES: Array<[Slot, PlainKey]> = [
  ['temperature', 'editor_settings_header_temperature'],
  ['humidity', 'editor_settings_header_humidity'],
  ['third', 'editor_settings_header_third'],
];

/** What the window that is open asks. */
type Asking = 'delete' | 'regenerate' | 'format' | undefined;

export class ZelligeEdScreenSettings extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
    screenId: { attribute: false },
    typed: { state: true },
    problem: { state: true },
    asking: { state: true },
    running: { state: true },
    busy: { state: true },
    failure: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    formatStyles,
    colorStyles,
    css`
      :host {
        display: block;
        max-width: 1040px;
      }
      header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 16px;
        margin-bottom: 16px;
      }
      h1 {
        margin: 0;
        font-size: 24px;
        font-weight: 700;
      }
      h2 {
        margin: 0 0 12px;
        font-size: 18px;
        font-weight: 700;
      }
      .back {
        gap: 6px;
        padding: 0 12px;
      }
      .back svg {
        width: 18px;
        height: 18px;
      }
      .subtitle {
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
      fieldset {
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      fieldset[disabled] {
        opacity: 0.6;
      }
      .columns {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0 24px;
        align-items: start;
      }
      .card {
        margin-bottom: 16px;
        padding: 20px;
        border: 1px solid var(--ed-line);
        border-radius: 16px;
        background: var(--ed-surface);
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 12px;
      }
      .field > label,
      .label {
        font-size: 14px;
        font-weight: 600;
      }
      input[type='text'],
      select {
        box-sizing: border-box;
        width: 100%;
        min-height: 40px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-bg);
        color: var(--ed-text);
        font: inherit;
      }
      input[type='text']:focus-visible,
      select:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .hint {
        margin: 0 0 12px;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      .invalid {
        margin: 0;
        color: var(--ed-danger);
        font-size: 14px;
      }
      .formats {
        margin-bottom: 12px;
      }
      /* The page of the screen as it is now: its format and its colour, seen as they change. */
      .shown {
        width: min(240px, 100%);
        margin: 0 auto;
      }
      .shown.tall {
        width: min(180px, 100%);
      }
      /* Each choice is a native radio, laid over its face: the keys and the groups are the
         browser's own. */
      .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 12px;
      }
      .pill {
        position: relative;
        display: block;
      }
      .pill input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .face {
        display: block;
        padding: 6px 16px;
        border: 2px solid var(--ed-line);
        border-radius: 999px;
        background: var(--ed-bg);
        font-weight: 600;
      }
      input:checked + .face {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      input:focus-visible + .face {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .remind {
        display: flex;
        gap: 12px;
        align-items: center;
        margin-bottom: 4px;
        font-weight: 600;
      }
      .remind input {
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--ed-accent-edge);
      }
      @media ${unsafeCSS(TOUCH_QUERY)} {
        input[type='text'],
        select {
          min-height: 44px;
        }
        .face {
          min-height: 44px;
          box-sizing: border-box;
          display: flex;
          align-items: center;
        }
        .remind {
          min-height: 44px;
        }
      }
      zellige-ed-presence {
        margin-bottom: 12px;
      }
      .entities {
        display: grid;
        gap: 10px;
        margin: 0 0 12px;
        padding: 0;
        list-style: none;
      }
      .entities strong {
        display: block;
      }
      .entities span {
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      a.btn {
        color: var(--ed-text);
        text-decoration: none;
      }
      a.btn:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .actions {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 12px 16px;
        align-items: center;
      }
      .actions .hint {
        margin: 0;
      }
      .actions .btn {
        width: 100%;
      }
      .btn.danger {
        border-color: var(--ed-danger);
        color: var(--ed-danger);
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .failure {
        margin: 12px 0 0;
        color: var(--ed-danger);
      }
      .waiting {
        color: var(--ed-muted);
      }
      @media (max-width: 720px) {
        .columns {
          grid-template-columns: 1fr;
        }
        .actions {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  declare saver?: Saver;

  /** Moves with each change of what is being written: the page draws what the saver holds. */
  declare revision?: number;

  declare screenId?: string;

  /** What is in the name field while it is not a name that can be written. */
  declare private typed: string | undefined;

  declare private problem: PlainKey | undefined;

  declare private asking: Asking;

  /** The regeneration took the page over: its proposal is shown instead of the settings. */
  declare private running: boolean;

  /** A duplication or a deletion is on its way. */
  declare private busy: boolean;

  declare private failure: PlainKey | undefined;

  /** The format waiting for the yes of the person: cells would leave. */
  private wanted: Format | undefined;

  private readonly text = sayer(() => this.localize);

  private readonly choice = new ColorChoice(this, this.text, (color) => {
    this.write((copy) => ({ ...copy, color }));
  });

  constructor() {
    super();
    this.running = false;
    this.busy = false;
  }

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has('screenId')) this.choice.reset();
  }

  private get target(): Target {
    return { kind: 'screen', id: this.screenId ?? '' };
  }

  // A select is told its value once its options are in it: they come after it in the page.
  protected override updated() {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return;
    const values: Array<[string, string | null]> = [
      ['room', screen.area_id],
      ...MEASURES.map(([slot]): [string, string | null] => [slot, screen.header[slot]]),
    ];
    for (const [name, value] of values) {
      const select = this.renderRoot.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
      if (select) select.value = value ?? '';
    }
  }

  protected override render() {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    if (this.running) {
      return html`<zellige-ed-regenerate
        .hass=${this.hass}
        .localize=${this.localize}
        .state=${this.state}
        .saver=${this.saver}
        .revision=${this.revision}
        .target=${this.target}
        @zellige-ed-regenerate-end=${this.onRegenerated}
      ></zellige-ed-regenerate>`;
    }
    const status = this.saver!.status(this.target).state;
    const open = this.state?.connected !== false && status !== 'conflict' && status !== 'offline';
    return html`
      <header>
        <button class="btn back" type="button" @click=${this.back}>
          ${iconSvg('ui-back')}${this.text('editor_common_back')}
        </button>
        <h1>${screen.name}</h1>
        <p class="subtitle">${this.text('editor_settings_title')}</p>
      </header>
      <fieldset ?disabled=${!open}>
        <div class="columns">
          <div>
            ${this.renderName(screen)}${this.renderFormat(screen)}${this.renderLook(screen)}
            ${this.renderColor(screen)}${this.renderSleep(screen)}
          </div>
          <div>
            ${this.renderHeader(screen)}${this.renderPanels(screen)}${this.renderDevice(screen)}${this.renderActions(
              screen,
              status === 'saved',
            )}
          </div>
        </div>
      </fieldset>
      ${this.renderAsk(screen)}
    `;
  }

  private renderName(screen: Screen) {
    const rooms = this.state?.catalog?.areas ?? [];
    const options: Array<[string, string]> = [
      ['', this.text('editor_settings_room_none')],
      ...rooms.map((room): [string, string] => [room.id, room.name]),
    ];
    if (screen.area_id && !rooms.some((room) => room.id === screen.area_id)) {
      options.push([screen.area_id, screen.area_id]);
    }
    return html`<section class="card">
      <h2>${this.text('editor_settings_screen_title')}</h2>
      <div class="field">
        <label for="name">${this.text('editor_settings_name')}</label>
        <input
          id="name"
          name="name"
          type="text"
          maxlength=${MAX_NAME}
          autocomplete="off"
          .value=${live(this.typed ?? screen.name)}
          @input=${this.onType}
          @change=${this.onName}
        />
        ${
          this.problem
            ? html`<p class="invalid" role="alert">${this.text(this.problem)}</p>`
            : nothing
        }
      </div>
      <div class="field">
        <label for="room">${this.text('editor_settings_room')}</label>
        <select id="room" name="room" @change=${this.onRoom}>
          ${this.options(options)}
        </select>
        <p class="hint">${this.text('editor_settings_room_hint')}</p>
      </div>
    </section>`;
  }

  private renderFormat(screen: Screen) {
    const format = formatOf(screen);
    const layout = this.state?.layout;
    return html`<section class="card format-card">
      <h2>${this.text('editor_format_label')}</h2>
      <p class="hint">${this.text('editor_format_change_hint')}</p>
      ${formatChoices(this.text, 'format', format, (to) => this.pickFormat(screen, to))}
      ${
        layout
          ? html`<div class=${format === 'portrait' ? 'shown tall' : 'shown'}>
              <zellige-ed-preview
                .hass=${this.hass}
                .localize=${this.localize}
                .rooms=${this.state?.rooms}
                .layout=${layout}
                .screen=${screen}
              ></zellige-ed-preview>
            </div>`
          : nothing
      }
    </section>`;
  }

  private renderColor(screen: Screen) {
    const inherited = this.state?.layout?.settings.color || DEFAULT_COLOR;
    return html`<section class="card color-card">
      <h2>${this.text('editor_color_title')}</h2>
      <p class="hint">${this.text('editor_color_hint')}</p>
      ${this.choice.render(screen.color ?? null, inherited)}
    </section>`;
  }

  // What would leave is told before, and nothing is written without a yes (FR-008).
  private pickFormat(screen: Screen, to: Format) {
    if (to === formatOf(screen)) return;
    const { left, leftHome } = convertScreen(screen, to);
    if (left.length + leftHome.length === 0) {
      this.changeFormat(to);
      return;
    }
    this.wanted = to;
    this.asking = 'format';
  }

  private changeFormat(to: Format) {
    if (!this.write((copy) => convertScreen(copy, to).screen)) this.requestUpdate();
  }

  private readonly confirmFormat = () => {
    const to = this.wanted;
    this.leave();
    if (to) this.changeFormat(to);
  };

  private leftNames({ left, leftHome }: { left: Tile[]; leftHome: Tile[] }): string {
    const names = {
      hass: this.hass,
      catalog: this.state?.catalog,
      screens: this.state?.layout?.screens ?? [],
      say: (key: PlainKey) => this.text(key),
    };
    return this.listed([
      ...left.map((tile) => labelOf(tile, names)),
      ...leftHome.map((tile) => `${labelOf(tile, names)} (${this.text('wall_home')})`),
    ]);
  }

  private renderLook(screen: Screen) {
    return html`<section class="card">
      <h2>${this.text('editor_settings_look_title')}</h2>
      ${this.pills(
        'mode',
        this.text('editor_create_mode_label'),
        MODES.map(([mode, label]) => [mode, this.text(label)]),
        screen.mode,
        (mode) => this.write((copy) => ({ ...copy, mode: mode as Mode })),
      )}
      ${
        screen.mode === 'auto'
          ? html`<p class="hint">${this.text('editor_create_mode_auto_hint')}</p>`
          : nothing
      }
    </section>`;
  }

  private renderSleep(screen: Screen) {
    const after = screen.sleep_after;
    const known = after === null || SLEEPS.some(([value]) => value === String(after));
    const choices: Array<[string, string]> = SLEEPS.map(([value, label]) => [
      value,
      this.text(label),
    ]);
    // A delay written by hand is shown as it is, and stays until another one is chosen.
    if (!known) {
      choices.push(['custom', this.text('editor_settings_sleep_custom', { seconds: after })]);
    }
    return html`<section class="card">
      <h2>${this.text('editor_settings_sleep_title')}</h2>
      <span class="label">${this.text('editor_settings_sleep_after')}</span>
      ${this.pills(
        'sleep',
        this.text('editor_settings_sleep_after'),
        choices,
        after === null ? 'never' : known ? String(after) : 'custom',
        (value) => {
          if (value === 'custom') return;
          this.write((copy) => ({
            ...copy,
            sleep_after: value === 'never' ? null : Number(value),
          }));
        },
      )}
      <label class="remind">
        <input
          type="checkbox"
          name="remind"
          .checked=${screen.remind_lights !== false}
          @change=${this.onRemind}
        />
        ${this.text('editor_settings_remind')}
      </label>
      <p class="hint">${this.text('editor_settings_remind_hint')}</p>
      <p class="hint">${this.text('editor_settings_sleep_hint')}</p>
    </section>`;
  }

  private renderHeader(screen: Screen) {
    return html`<section class="card">
      <h2>${this.text('editor_settings_header_title')}</h2>
      <p class="hint">${this.text('editor_settings_header_hint')}</p>
      ${MEASURES.map(
        ([slot, label]) =>
          html`<div class="field">
            <label for=${slot}>${this.text(label)}</label>
            <select
              id=${slot}
              name=${slot}
              @change=${(event: Event) => this.onMeasure(slot, event)}
            >
              ${this.options(this.sensors(screen, slot))}
            </select>
          </div>`,
      )}
    </section>`;
  }

  private renderPanels(screen: Screen) {
    return html`<section class="card">
      <h2>${this.text('editor_settings_panel_title')}</h2>
      <zellige-ed-presence
        .localize=${this.localize}
        .panels=${this.state?.panels}
        .screenId=${screen.id}
      ></zellige-ed-presence>
      <button class="btn" type="button" @click=${() => go(this, { view: 'panels' })}>
        ${this.text('editor_panels_title')}
      </button>
    </section>`;
  }

  // The screen is a device of Home Assistant, with three entities for its automations (FR-053).
  // The device is made by the integration, not here: this says what it is, and leads to it.
  private renderDevice(screen: Screen) {
    const name = this.text('editor_device_name', { name: screen.name });
    const entities: Array<[PlainKey, PlainKey]> = [
      ['editor_device_brightness', 'editor_device_brightness_hint'],
      ['editor_device_asleep', 'editor_device_asleep_hint'],
      ['editor_device_page', 'editor_device_page_hint'],
    ];
    return html`<section class="card">
      <h2>${this.text('editor_device_title')}</h2>
      <p class="hint">${this.text('editor_device_hint', { name })}</p>
      <ul class="entities">
        ${entities.map(
          ([label, hint]) =>
            html`<li><strong>${this.text(label)}</strong> <span>${this.text(hint)}</span></li>`,
        )}
      </ul>
      <p class="hint">${this.text('editor_device_unavailable')}</p>
      <a
        class="btn"
        href=${INTEGRATION_PATH}
        target="_top"
        @click=${(event: Event) => this.openDevice(event, screen.id)}
        >${this.text('editor_device_open')}</a
      >
    </section>`;
  }

  // Home Assistant knows the device by an identifier of its own: it is looked for now, and the
  // page of the integration, which is the link, stays the way there if it is not found.
  private async openDevice(event: Event, screenId: string) {
    event.preventDefault();
    window.open(await devicePath(this.hass, screenId), '_top');
  }

  private renderActions(screen: Screen, settled: boolean) {
    return html`<section class="card">
      <div class="actions">
        ${
          screen.area_id
            ? html`<button
                  class="btn"
                  type="button"
                  ?disabled=${!settled || this.busy}
                  @click=${() => (this.asking = 'regenerate')}
                >
                  ${this.text('editor_settings_regenerate')}
                </button>
                <p class="hint">${this.text('editor_settings_regenerate_hint')}</p>`
            : nothing
        }
        <button
          class="btn"
          type="button"
          ?disabled=${this.busy}
          @click=${() => this.duplicate(screen)}
        >
          ${this.text('editor_settings_duplicate')}
        </button>
        <p class="hint">${this.text('editor_settings_duplicate_hint')}</p>
        <button
          class="btn danger"
          type="button"
          ?disabled=${!settled || this.busy}
          @click=${() => (this.asking = 'delete')}
        >
          ${this.text('editor_settings_delete')}
        </button>
        <p class="hint">${this.text('editor_settings_delete_hint')}</p>
      </div>
      ${this.failure ? html`<p class="failure" role="alert">${this.text(this.failure)}</p>` : nothing}
    </section>`;
  }

  // The questions are windows over the page, which stays as it is behind them.
  private renderAsk(screen: Screen) {
    if (this.asking === 'format' && this.wanted) {
      return html`<zellige-ed-ask
        .localize=${this.localize}
        .heading=${this.text('editor_format_left_title')}
        .lines=${[
          this.text('editor_format_left'),
          this.leftNames(convertScreen(screen, this.wanted)),
          this.text('editor_format_left_back'),
        ]}
        .yes=${this.text('editor_format_left_yes')}
        @zellige-ed-ask-yes=${this.confirmFormat}
        @zellige-ed-ask-no=${this.leave}
      ></zellige-ed-ask>`;
    }
    if (this.asking === 'delete' && this.state) {
      return html`<zellige-ed-ask
        .localize=${this.localize}
        .heading=${this.text('editor_delete_title', { name: screen.name })}
        .lines=${deletionLines(this.text, this.state, screen, (names) => this.listed(names))}
        .yes=${this.text('editor_settings_delete')}
        .danger=${true}
        .busy=${this.busy}
        .failure=${this.failure ? this.text(this.failure) : undefined}
        @zellige-ed-ask-yes=${() => this.removeScreen(screen)}
        @zellige-ed-ask-no=${this.leave}
      ></zellige-ed-ask>`;
    }
    if (this.asking === 'regenerate') {
      const pages = screen.pages.map((_, at) =>
        this.text('editor_screen_page_name', { name: screen.name, number: at + 1 }),
      );
      return html`<zellige-ed-ask
        .localize=${this.localize}
        .heading=${this.text('editor_regenerate_title')}
        .lines=${[
          this.text('editor_regenerate_explain'),
          this.text('editor_regenerate_replaces', { pages: this.listed(pages) }),
        ]}
        .yes=${this.text('editor_regenerate_confirm')}
        @zellige-ed-ask-yes=${this.regenerate}
        @zellige-ed-ask-no=${this.leave}
      ></zellige-ed-ask>`;
    }
    return nothing;
  }

  /** « A », « A and B », « A, B and C », in the language of the person. */
  private listed(names: string[]) {
    const language = textLanguage(this.hass?.language);
    return new Intl.ListFormat(language, { type: 'conjunction' }).format(names);
  }

  private pills(
    name: string,
    label: string,
    choices: Array<[string, string]>,
    current: string,
    pick: (value: string) => void,
  ) {
    return html`<div class="pills" role="radiogroup" aria-label=${label}>
      ${choices.map(
        ([value, text]) =>
          html`<label class="pill">
            <input
              type="radio"
              name=${name}
              value=${value}
              .checked=${value === current}
              @change=${() => pick(value)}
            />
            <span class="face">${text}</span>
          </label>`,
      )}
    </div>`;
  }

  private options(options: Array<[string, string]>) {
    return options.map(([value, label]) => html`<option value=${value}>${label}</option>`);
  }

  /** The sensors that can fill a place of the header: those of the room first, then the others. */
  private sensors(screen: Screen, slot: Slot): Array<[string, string]> {
    const catalog: Catalog | undefined = this.state?.catalog;
    const fit = (catalog?.sensors ?? [])
      .filter((sensor) => sensor.slot === slot)
      .sort((a, b) => a.name.localeCompare(b.name));
    const own = (area: string | null) => screen.area_id !== null && area === screen.area_id;
    const area = (id: string | null) => catalog?.areas.find((one) => one.id === id)?.name;
    const options: Array<[string, string]> = [
      ['', this.text('editor_settings_header_none')],
      ...fit
        .filter((sensor) => own(sensor.area_id))
        .map((sensor): [string, string] => [sensor.entity_id, sensor.name]),
      ...fit
        .filter((sensor) => !own(sensor.area_id))
        .map((sensor): [string, string] => [
          sensor.entity_id,
          area(sensor.area_id) ? `${sensor.name} · ${area(sensor.area_id)}` : sensor.name,
        ]),
    ];
    // A sensor the catalog does not know any more stays as it was chosen until another is.
    const chosen = screen.header[slot];
    if (chosen && !options.some(([value]) => value === chosen)) {
      const friendly = this.hass?.states?.[chosen]?.attributes?.friendly_name;
      options.push([chosen, typeof friendly === 'string' ? friendly : chosen]);
    }
    return options;
  }

  private write(change: (copy: Screen) => Screen) {
    return this.saver?.edit<Screen>(this.target, change) ?? false;
  }

  private nameProblem(typed: string, screen: Screen): PlainKey | undefined {
    const name = typed.trim();
    if (name.length < 1 || name.length > MAX_NAME) return 'editor_settings_name_invalid';
    const taken = this.state?.layout?.screens.some(
      (other) => other.id !== screen.id && fold(other.name.trim()) === fold(name),
    );
    return taken ? 'editor_error_name_taken' : undefined;
  }

  // The reason is said as the name is typed; nothing is written until it is whole and left.
  private readonly onType = (event: Event) => {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return;
    this.typed = (event.target as HTMLInputElement).value;
    this.problem = this.nameProblem(this.typed, screen);
  };

  private readonly onName = (event: Event) => {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return;
    const typed = (event.target as HTMLInputElement).value;
    this.problem = this.nameProblem(typed, screen);
    this.typed = typed;
    if (this.problem) return;
    const name = typed.trim();
    if (name === screen.name || this.write((copy) => ({ ...copy, name }))) this.typed = undefined;
  };

  private readonly onRoom = (event: Event) => {
    const area = (event.target as HTMLSelectElement).value || null;
    this.write((copy) => ({ ...copy, area_id: area }));
  };

  private readonly onRemind = (event: Event) => {
    const remind_lights = (event.target as HTMLInputElement).checked;
    this.write((copy) => ({ ...copy, remind_lights }));
  };

  private onMeasure(slot: Slot, event: Event) {
    const sensor = (event.target as HTMLSelectElement).value || null;
    this.write((copy) => ({ ...copy, header: { ...copy.header, [slot]: sensor } }));
  }

  private readonly back = () => go(this, { view: 'screen', id: this.screenId ?? '' });

  private readonly leave = () => {
    if (this.busy) return;
    this.asking = undefined;
    this.wanted = undefined;
    this.failure = undefined;
  };

  private readonly regenerate = () => {
    this.asking = undefined;
    this.running = true;
  };

  private readonly onRegenerated = (event: Event) => {
    this.running = false;
    if ((event as CustomEvent<{ applied: boolean }>).detail.applied) this.back();
  };

  private duplicate(screen: Screen) {
    const { hass } = this;
    if (!hass || this.busy) return;
    this.busy = true;
    this.failure = undefined;
    const names = this.state?.layout?.screens.map((other) => other.name) ?? [];
    const copy = { ...asNew(screen), name: copyName(this.text, screen.name, names) };
    createScreen(hass, copy).then(
      ({ id }) => {
        this.busy = false;
        go(this, { view: 'screen', id });
      },
      (error: { code?: string }) => {
        this.busy = false;
        this.failure = errorKey(error?.code);
      },
    );
  }

  // The copy the saver holds is let go first, so that the screen that goes is not taken for one
  // that was changed elsewhere; it is taken again if the deletion does not happen.
  private removeScreen(screen: Screen) {
    const { hass, saver } = this;
    const rev = this.state?.layout?.screens.find((other) => other.id === screen.id)?.rev ?? 1;
    if (!hass || !saver || this.busy) return;
    this.busy = true;
    this.failure = undefined;
    saver.close(this.target);
    deleteScreen(hass, screen.id, rev).then(
      () => go(this, { view: 'list' }),
      (error: { code?: string }) => {
        this.busy = false;
        if (error?.code === 'not_found') {
          go(this, { view: 'list' });
          return;
        }
        saver.open(this.target);
        this.failure =
          error?.code === 'conflict' ? 'editor_common_conflict' : errorKey(error?.code);
      },
    );
  }
}

if (!customElements.get('zellige-ed-screen-settings')) {
  customElements.define('zellige-ed-screen-settings', ZelligeEdScreenSettings);
}
