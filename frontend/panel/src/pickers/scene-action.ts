// The choice « Scene or action » (FR-033, FR-035; mockup ED-12): the scenes in one tab, the
// scripts in the other, and « All lights off » with them when it means something (a screen with
// a room, or the page « Home »). Choosing one places it as a tile; nothing is ever triggered.
import { css, html, type PropertyDeclarations } from 'lit';

import { domainOf } from '@zellige/shared/domains';
import type { PlainKey } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { CHUNK } from '../screen/devices';
import { type Candidate, ZelligeEdPickList } from './list';
import { LIGHTS_OFF } from './refs';

type Tab = 'scenes' | 'actions';

const TABS: Array<[Tab, PlainKey]> = [
  ['scenes', 'editor_scene_tab_scenes'],
  ['actions', 'editor_scene_tab_actions'],
];

export class ZelligeEdSceneAction extends ZelligeEdPickList {
  static override properties: PropertyDeclarations = {
    /** « All lights off » has a meaning here. */
    lightsOff: { attribute: false },
    tab: { state: true },
  };

  static override styles = [
    ...ZelligeEdPickList.styles,
    css`
      .tabs {
        display: flex;
        gap: 6px;
      }
      [role='tab'] {
        min-height: 44px;
        padding: 0 16px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      [role='tab'][aria-selected='true'] {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
    `,
  ];

  declare lightsOff?: boolean;

  declare private tab: Tab;

  protected readonly heading: PlainKey = 'editor_scene_title';

  protected readonly searching: PlainKey = 'editor_scene_search';

  protected readonly nothingFound: PlainKey = 'editor_scene_search_none';

  constructor() {
    super();
    this.tab = 'scenes';
  }

  protected override tabs() {
    return html`<div class="tabs" role="tablist">
      ${TABS.map(
        ([tab, label]) =>
          html`<button
            type="button"
            role="tab"
            aria-selected=${tab === this.tab ? 'true' : 'false'}
            @click=${() => {
              this.tab = tab;
              this.limit = CHUNK;
            }}
          >
            ${this.text(label)}
          </button>`,
      )}
    </div>`;
  }

  protected candidates(catalog: Catalog): Candidate[] {
    const scenes = this.tab === 'scenes';
    const lines = catalog.entities
      .filter((entity) => domainOf(entity.entity_id) === (scenes ? 'scene' : 'script'))
      .map((entity) => this.entityLine(catalog, entity));
    if (!scenes && this.lightsOff) {
      lines.push({
        ref: LIGHTS_OFF,
        name: this.text('wall_lights_off'),
        sub: this.text('editor_domain_lights_off'),
        icon: 'power',
      });
    }
    return this.sorted(lines);
  }

  protected override empty(): PlainKey {
    return this.tab === 'scenes' ? 'editor_scene_none_scenes' : 'editor_scene_none_actions';
  }
}

if (!customElements.get('zellige-ed-scene-action')) {
  customElements.define('zellige-ed-scene-action', ZelligeEdSceneAction);
}
