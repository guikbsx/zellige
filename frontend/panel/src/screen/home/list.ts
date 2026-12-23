// The list « Rooms and scenes », in the right column of the tab « Maison » (FR-037, FR-038;
// mockup ED-9): the rooms not placed yet, and folded under them the tiles of the page and the
// room of this panel that the wall hides there. A room that has no screen cannot be placed: it
// says so, and leads to the creation of its screen. It changes nothing itself: a place is an event.
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { HomePage, Screen } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { gridOf } from '../../format';
import { iconSvg } from '../../icon';
import { go } from '../../route';
import { defaultIcon, labelOf, type Names, ZelligeEdDevices } from '../devices';
import { domainWord, sizeWord } from '../words';
import { newHomeTile, ROOM_SIZES } from './home';

/** A line of the list. */
interface Line {
  key: string;
  name: string;
  icon: string;
  /** What it is, in a word, and what comes after it. */
  word: PlainKey | undefined;
  note: PlainKey | undefined;
  size: PlainKey | undefined;
  /** Its place among the tiles of the page, when it is on it. */
  index: number | undefined;
  /** The screen to place, for a room that is not on the page. */
  screenId: string | undefined;
}

export class ZelligeEdHomeList extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    home: { attribute: false },
    screen: { attribute: false },
    screens: { attribute: false },
    catalog: { attribute: false },
    selected: { attribute: false },
    full: { state: true },
  };

  // The lines are those of the list of devices: same look, same classes.
  static override styles = [
    ZelligeEdDevices.styles!,
    css`
      summary {
        min-height: 44px;
        cursor: pointer;
        list-style: none;
      }
      summary::-webkit-details-marker {
        display: none;
      }
      summary h3 {
        display: flex;
        align-items: center;
        gap: 8px;
        height: 44px;
        margin: 0;
        font-size: 13px;
        font-weight: 500;
        color: var(--ed-muted);
      }
      summary svg {
        width: 16px;
        height: 16px;
        margin-left: auto;
      }
      details[open] summary svg {
        transform: rotate(90deg);
      }
      .create {
        align-self: center;
        min-height: 44px;
        padding: 0 12px;
        font-size: 13px;
      }
      .full {
        margin: 0;
        color: var(--ed-danger);
        font-size: 14px;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare home?: HomePage;

  /** The screen that is open: its room is the one the page hides. */
  declare screen?: Screen;

  declare screens?: Screen[];

  declare catalog?: Catalog | undefined;

  declare selected?: { page: number; index: number } | undefined;

  /** The room that could not be placed because the page is full. */
  declare private full: string | undefined;

  readonly icons = new IconFollower(this);

  private readonly text = sayer(() => this.localize);

  protected override willUpdate(changed: PropertyValues) {
    // The page changed since: what was said about it is out of date.
    if (changed.has('home')) this.full = undefined;
  }

  protected override render() {
    const { home, screen } = this;
    if (!home || !screen) return nothing;
    const names: Names = {
      hass: this.hass,
      catalog: this.catalog,
      screens: this.screens ?? [],
      say: (key) => this.text(key),
    };
    const placed: Line[] = [];
    const hidden: Line[] = [];
    home.tiles.forEach((tile, index) => {
      const line: Line = {
        key: String(index),
        name: labelOf(tile, names),
        icon: tile.icon ?? defaultIcon(this.hass, tile),
        word: domainWord(tile),
        note: undefined,
        size: sizeWord(tile.size),
        index,
        screenId: undefined,
      };
      if (tile.kind === 'screen' && tile.screen_id === screen.id) {
        hidden.push({ ...line, word: undefined, note: 'editor_home_this_room' });
      } else {
        placed.push(line);
      }
    });
    return html`<h2>${this.text('editor_home_title')}</h2>
      ${this.section('editor_home_unplaced', this.unplaced(home), false)}
      ${this.section('editor_screen_on_page', placed, true)}
      ${hidden.length > 0 ? this.section('editor_home_hidden', hidden, true) : nothing}
      <div class="picks">
        <button
          class="others"
          type="button"
          data-picker="scene"
          @click=${() => this.fire('zellige-ed-picker', { kind: 'scene' })}
        >
          ${this.text('editor_scene_title')}
        </button>
      </div>
      ${this.full ? html`<p class="full" role="alert">${this.text('editor_home_full', { name: this.full })}</p>` : nothing}`;
  }

  /** The rooms that are not on the page: those that have a screen, then those that have none. */
  private unplaced(home: HomePage): Line[] {
    const on = new Set(home.tiles.map((tile) => tile.screen_id));
    const screens = this.screens ?? [];
    const withScreen = new Set(screens.flatMap((one) => roomsOf(one)));
    const rooms: Line[] = screens
      .filter((one) => !on.has(one.id))
      .map((one) => this.room(one.id, one.name, one.id));
    const without = (this.catalog?.areas ?? [])
      .filter((area) => !withScreen.has(area.id))
      .map((area) => this.room(`area:${area.id}`, area.name, undefined));
    return [...rooms, ...without].sort((one, other) =>
      one.name.localeCompare(other.name, this.hass?.language),
    );
  }

  private room(key: string, name: string, screenId: string | undefined): Line {
    return {
      key,
      name,
      icon: 'home',
      // They are rooms, all of them: only what stops one from being placed is said.
      word: undefined,
      note: screenId ? undefined : 'editor_home_no_screen',
      size: undefined,
      index: undefined,
      screenId,
    };
  }

  private section(title: PlainKey, lines: Line[], folded: boolean) {
    const list = html`<ul>
      ${lines.map((line) => this.line(line))}
    </ul>`;
    return html`<section class="section" aria-label=${this.text(title)}>
      ${
        folded
          ? html`<details>
              <summary>
                <h3>
                  ${this.text(title)} <span class="count">${lines.length}</span>
                  ${iconSvg('ui-chevron')}
                </h3>
              </summary>
              ${list}
            </details>`
          : list
      }
    </section>`;
  }

  private line(line: Line) {
    const on =
      line.index !== undefined && this.selected?.page === 0 && this.selected.index === line.index;
    const sub = [line.word, line.note]
      .filter(Boolean)
      .map((key) => this.text(key!))
      .join(' · ');
    const body = html`${iconSvg(line.icon)}
      <span class="text">
        <span class="name">${line.name}</span>
        <span class="sub">${sub}</span>
      </span>
      ${line.size ? html`<span class="badge">${this.text(line.size)}</span>` : nothing}`;
    return html`<li class=${on ? 'on' : ''}>
      ${
        line.index === undefined
          ? html`<div class="row">${body}</div>`
          : html`<button
              class="row"
              type="button"
              aria-pressed=${on ? 'true' : 'false'}
              @click=${() => this.fire('zellige-ed-pick', { page: 0, index: line.index })}
            >
              ${body}
            </button>`
      }
      ${
        line.screenId
          ? html`<button
              class="plus"
              type="button"
              aria-label=${this.text('editor_screen_add', { name: line.name })}
              @click=${() => this.add(line)}
            >
              ${iconSvg('ui-plus')}
            </button>`
          : line.index === undefined
            ? html`<button
                class="btn create"
                type="button"
                @click=${() => go(this, { view: 'create' })}
              >
                ${this.text('editor_home_create')}
              </button>`
            : nothing
      }
    </li>`;
  }

  private add(line: Line) {
    if (!line.screenId) return;
    const tile = newHomeTile(
      gridOf(this.screen),
      this.home!.tiles,
      { kind: 'screen', screen_id: line.screenId },
      ROOM_SIZES,
      'medium',
    );
    if (tile) this.fire('zellige-ed-home-add', { tile });
    else this.full = line.name;
  }

  /** Said by the screen when what a choice put on the page found no place. */
  refuse(name: string) {
    this.full = name;
  }

  private fire(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-home-list')) {
  customElements.define('zellige-ed-home-list', ZelligeEdHomeList);
}
