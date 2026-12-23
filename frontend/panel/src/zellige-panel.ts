import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues } from 'lit';

import { installFont } from '@zellige/shared/draw/font';
import type { Hass, Localize, PanelInfo } from '@zellige/shared/hass';
import { setIcons } from '@zellige/shared/icons';
import { HOME_SCREEN_ID } from '@zellige/shared/layout';
import { loadStrings, sayer, type PlainKey } from '@zellige/shared/strings';
import { DEFAULT_COLOR } from '@zellige/shared/theme';
import { haDarkMode } from '@zellige/shared/theme/ha-mode';

import { browserName } from './browser';
import { DASHBOARDS_CHANGED } from './dashboards/window';
import { textLanguage } from './language';
import { withMotion, type Motion } from './motion';
import { BAR_HEIGHT } from './phone/bar';
import { PHONE_WIDTH, TOUCH_QUERY } from './phone/layout';
import { BACK, GO, targetOf, visit, type Route } from './route';
import { Saver, type Target } from './saving';
import type { Filters } from './search/filters';
import { FILTERS_KEPT, type KeptFilters } from './search/search';
import { RETRY } from './status';
import { EditorStore } from './store/store';
import { editorStyles } from './styles';
import { editorTokens, styleOf } from './tokens';
import { viewOf } from './views';

const sameTarget = (a: Target | undefined, b: Target | undefined) =>
  JSON.stringify(a) === JSON.stringify(b);

/** A screen and its suggestions, which are two faces of the same view. */
const sameScreen = (a: Route, b: Route) =>
  (a.view === 'screen' || a.view === 'suggestions') &&
  (b.view === 'screen' || b.view === 'suggestions') &&
  a.id === b.id;

/**
 * What moves from a view to the next (contracts/motion.md). Nothing for what appears by
 * itself: the window « New screen » and the suggestions in their column.
 */
function motionOf(from: Route, to: Route, back: boolean): Motion | undefined {
  if (sameScreen(from, to))
    return to.view === 'screen' && from.view !== 'screen' ? 'column' : undefined;
  if (from.view === to.view && ('id' in from ? from.id : '') === ('id' in to ? to.id : '')) return;
  if (to.view === 'create') return;
  if (from.view === 'create' && to.view === 'list') return 'new-down';
  if (from.view === 'list' && to.view === 'screen') return 'grow';
  if (from.view === 'screen' && to.view === 'list') return 'shrink';
  return back ? 'pop' : 'push';
}

/** The words of the banner of what was changed elsewhere, by what was being written. */
const CONFLICTS: Record<Target['kind'], [PlainKey, PlainKey]> = {
  screen: ['editor_common_conflict', 'editor_common_conflict_hint'],
  home: ['editor_home_conflict', 'editor_home_conflict_hint'],
  settings: ['editor_install_conflict', 'editor_install_conflict_hint'],
};

