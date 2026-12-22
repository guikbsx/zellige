// The alert that comes in front of everything: a detector that goes off, an
// alarm that has gone off (FR-017). It looks the same in the light and in the
// dark: the colours are written here, not read from the theme.
import { css, html, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { iconBody } from '@zellige/shared/icons';
import type { PlainKey, Say } from '@zellige/shared/strings';

import type { Alert, AlertKind } from '@zellige/shared/draw/rooms';

export const ALERT_TEXT: Record<AlertKind, PlainKey> = {
  alarm: 'wall_alert_alarm',
  smoke: 'wall_alert_smoke',
  carbon_monoxide: 'wall_alert_carbon_monoxide',
  gas: 'wall_alert_gas',
  moisture: 'wall_alert_moisture',
};

export const ALERT_ICON: Record<AlertKind, string> = {
  alarm: 'alarm-triggered',
  smoke: 'smoke',
  carbon_monoxide: 'carbon-monoxide',
  gas: 'gas',
  moisture: 'leak',
};

/** More than this and the rest is counted, not listed. */
const LISTED = 3;

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

export function alertView(alerts: Alert[], text: Say, seen: () => void) {
  if (alerts.length === 0) return nothing;
  const [first, ...others] = alerts as [Alert, ...Alert[]];
  const listed = others.length > LISTED ? others.slice(0, LISTED - 1) : others;
  const rest = others.length - listed.length;
  // With others to list, the room is tight: the first one gets a smaller mark and title.
  return html`<div
    class=${others.length ? 'alert crowded' : 'alert'}
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="alert-title"
  >
    <div class="alert-mark">${icon(ALERT_ICON[first.kind])}</div>
    <h2 id="alert-title">${text(ALERT_TEXT[first.kind])}</h2>
    <p class="alert-place">${first.place}</p>
    ${
      others.length
        ? html`<ul class="alert-others">
            ${listed.map(
              (other) =>
                html`<li>
                  ${icon(ALERT_ICON[other.kind])}<span class="what"
                    >${text(ALERT_TEXT[other.kind])}</span
                  ><span class="where">${other.place}</span>
                </li>`,
            )}
            ${
              rest > 0
                ? html`<li class="more">${text('wall_alert_more', { count: rest })}</li>`
                : nothing
            }
          </ul>`
        : nothing
    }
    <button type="button" class="alert-seen" @click=${seen}>${text('wall_alert_seen')}</button>
  </div>`;
}

/**
 * What stays in the header once the alert has been seen, as long as a detector is
 * going off: small, since the name and the measures need the room. Touched, it
 * brings the alert back.
 */
export function alertPill(alerts: Alert[], text: Say, show: () => void) {
  if (alerts.length === 0) return nothing;
  const one = alerts.length === 1;
  const word = one
    ? text(ALERT_TEXT[alerts[0]!.kind])
    : text('wall_alert_pill', { count: alerts.length });
  return html`<button
    type="button"
    class="pill danger"
    aria-label=${`${text('wall_alert_show')}: ${word}`}
    @click=${(event: Event) => {
      (event.currentTarget as HTMLElement).blur();
      show();
    }}
  >
    ${icon(one ? ALERT_ICON[alerts[0]!.kind] : 'warning')}${one ? nothing : alerts.length}
  </button>`;
}

export const alertStyles = css`
  .alert {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 50;
    right: 0;
    bottom: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 44px 32px 32px;
    background: #c62828;
    color: #ffffff;
    text-align: center;
    touch-action: none;
  }
  .alert-mark {
    flex: none;
    width: 112px;
    height: 112px;
    margin: 0 auto 22px;
    border-radius: 56px;
    background: #ffffff;
    color: #c62828;
  }
  .alert-mark svg {
    display: block;
    width: 112px;
    height: 112px;
    padding: 26px;
    box-sizing: border-box;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  h2 {
    flex: none;
    margin: 0 0 6px;
    font-size: 36px;
    font-weight: 600;
    letter-spacing: -1px;
    line-height: 1.1;
  }
  .alert-place {
    flex: none;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 24px;
    font-weight: 500;
  }
  .alert-others {
    flex: 0 1 auto;
    min-height: 0;
    margin: 22px 0 14px;
    overflow: hidden;
    padding: 0;
    list-style: none;
    text-align: left;
    font-size: 16px;
    font-weight: 500;
  }
  .alert-others li {
    display: flex;
    align-items: center;
    padding: 9px 14px;
    margin-top: 6px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.16);
  }
  .alert-others li.more {
    background: none;
    justify-content: center;
    opacity: 0.85;
  }
  .alert-others svg {
    flex: none;
    width: 22px;
    height: 22px;
    margin-right: 10px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .alert-others .what {
    flex: none;
    font-weight: 600;
  }
  .alert-others .where {
    flex: 1;
    min-width: 0;
    margin-left: 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: right;
    opacity: 0.9;
  }
  /* Up to a title on two lines and three more alerts, in 480 pixels, above the button. */
  .crowded {
    padding: 28px 28px 24px;
  }
  .crowded .alert-mark {
    width: 80px;
    height: 80px;
    margin-bottom: 14px;
    border-radius: 40px;
  }
  .crowded .alert-mark svg {
    width: 80px;
    height: 80px;
    padding: 18px;
  }
  .crowded h2 {
    margin-bottom: 4px;
    font-size: 32px;
  }
  .crowded .alert-place {
    font-size: 22px;
  }
  .crowded .alert-others {
    margin-top: 12px;
  }
  .crowded .alert-others li {
    padding: 7px 14px;
    margin-top: 4px;
  }
  .alert-seen {
    flex: none;
    margin-top: auto;
    height: 64px;
    border: 0;
    border-radius: 32px;
    background: #ffffff;
    color: #8f1d1d;
    font: inherit;
    font-size: 22px;
    font-weight: 600;
    cursor: pointer;
  }
  /* On a page that fills a tablet or a computer, the list and the button keep a readable width. */
  .alert-others,
  .alert-seen {
    align-self: center;
    width: 100%;
    max-width: 480px;
  }
  .alert-seen:focus {
    outline: 3px solid #ffffff;
    outline-offset: 3px;
  }
  .alert-seen:active {
    background: #f3d6d6;
  }
`;
