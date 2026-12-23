// The list of the screens (US3, FR-009 to FR-012; specs/005-simplified-screens, FR-020): « Maison »
// first, which Zellige composes by itself (specs/006-home-screens, FR-020), then one card by
// screen, a large drawing of its first page with the number of suggestions waiting on it, and
// under it the name and whether a panel shows it. The whole card opens the screen. « New screen »
// is the only button in the colour; the settings of the installation are an icon.
import { css, html, LitElement, nothing } from 'lit';

import { dashboardsOf } from '@zellige/shared/dashboards';
import { geometryOf } from '@zellige/shared/draw/geometry';
import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import { HOME_SCREEN_ID, type Layout, type Screen } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import { iconStyles, iconSvg } from '../icon';
import { iconButtonStyles, srStyles } from '../look';
import '../panels/line';
import '../preview';
import { go, type Route } from '../route';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { waiting } from '../suggestions/suggest';

export class ZelligeEdList extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    css`
      :host {
        display: block;
        max-width: 1100px;
        margin: 0 auto;
      }
      header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin: 8px 0 28px;
      }
      h1 {
        flex: 1;
        margin: 0;
        font-size: 34px;
        font-weight: 700;
      }
      header .primary {
        min-height: 46px;
        padding: 0 20px;
        border-radius: 14px;
        font-size: 15px;
      }
      /* « Maison » is not a card: it has nothing to draw here that the screens do not. */
      .home-card {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        margin-bottom: 32px;
        padding: 16px 20px;
        border-radius: 16px;
        background: var(--ed-surface);
      }
      .home-card > svg {
        width: 28px;
        height: 28px;
      }
      .home-card .what {
        flex: 1 1 14ch;
        min-width: 0;
      }
      .home-card p {
        margin: 2px 0 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
        gap: 32px 28px;
      }
      .card {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      /* Every screen in a square of the same size, whatever the shape of its page. */
      .well {
        display: flex;
        align-items: center;
        justify-content: center;
        aspect-ratio: 1;
      }
      .shot {
        position: relative;
        --ed-frame-radius: 16px;
        border-radius: 16px;
        box-shadow: 0 0 0 1px var(--ed-line);
      }
      .badge {
        position: absolute;
        top: -10px;
        right: -10px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-width: 26px;
        height: 26px;
        padding: 0 7px;
        border-radius: 13px;
        background: var(--ed-accent);
        color: var(--ed-on-accent);
        font-size: 13px;
        font-weight: 700;
        pointer-events: none;
      }
      .foot {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 4px 12px;
      }
      h2 {
        flex: 1 1 8ch;
        min-width: 0;
        margin: 0;
        overflow-wrap: anywhere;
        font-size: 18px;
        font-weight: 700;
      }
      .open {
        padding: 0;
        border: 0;
        background: none;
        font-weight: inherit;
        overflow-wrap: anywhere;
        text-align: left;
        cursor: pointer;
      }
      /* The whole card is what is touched: the name is its button. */
      .open::after {
        content: '';
        position: absolute;
        inset: 0;
      }
      .open:focus-visible {
        outline: none;
      }
      .open:focus-visible::after {
        border-radius: 16px;
        outline: 2px solid var(--ed-text);
        outline-offset: 6px;
      }
      /* A screen that is also a dashboard of Home Assistant. */
      .pill {
        padding: 3px 10px;
        border: 1px solid var(--ed-line);
        border-radius: 12px;
        color: var(--ed-muted);
        font-size: 12px;
        font-weight: 600;
      }
      .panels {
        display: flex;
        justify-content: center;
        margin-top: 40px;
      }
      .link {
        min-height: 44px;
        padding: 0 12px;
        border: 0;
        background: none;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .empty {
        max-width: 480px;
        margin: 64px auto 0;
        text-align: center;
      }
      .empty h2 {
        margin: 0 0 8px;
        font-size: 24px;
      }
      .empty p {
        margin: 0 0 24px;
        color: var(--ed-muted);
        line-height: 1.5;
      }
      .waiting {
        color: var(--ed-muted);
      }
      @media (max-width: 640px) {
        header {
          margin-bottom: 20px;
        }
        h1 {
          font-size: 28px;
        }
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const layout = this.state?.layout;
    if (!layout) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    const { screens } = layout;
    return html`
      <header>
        <h1>${this.text('editor_list_title')}</h1>
        <button
          class="icon-btn settings"
          type="button"
          title=${this.text('editor_list_settings')}
          @click=${() => this.go({ view: 'settings' })}
        >
          ${iconSvg('ui-settings')}<span class="sr">${this.text('editor_list_settings')}</span>
        </button>
        ${
          // With no screen yet, the one action is the one of the empty page.
          screens.length
            ? html`<button
                class="btn primary new"
                type="button"
                @click=${() => this.go({ view: 'create' })}
              >
                ${this.text('editor_list_new')}
              </button>`
            : nothing
        }
      </header>
      ${this.renderHome()}
      ${screens.length ? this.renderCards(layout, screens) : this.renderEmpty()}
      <p class="panels">
        <button class="link" type="button" @click=${() => this.go({ view: 'panels' })}>
          ${this.text('editor_list_panels_title')}
        </button>
      </p>
    `;
  }

  private renderHome() {
    const rooms = this.state?.home?.rooms;
    if (!rooms?.length) return nothing;
    const count = rooms.length;
    return html`<article class="home-card">
      ${iconSvg('home')}
      <div class="what">
        <h2>
          <button
            class="open"
            type="button"
            aria-label=${this.text('editor_list_edit_named', { name: this.text('wall_home') })}
            @click=${() => this.go({ view: 'home' })}
          >
            ${this.text('wall_home')}
          </button>
        </h2>
        <p>
          ${this.text('editor_home_generated')} ·
          ${
            count === 1
              ? this.text('editor_home_rooms_one', { count })
              : this.text('editor_home_rooms_many', { count })
          }
        </p>
      </div>
      ${this.renderPill(HOME_SCREEN_ID)}
      <zellige-ed-presence
        .localize=${this.localize}
        .panels=${this.state?.panels}
        .screenId=${HOME_SCREEN_ID}
        .compact=${true}
      ></zellige-ed-presence>
    </article>`;
  }

  private renderCards(layout: Layout, screens: Screen[]) {
    return html`<div class="cards">
      ${screens.map((screen) => this.renderCard(layout, screen))}
    </div>`;
  }

  private renderCard(layout: Layout, screen: Screen) {
    const count = waiting(this.state?.suggestions, screen.id).length;
    return html`<article class="card">
      <div class="well">
        <div class="shot" data-motion="hero" data-hero=${screen.id} style=${this.shotWidth(screen)}>
          <zellige-ed-preview
            .hass=${this.hass}
            .localize=${this.localize}
            .rooms=${this.state?.rooms}
            .layout=${layout}
            .screen=${screen}
          ></zellige-ed-preview>
          ${
            count
              ? html`<span class="badge">
                  <span aria-hidden="true">${count}</span>
                  <span class="sr">${this.pending(count)}</span>
                </span>`
              : nothing
          }
        </div>
      </div>
      <div class="foot">
        <h2 title=${screen.name}>
          <button
            class="open"
            type="button"
            aria-label=${this.text('editor_list_edit_named', { name: screen.name })}
            @click=${() => this.go({ view: 'screen', id: screen.id })}
          >
            ${screen.name}
          </button>
        </h2>
        ${this.renderPill(screen.id)}
        <zellige-ed-presence
          .localize=${this.localize}
          .panels=${this.state?.panels}
          .screenId=${screen.id}
          .compact=${true}
        ></zellige-ed-presence>
      </div>
    </article>`;
  }

  private renderPill(screenId: string) {
    return dashboardsOf(this.state?.dashboards ?? [], screenId).length
      ? html`<span class="pill">${this.text('editor_dashboard_badge')}</span>`
      : nothing;
  }

  // A tall page is as high as the well, not as wide.
  private shotWidth(screen: Screen) {
    const { width, height } = geometryOf(formatOf(screen));
    return `width:${Math.min(1, width / height) * 100}%`;
  }

  private renderEmpty() {
    return html`<section class="empty">
      <h2>${this.text('editor_list_empty_title')}</h2>
      <p>${this.text('editor_list_empty_hint')}</p>
      <button class="btn primary" type="button" @click=${() => this.go({ view: 'create' })}>
        ${this.text('editor_list_empty_create')}
      </button>
    </section>`;
  }

  private pending(count: number) {
    return count === 1
      ? this.text('editor_suggest_pending_one', { count })
      : this.text('editor_suggest_pending_many', { count });
  }

  private go(route: Route) {
    go(this, route);
  }
}

if (!customElements.get('zellige-ed-list')) {
  customElements.define('zellige-ed-list', ZelligeEdList);
}
