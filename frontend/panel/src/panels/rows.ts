// The panels that show a screen, and their ways out (specs/006-home-screens, FR-050 and FR-051):
// the rows of the settings of a screen, and of the page of « Maison ».
import { css, html, nothing } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import type { Say } from '@zellige/shared/strings';
import type { WallPanel } from '@zellige/shared/websocket/panels-subscribe';

import './action';
import './line';
import { nameOfPanel, type PanelsState } from './presence';

export const panelRowsStyles = css`
  .panel .who {
    flex: 1 1 12ch;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .panel strong {
    display: block;
  }
  .line.ways {
    justify-content: stretch;
    padding-block: 12px;
  }
  .ways > * {
    flex: 1 1 12ch;
  }
  .ways .btn {
    width: 100%;
  }
`;

interface Shown {
  hass: Hass | undefined;
  localize: Localize | undefined;
  text: Say;
  state: PanelsState | undefined;
  screenId: string;
  screenName: string;
  /** Leads to the guide that connects a panel. */
  connect: () => void;
}

/** One panel is unlinked beside « Connect a panel »; several each have their own ways out. */
export function panelRows({ hass, localize, text, state, screenId, screenName, connect }: Shown) {
  const panels = (state?.panels ?? []).filter((panel) => panel.screen_id === screenId);
  const alone = panels.length === 1 ? panels[0] : undefined;
  const way = (kind: 'delete' | 'dissociate', panel: WallPanel) =>
    html`<zellige-ed-panel-action
      .hass=${hass}
      .localize=${localize}
      .kind=${kind}
      .panel=${panel}
      .screenName=${screenName}
    ></zellige-ed-panel-action>`;
  return html`${
      panels.length === 0
        ? html`<div class="line">
            <zellige-ed-presence
              .localize=${localize}
              .panels=${state}
              .screenId=${screenId}
            ></zellige-ed-presence>
          </div>`
        : panels.map(
            (panel) =>
              html`<div class="line panel">
                <span class="who">
                  <strong>${nameOfPanel(panel, text)}</strong>
                  <zellige-ed-presence
                    .localize=${localize}
                    .panels=${state}
                    .panelId=${panel.id}
                    .compact=${true}
                  ></zellige-ed-presence>
                </span>
                ${alone ? nothing : way('dissociate', panel)} ${way('delete', panel)}
              </div>`,
          )
    }
    <div class="line ways">
      <button class="btn" type="button" @click=${connect}>${text('editor_panels_title')}</button>
      ${alone ? way('dissociate', alone) : nothing}
    </div>`;
}
