// The picture of a camera or of an image, whole. A camera is asked again for a still every
// few seconds; the live stream is no business of a wall, a television may show it (FR-013).
import { html, nothing } from 'lit';

import { domainOf } from '@zellige/shared/domains';
import { features, PLAY_MEDIA } from '@zellige/shared/draw/templates/media';
import { pictureUrl, REFRESH } from '@zellige/shared/draw/templates/image';
import { stateWord } from '@zellige/shared/draw/templates/types';

import type { Command } from '../commands';
import { key, type Panel, type PanelHost } from './panel';

// CameraEntityFeature of Home Assistant.
const ON_OFF = 1;
const STREAM = 2;

/** The televisions a stream can be sent to. */
const televisions = ({ hass }: PanelHost) =>
  Object.keys(hass.states ?? {}).filter((id) => {
    const attributes = hass.states![id]!.attributes;
    return (
      id.startsWith('media_player.') &&
      attributes.device_class === 'tv' &&
      features(attributes) & PLAY_MEDIA
    );
  });

function order(entityId: string, service: string, data?: Record<string, unknown>): Command {
  return {
    entityId,
    domain: 'camera',
    service,
    ...(data ? { data } : {}),
    expected: {},
    done: () => true,
  };
}

export function imagePanel(host: PanelHost): Panel {
  const { state, entityId, text, hass } = host;
  const camera = domainOf(entityId) === 'camera';
  const url = state.state === 'unavailable' ? undefined : pictureUrl(state);
  const supported = camera ? features(state.attributes) : 0;
  const screens = supported & STREAM ? televisions(host) : [];
  const nameOf = (id: string) => (hass.states![id]!.attributes.friendly_name as string) || id;
  const cast = (screen: string) =>
    host.send(order(entityId, 'play_stream', { media_player: screen }));
  return {
    subtitle: stateWord(hass, state),
    power: false,
    refresh: url && camera ? REFRESH : 0,
    level:
      host.level === 'screens'
        ? {
            title: text('wall_watch_on_tv'),
            body: html`<div class="rows-of">
              <div class="scroll">
                ${screens.map((screen) =>
                  key({
                    label: nameOf(screen),
                    look: 'pill',
                    run: () => {
                      cast(screen);
                      host.open(undefined);
                    },
                  }),
                )}
              </div>
            </div>`,
          }
        : undefined,
    body: html`<div class="watched">
      ${
        url
          ? html`<div class="picture">
              <img src=${url} alt=${(state.attributes.friendly_name as string) || entityId} />
            </div>`
          : html`<p class="hint">${text('wall_no_picture')}</p>`
      }
      ${
        screens.length
          ? key({
              label: text('wall_watch_on_tv'),
              icon: 'media-cast',
              look: 'pill',
              run: () => (screens.length === 1 ? cast(screens[0]!) : host.open('screens')),
            })
          : nothing
      }
      ${
        supported & ON_OFF
          ? html`<div class="keys">
              ${key({
                label: text('wall_turn_on'),
                icon: 'camera',
                look: 'pill',
                run: () => host.send(order(entityId, 'turn_on')),
              })}${key({
                label: text('wall_turn_off'),
                icon: 'camera-off',
                look: 'pill',
                run: () => host.send(order(entityId, 'turn_off')),
              })}
            </div>`
          : nothing
      }
      ${
        url && camera && !screens.length && !(supported & ON_OFF) && state.state !== 'streaming'
          ? html`<p class="hint">${text('wall_still_picture')}</p>`
          : nothing
      }
    </div>`,
  };
}
