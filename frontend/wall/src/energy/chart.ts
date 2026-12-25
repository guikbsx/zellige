// The hours of today as bars, one of them read below (FR-026).
import { html, nothing, type TemplateResult } from 'lit';

import { written } from '@zellige/shared/energy/words';
import type { Hass } from '@zellige/shared/hass';
import type { Say } from '@zellige/shared/strings';

import { key } from '../sheets/panel';
import { touch } from '../touch';

export interface Series {
  values: number[];
  color: string;
}

export interface Chart {
  hass: Hass;
  text: Say;
  series: Series[];
  unit: string;
  digits: number;
  /** What is expected for each hour, drawn in dashes. */
  forecast?: number[] | undefined;
  /** The hour that is read; the present one when none was picked. */
  hour: number | undefined;
  pick: (hour: number) => void;
  height: number;
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

export function chart({ hass, text, series, unit, digits, forecast, hour, pick, height }: Chart) {
  const now = new Date().getHours();
  const at = (h: number) => series.reduce((all, one) => all + (one.values[h] ?? 0), 0);
  // The hour going on has no statistics yet: the last one that has is read.
  const read = hour ?? (at(now) ? now : Math.max(0, now - 1));
  const top = Math.max(0.001, ...HOURS.map(at), ...HOURS.map((h) => forecast?.[h] ?? 0));
  const column = (h: number): TemplateResult =>
    html`<button
      type="button"
      class=${h === read ? 'nrg-hour read' : 'nrg-hour'}
      aria-label=${text('energy_hour', { hour: h })}
      aria-pressed=${String(h === read)}
      ${touch(() => ({ tap: () => pick(h) }))}
    >
      ${
        forecast?.[h]
          ? html`<i class="nrg-expected" style="height:${(forecast[h]! / top) * height}px"></i>`
          : nothing
      }
      ${
        h > now || !at(h)
          ? html`<i class="nrg-none"></i>`
          : series.map((one) =>
              one.values[h]
                ? html`<i
                    style="height:${Math.max(3, (one.values[h]! / top) * height)}px;background:${one.color}"
                  ></i>`
                : nothing,
            )
      }
    </button>`;
  return html`<div class="nrg-bars" style="height:${height}px">${HOURS.map(column)}</div>
    <div class="nrg-axis">
      ${[0, 6, 12, 18].map((h) => html`<span style="left:${h * 17.75}px">${text('energy_hour', { hour: h })}</span>`)}
    </div>
    <div class="nrg-read">
      ${key({ label: text('energy_before'), icon: 'ui-back', run: () => pick(Math.max(0, read - 1)) })}
      <b
        >${text('energy_at', { hour: read, value: `${written(hass, at(read), digits)} ${unit}` })}</b
      >
      ${key({ label: text('energy_after'), icon: 'ui-chevron', run: () => pick(Math.min(23, read + 1)) })}
    </div>`;
}
