// The group « Home Assistant dashboard » of a screen and of « Maison » (specs/007, FR-030,
// FR-032): make one, or open and manage those that show it.
import { css, html } from 'lit';

import { dashboardsOf, type DashboardRef } from '@zellige/shared/dashboards';
import { openDashboard, openDashboardSettings } from '@zellige/shared/parent';
import type { Say } from '@zellige/shared/strings';

export const dashboardGroupStyles = css`
  .dashboard-group .create {
    min-height: 44px;
    margin-left: auto;
  }
  .dashboard-group button.line {
    width: 100%;
    border: 0;
    background: none;
    font-size: 15px;
    text-align: left;
    cursor: pointer;
  }
`;

export function dashboardGroup({
  text,
  dashboards,
  screenId,
  create,
}: {
  text: Say;
  dashboards: DashboardRef[] | undefined;
  screenId: string;
  create: () => void;
}) {
  const shown = dashboardsOf(dashboards ?? [], screenId);
  return html`<section class="group dashboard-group">
    <h2>${text('editor_dashboard_group')}</h2>
    <div class="rows">
      ${
        shown.length === 0
          ? html`<div class="line">
              <span>${text('editor_dashboard_make')}</span>
              <button class="btn primary create" type="button" @click=${create}>
                ${text('editor_dashboard_create')}
              </button>
            </div>`
          : html`${shown.map(
                (one) =>
                  html`<button
                    class="line"
                    type="button"
                    @click=${() => openDashboard(one.url_path)}
                  >
                    ${
                      shown.length === 1
                        ? text('editor_dashboard_open')
                        : text('editor_dashboard_open_named', { name: one.title })
                    }
                  </button>`,
              )}
              <button class="line" type="button" @click=${openDashboardSettings}>
                ${text('editor_dashboard_manage')}
              </button>`
      }
    </div>
  </section>`;
}