// Chrome 67 has no toggleAttribute, which Lit calls for `?attr` bindings: none of those here
// (the editor itself is built for Chrome 100, but what it shares with the wall is not).
export class ZelligePanel extends LitElement {
  static override properties = {
    hass: { attribute: false },
    narrow: { attribute: false },
    panel: { attribute: false },
    localize: { state: true },
    size: { state: true },
    current: { state: true },
    revision: { state: true },
    unreadableSeen: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      .root {
        box-sizing: border-box;
        min-height: 100vh;
        /* Named, so that the bar of a view can run to the edges. */
        --ed-pad-x: 24px;
        padding: 16px var(--ed-pad-x) 24px;
        background: var(--ed-bg);
        color: var(--ed-text);
        color-scheme: light;
        font-family: Onest, system-ui, Roboto, sans-serif;
      }
      :host([dark]) .root {
        color-scheme: dark;
      }
      .bar {
        display: flex;
        align-items: center;
        min-height: 48px;
        margin-bottom: 8px;
      }
      /* The window dialogs of a view are in front of it: the status never is. */
      zellige-ed-status {
        flex: none;
      }
      .menu {
        width: 48px;
        height: 48px;
        margin: 0 8px 0 -12px;
        padding: 12px;
        border: 0;
        border-radius: 50%;
        background: none;
        cursor: pointer;
      }
      .banner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        margin-bottom: 16px;
        padding: 12px 16px;
        border-radius: 12px;
        background: var(--ed-notice-bg);
        color: var(--ed-notice-text);
      }
      .banner p {
        flex: 1 1 280px;
        margin: 0;
        line-height: 1.4;
      }
      .banner strong {
        display: block;
      }
      .banner button {
        min-height: 36px;
        padding: 0 14px;
        border: 1px solid currentColor;
        border-radius: 8px;
        background: none;
        color: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      /* What the page held when the connection went stays in sight, but is not for touching. */
      main.offline {
        opacity: 0.55;
      }
      /* A phone: the bar of an open screen rests on the foot of the page, which leaves room for
         it; the margins are narrower so that the preview has the width of the screen. */
      @media (max-width: ${unsafeCSS(PHONE_WIDTH)}px) {
        .root {
          padding-bottom: calc(${BAR_HEIGHT}px + 24px + env(safe-area-inset-bottom));
        }
      }
      @media (max-width: 640px) {
        .root {
          --ed-pad-x: 12px;
          padding-top: 8px;
        }
      }
      @media ${unsafeCSS(TOUCH_QUERY)} {
        .banner button {
          min-height: 44px;
        }
      }
      footer {
        margin-top: 32px;
        color: var(--ed-muted);
        font-size: 12px;
      }
      dl {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 24px;
        margin: 0;
      }
      dl div {
        display: flex;
        gap: 6px;
      }
      dt {
        font-weight: 600;
      }
      dd {
        margin: 0;
        /* A user agent is one long line. */
        word-break: break-word;
      }
    `,
  ];

  declare hass?: Hass;

  declare narrow?: boolean;

  declare panel?: PanelInfo;

  declare private localize: Localize | undefined;

  declare private size: string | undefined;

  declare private current: Route;

  /** Moves with every change of what is being written, so that the views are drawn again. */
  declare private revision: number;

  /** The screen the notice of the unreadable tiles was dismissed on, until it is left. */
  declare private unreadableSeen: string | undefined;

  private readonly store = new EditorStore((what) => {
    // The saver compares what it holds with what the server sent last.
    if (what === 'layout') this.saver.observe();
    this.requestUpdate();
  });

  /** The views gone through, the last one being `current`. */
  private trail: Route[] = [{ view: 'list' }];

  /** How many views deep the page shown is, and where each view below was scrolled. */
  private depth = 1;

  private scrolls: number[] = [];

  private readonly saver = new Saver(
    () => {
      this.revision += 1;
    },
    () => this.store.state.layout,
  );

  /** What the search of the open screen was left with, until another one is opened (FR-014). */
  private searched: KeptFilters | undefined;

  private language: string | undefined;

  private resizes: ResizeObserver | undefined;

  constructor() {
    super();
    this.current = { view: 'list' };
    this.revision = 0;
  }

  override connectedCallback() {
    super.connectedCallback();
    installFont(this.ownerDocument);
    // Also reports the size once, as soon as the panel is laid out.
    this.resizes = new ResizeObserver(() => this.measure());
    this.resizes.observe(this);
    this.addEventListener(GO, this.onGo);
    this.addEventListener(BACK, this.onBack);
    this.addEventListener(RETRY, this.onRetry);
    this.addEventListener(DASHBOARDS_CHANGED, this.readDashboards);
    this.ownerDocument.addEventListener('visibilitychange', this.readDashboards);
    this.addEventListener(FILTERS_KEPT, this.onFilters);
  }

  override disconnectedCallback() {
    this.resizes?.disconnect();
    this.removeEventListener(GO, this.onGo);
    this.removeEventListener(BACK, this.onBack);
    this.removeEventListener(RETRY, this.onRetry);
    this.removeEventListener(DASHBOARDS_CHANGED, this.readDashboards);
    this.ownerDocument.removeEventListener('visibilitychange', this.readDashboards);
    this.removeEventListener(FILTERS_KEPT, this.onFilters);
    this.store.stop();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('hass')) {
      this.store.update(this.hass);
      this.saver.update(this.hass);
      void this.loadTexts();
    }
    setIcons(this.store.state.layout?.settings.icons ?? 'zellige', this.hass);
  }

  protected override updated() {
    if (haDarkMode(this.hass)) {
      this.setAttribute('dark', '');
    } else {
      this.removeAttribute('dark');
    }
    if (this.hass?.language) {
      document.documentElement.lang = textLanguage(this.hass.language);
    }
  }

  protected override render() {
    const state = this.store.state;
    const target = targetOf(this.current);
    const tokens = editorTokens(
      haDarkMode(this.hass),
      state.layout?.settings.color || DEFAULT_COLOR,
    );
    return html`<div class="root" style=${styleOf(tokens)}>
      ${this.narrow ? this.renderBar() : nothing}
      ${state.connected ? nothing : this.renderOffline()}
      ${target ? this.renderConflict(target) : nothing}
      ${target ? this.renderUnreadable(target) : nothing}
      <main class=${state.connected ? '' : 'offline'}>
        ${viewOf(this.current, {
          hass: this.hass,
          localize: this.localize,
          state,
          saver: this.saver,
          revision: this.revision,
          status: target ? this.renderStatus(target) : nothing,
          filters: this.filtersOf(target),
          backName: this.backName(),
        })}
      </main>
      ${
        // What the page is running on: with the settings, and while nothing else can be shown.
        this.current.view === 'settings' || !state.layout ? this.renderFooter() : nothing
      }
    </div>`;
  }

  private renderFooter() {
    return html`<footer>
      <dl>
        ${this.renderLine('editor_common_version', this.panel?.config?.version)}
        ${this.renderLine('editor_common_browser', browserName(navigator.userAgent))}
        ${this.renderLine('editor_common_size', this.size)}
      </dl>
    </footer>`;
  }

  // Given to the view that is in front, which shows it beside its title.
  private renderStatus(target: Target) {
    return html`<zellige-ed-status
      slot="status"
      .status=${this.saver.status(target)}
      .localize=${this.localize}
    ></zellige-ed-status>`;
  }

  private renderBar() {
    return html`<div class="bar">${this.renderMenuButton()}</div>`;
  }

  private renderOffline() {
    return html`<div class="banner" role="alert">
      <p>
        <strong>${this.text('editor_common_offline')}</strong>
        ${this.text('editor_common_offline_hint')}
      </p>
    </div>`;
  }

  private renderConflict(target: Target) {
    if (this.saver.status(target).state !== 'conflict') return nothing;
    // The common words say « this screen »: « Maison » and the settings have their own.
    const [title, hint] = CONFLICTS[target.kind];
    return html`<div class="banner" role="alert">
      <p>
        <strong> ${this.text(title)} </strong>
        ${this.text(hint)}
      </p>
      <button type="button" @click=${() => this.reload(target)}>
        ${this.text('editor_common_reload')}
      </button>
    </div>`;
  }

  // Said once when a screen is opened, and before the first write that removes them (R20).
  private renderUnreadable(target: Target) {
    if (target.kind === 'settings') return nothing;
    const id = target.kind === 'screen' ? target.id : HOME_SCREEN_ID;
    const unreadable = this.store.state.unreadable;
    const count = (target.kind === 'screen' ? unreadable?.screens[id] : unreadable?.home) ?? 0;
    if (count === 0 || this.unreadableSeen === id) return nothing;
    // What « Maison » could not read are actions of its row.
    const [one, many] =
      target.kind === 'screen'
        ? (['editor_common_unreadable_one', 'editor_common_unreadable_many'] as const)
        : (['editor_home_unreadable_one', 'editor_home_unreadable_many'] as const);
    return html`<div class="banner" role="status">
      <p>${count === 1 ? this.text(one, { count }) : this.text(many, { count })}</p>
      <button type="button" @click=${() => (this.unreadableSeen = id)}>
        ${this.text('editor_common_understood')}
      </button>
    </div>`;
  }

  private renderLine(label: PlainKey, value: string | undefined) {
    return html`<div>
      <dt>${this.text(label)}</dt>
      <dd>${value || '—'}</dd>
    </div>`;
  }

  private renderMenuButton() {
    return html`
      <button
        class="menu"
        type="button"
        aria-label=${this.text('editor_common_menu')}
        @click=${this.openSidebar}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
          <path stroke-width="2" d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      </button>
    `;
  }

  private measure() {
    const { width, height } = this.getBoundingClientRect();
    this.size = `${Math.round(width)} × ${Math.round(height)} px`;
  }

  private readonly text = sayer(() => this.localize);

  private async loadTexts() {
    const hass = this.hass;
    const language = hass?.language;
    if (!hass?.loadBackendTranslation || !language || language === this.language) {
      return;
    }
    this.language = language;
    const localize = await loadStrings(hass);
    // A newer language may have been asked for while this one was loading.
    if (this.language === language) {
      this.localize = localize;
    }
  }

  private readonly onGo = (event: Event) => {
    event.stopPropagation();
    this.show((event as CustomEvent<Route>).detail);
  };

  /** Where the view below stands in the trail: a screen deleted since is not one. */
  private below(): number {
    const layout = this.store.state.layout;
    for (let at = this.trail.length - 2; at >= 0; at -= 1) {
      const target = targetOf(this.trail[at]!);
      if (target?.kind !== 'screen' || !layout) return at;
      if (layout.screens.some((screen) => screen.id === target.id)) return at;
    }
    return -1;
  }

  /** What the way back of the view in front writes: the name of where one came from. */
  private backName(): string {
    const route = this.trail[this.below()];
    if (route?.view === 'home') return this.text('wall_home');
    if (route?.view === 'settings') return this.text('editor_list_settings');
    if (route && 'id' in route) {
      return this.store.state.layout?.screens.find((screen) => screen.id === route.id)?.name ?? '';
    }
    return this.text('editor_list_title');
  }

  private readonly onBack = (event: Event) => {
    event.stopPropagation();
    const at = this.below();
    const route = this.trail[at] ?? { view: 'list' };
    // The screens skipped on the way go with it.
    this.trail = this.trail.slice(0, at + 1);
    this.show(route);
  };

  private readonly onRetry = (event: Event) => {
    event.stopPropagation();
    const target = targetOf(this.current);
    if (target) this.saver.retry(target);
  };

  private filtersOf(target: Target | undefined): Filters | undefined {
    const kept = this.searched;
    return target?.kind === 'screen' && kept?.screenId === target.id ? kept.filters : undefined;
  }

  // The element that holds the search keeps them too: nothing is drawn again for this.
  private readonly onFilters = (event: Event) => {
    event.stopPropagation();
    this.searched = (event as CustomEvent<KeptFilters>).detail;
  };

  private show(route: Route) {
    const from = this.current;
    const kind = motionOf(from, route, visit(this.trail, route).length < this.depth);
    const hero = 'id' in route ? route.id : 'id' in from ? from.id : undefined;
    if (kind) withMotion(kind, () => this.change(route), hero);
    else this.change(route);
  }

  private change(route: Route) {
    const before = targetOf(this.current);
    const after = targetOf(route);
    if (!sameTarget(before, after)) {
      if (before) this.saver.close(before);
      this.unreadableSeen = undefined;
      // A screen that is not there cannot be opened: the list is where to go.
      if (after && !this.saver.open(after)) route = { view: 'list' };
    }
    const from = this.current;
    this.trail = visit(this.trail, route);
    this.current = route;
    this.keepPlace(from, route);
    // The filters last as long as their screen stays open: somewhere on the way (FR-014).
    const kept = this.searched?.screenId;
    if (!this.trail.some((one) => 'id' in one && one.id === kept)) this.searched = undefined;
    // Made or deleted in Home Assistant since they were last read.
    if (['list', 'home', 'screen-settings'].indexOf(route.view) >= 0) this.readDashboards();
  }

  // A view opens at its top, and comes back where it was left: the card a screen shrinks
  // into is then in sight.
  private keepPlace(from: Route, to: Route) {
    const left = this.depth;
    this.depth = this.trail.length;
    if (from.view === to.view || sameScreen(from, to)) return;
    if (this.depth > left) this.scrolls[left - 1] = window.scrollY;
    const at = this.depth < left ? (this.scrolls[this.depth - 1] ?? 0) : 0;
    void this.updateComplete.then(() => window.scrollTo(0, at));
  }

  private readonly readDashboards = () => this.store.readDashboards();

  private reload(target: Target) {
    // The screen is gone: what is left to show is the list.
    if (!this.saver.reload(target)) this.show({ view: 'list' });
  }

  // Home Assistant passes this event on, out of the iframe.
  private openSidebar() {
    this.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-panel')) {
  customElements.define('zellige-panel', ZelligePanel);
}
