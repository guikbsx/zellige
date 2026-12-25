// The full screens of sensors, detectors, counters and updates (specs/008, FR-029, FR-032).
import { html, nothing } from 'lit';

import { written } from '@zellige/shared/draw/templates/time';
import { dayWord } from '@zellige/shared/draw/templates/list';
import { updateOf } from '@zellige/shared/draw/templates/readings';
import { number, stateWord } from '@zellige/shared/draw/templates/types';
import { figureOf } from '@zellige/shared/draw/templates/value';

import { icon, key, type PanelHost, type PanelOf, slab } from './panel';

/** `UpdateEntityFeature.INSTALL` of Home Assistant. */
const INSTALL = 1;

/** « Since 14:02 », or the day and the time of an older change. */
function changed({ hass, state, text }: PanelHost): string {
  const at = new Date(state.last_changed ?? '');
  if (Number.isNaN(at.getTime())) return '';
  const time = written(hass, at.getHours(), at.getMinutes());
  const day = dayWord(hass, at, text);
  return day === text('wall_today') ? text('wall_since', { time }) : `${day}, ${time}`;
}

const large = (value: string, unit: string) =>
  html`<p class=${value.length > 9 ? 'huge words' : value.length > 4 ? 'huge longer' : 'huge'}>
    ${value}${unit ? html`<small> ${unit}</small>` : nothing}
  </p>`;

/** A sensor or a detector: its value, or its state, and since when. */
export const readingPanel: PanelOf = (host) => {
  const { hass, state } = host;
  const current = state.state.trim() ? Number(state.state) : NaN;
  const figure = Number.isFinite(current)
    ? figureOf(hass, state, current)
    : { value: stateWord(hass, state), unit: '' };
  return {
    subtitle: changed(host),
    power: false,
    body: html`<div class="number-set">${large(figure.value, figure.unit)}</div>`,
  };
};

export const counterPanel: PanelOf = (host) => {
  const { hass, entityId, state, text } = host;
  const current = Number(state.state);
  const { attributes } = state;
  const min = number(attributes.minimum, -Infinity);
  const max = number(attributes.maximum, Infinity);
  const step = number(attributes.step, 1);
  const initial = number(attributes.initial, 0);
  const ask = (service: string, next: number) => {
    if (next === current) return;
    host.send({
      entityId,
      domain: 'counter',
      service,
      expected: { state: String(next) },
      done: (now) => now.state !== state.state,
    });
  };
  const bounded = Number.isFinite(min) && Number.isFinite(max);
  return {
    subtitle: bounded ? text('wall_range', { min, max }) : changed(host),
    power: false,
    body: html`<div class="number-set">
      ${large(figureOf(hass, state, current).value, '')}
      <div class="pair-of">
        ${slab(text('wall_lower'), 'ui-minus', () =>
          ask('decrement', Math.max(min, current - step)),
        )}
        ${slab(text('wall_raise'), 'ui-plus', () =>
          ask('increment', Math.min(max, current + step)),
        )}
      </div>
      <div class="keys below">
        ${key({ label: text('wall_reset'), look: 'pill', run: () => ask('reset', initial) })}
      </div>
    </div>`,
  };
};

export const updatePanel: PanelOf = (host) => {
  const { hass, entityId, state, text } = host;
  const { attributes } = state;
  const { busy, skipped, percent } = updateOf(state);
  const installed = String(attributes.installed_version ?? '');
  const latest = String(attributes.latest_version ?? '');
  const newer = !!latest && latest !== installed;
  const available = state.state === 'on';
  const admin = hass.user?.is_admin === true;
  const installs = (number(attributes.supported_features, 0) & INSTALL) !== 0;
  const ask = (service: string, done: (now: typeof state) => boolean) =>
    host.send({ entityId, domain: 'update', service, expected: {}, done });
  const subtitle = text(
    busy
      ? 'wall_installing'
      : skipped
        ? 'wall_update_skipped'
        : available
          ? 'wall_update_available'
          : 'wall_update_current',
  );

  if (busy) {
    return {
      subtitle,
      power: false,
      body: html`<div class="number-set progressing">
        ${percent === undefined ? large(text('wall_installing'), '') : large(String(percent), '%')}
        ${
          percent === undefined
            ? nothing
            : html`<div class="install-progress"><span style="width:${percent}%"></span></div>`
        }
        <p class="hint">${text('wall_version_to', { from: installed, to: latest })}</p>
      </div>`,
    };
  }

  const version = (label: string, value: string) =>
    html`<p class="card fact"><span>${label}</span> <b>${value}</b></p>`;
  const summary = attributes.release_summary;
  const buttons = skipped
    ? [
        key({
          label: text('wall_unskip'),
          look: 'pill',
          run: () => ask('clear_skipped', (now) => !now.attributes.skipped_version),
        }),
      ]
    : available
      ? [
          // Home Assistant refuses to skip what installs itself.
          attributes.auto_update
            ? nothing
            : key({
                label: text('wall_skip'),
                look: 'pill',
                run: () => ask('skip', (now) => now.attributes.skipped_version === latest),
              }),
          installs
            ? key({
                label: text('wall_install'),
                look: 'pill',
                on: true,
                run: () => host.open('install'),
              })
            : nothing,
        ]
      : [];
  return {
    subtitle,
    power: false,
    level:
      host.level === 'install' && admin && installs && available
        ? {
            title: text('wall_install'),
            body: html`<div class="number-set confirm">
              <div class="about">
                <span class="medal">${icon('update')}</span>
                <p class="version">${latest}</p>
                <p class="hint">${text('wall_install_help')}</p>
              </div>
              <zellige-push
                label=${text('wall_push_to', {
                  verb: text('wall_install').toLocaleLowerCase(hass.language),
                })}
                release=${text('wall_release')}
                @zellige-pushed=${() => {
                  host.open(undefined);
                  ask('install', (now) => !!now.attributes.in_progress || now.state === 'off');
                }}
              ></zellige-push>
            </div>`,
          }
        : undefined,
    body: html`<div class="number-set update">
      <div class="facts">
        ${version(text('wall_installed'), installed)}
        ${newer ? version(text('wall_new_version'), latest) : nothing}
      </div>
      ${
        typeof summary === 'string' && summary
          ? html`<div class="card grow news">
              <h2>${text('wall_whats_new')}</h2>
              <div class="scroll" data-list><p>${summary}</p></div>
            </div>`
          : html`<div class="grow"></div>`
      }
      ${
        !buttons.length
          ? nothing
          : admin
            ? html`<div class="keys below">${buttons}</div>`
            : html`<p class="hint admin-only">${text('wall_admin_only')}</p>`
      }
    </div>`,
  };
};
