// The full screens of the players (specs/008, FR-010). A screen or an amplifier chooses
// its input; a speaker shows what it plays. Only what the device declares (FR-013).
import { html, nothing } from 'lit';

import {
  BROWSE_MEDIA,
  CLEAR_PLAYLIST,
  features,
  GROUPING,
  isOff,
  isScreen,
  mute,
  NEXT_TRACK,
  PAUSE,
  PLAY,
  PLAY_MEDIA,
  playing,
  playPause,
  press,
  PREVIOUS_TRACK,
  REPEAT_SET,
  SELECT_SOUND_MODE,
  SELECT_SOURCE,
  SHUFFLE_SET,
  STOP,
  TURN_OFF,
  VOLUME_MUTE,
  VOLUME_SET,
  VOLUME_STEP,
  volumeStep,
} from '@zellige/shared/draw/templates/media';
import { stateWord } from '@zellige/shared/draw/templates/types';

import type { Command } from '../commands';
import { touch } from '../touch';
import { key, type Level, type Panel, type PanelHost } from './panel';
import './library';

const words = (value: unknown) => (typeof value === 'string' && value ? value : '');
const list = (value: unknown) => (Array.isArray(value) ? (value as string[]) : []);

/** A choice among the names the device gives: an input, a way of sounding. */
function choice(host: PanelHost, attribute: string, service: string, name: string): Command {
  return {
    entityId: host.entityId,
    domain: 'media_player',
    service,
    data: { [attribute]: name },
    expected: { attributes: { [attribute]: name } },
    done: (state) => state.attributes[attribute] === name,
  };
}

const names = (host: PanelHost, attribute: string, service: string) =>
  list(host.state.attributes[attribute === 'source' ? 'source_list' : 'sound_mode_list']).map(
    (name) =>
      host.pill({
        label: name,
        selected: host.state.attributes[attribute] === name,
        command: choice(host, attribute, service, name),
      }),
  );

/** The sources and sound modes there are to choose from, two at least. */
function offered(host: PanelHost) {
  const supported = features(host.state.attributes);
  const some = (flag: number, attribute: string) =>
    supported & flag && list(host.state.attributes[attribute]).length > 1;
  return {
    sources: !!some(SELECT_SOURCE, 'source_list'),
    modes: !!some(SELECT_SOUND_MODE, 'sound_mode_list'),
  };
}

function send(host: PanelHost, service: string, data?: Record<string, unknown>) {
  return () => host.send(press(host.entityId, service, data));
}

function transport(host: PanelHost, screen = false) {
  const { state, text } = host;
  // A screen has no playlist to shuffle: previous, play and next only.
  const supported = features(state.attributes) & ~(screen ? SHUFFLE_SET | REPEAT_SET : 0);
  const running = playing(state.state);
  const shuffle = state.attributes.shuffle === true;
  const repeat = words(state.attributes.repeat) || 'off';
  const next = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
  const track = supported & (PREVIOUS_TRACK | NEXT_TRACK | SHUFFLE_SET | REPEAT_SET);
  return [
    supported & SHUFFLE_SET
      ? key({
          label: text('wall_shuffle'),
          icon: 'media-shuffle',
          on: shuffle,
          pressed: shuffle,
          run: send(host, 'shuffle_set', { shuffle: !shuffle }),
        })
      : nothing,
    supported & PREVIOUS_TRACK
      ? key({
          label: text('wall_previous'),
          icon: 'media-previous',
          run: send(host, 'media_previous_track'),
        })
      : nothing,
    supported & (PLAY | PAUSE)
      ? key({
          label: text(running ? 'wall_pause' : 'wall_play'),
          icon: running ? 'media-pause' : 'media-play',
          on: true,
          pressed: running,
          run: () => host.send(playPause(host.entityId, running)),
        })
      : nothing,
    supported & STOP && !track
      ? key({ label: text('wall_stop'), icon: 'media-stop', run: send(host, 'media_stop') })
      : nothing,
    supported & NEXT_TRACK
      ? key({ label: text('wall_next'), icon: 'media-next', run: send(host, 'media_next_track') })
      : nothing,
    supported & REPEAT_SET
      ? key({
          label: text('wall_repeat'),
          icon: 'media-repeat',
          on: repeat !== 'off',
          pressed: repeat !== 'off',
          run: send(host, 'repeat_set', { repeat: next }),
        })
      : nothing,
  ];
}

const muting = (host: PanelHost, look: 'round' | 'pill' = 'pill') =>
  features(host.state.attributes) & VOLUME_MUTE
    ? key({
        label: host.text('wall_mute'),
        icon: 'media-mute',
        look,
        on: host.state.attributes.is_volume_muted === true,
        pressed: host.state.attributes.is_volume_muted === true,
        run: () => host.send(mute(host.entityId, host.state)),
      })
    : nothing;

function turn(host: PanelHost, way: 1 | -1, look: 'round' | 'fat' = 'fat') {
  const command = volumeStep(host.entityId, host.state, way);
  return command
    ? key({
        label: host.text(way > 0 ? 'wall_raise' : 'wall_lower'),
        icon: way > 0 ? 'ui-plus' : 'ui-minus',
        look,
        run: () => {
          // Read again at the tap: a second press goes on from what the first asked.
          const now = volumeStep(host.entityId, host.state, way);
          if (now) host.send(now);
        },
      })
    : nothing;
}

/** A television or an amplifier: its inputs large, the volume at the right. */
function screenPanel(host: PanelHost): Panel {
  const { state, text } = host;
  const supported = features(state.attributes);
  const { sources, modes } = offered(host);
  const television = state.attributes.device_class === 'tv';
  // A television is turned step by step; an amplifier has its gauge.
  const gauge = !television && supported & VOLUME_SET;
  const steps = !gauge && supported & (VOLUME_STEP | VOLUME_SET);
  const word = stateWord(host.hass, state);
  return {
    subtitle: television
      ? words(state.attributes.source) || words(state.attributes.app_name) || word
      : word,
    power: !!(supported & TURN_OFF),
    body: html`<div class="player screen">
      <div class="main-col">
        ${
          sources
            ? html`<span class="over">${text('wall_source')}</span>
                <div class="names two" data-list="source">
                  ${names(host, 'source', 'select_source')}
                </div>`
            : nothing
        }
        ${
          modes
            ? html`<span class="over">${text('wall_sound_mode')}</span>
                <div class="names three" data-list="sound_mode">
                  ${names(host, 'sound_mode', 'select_sound_mode')}
                </div>`
            : nothing
        }
        <div class="keys">${transport(host, true)}${steps ? muting(host, 'round') : nothing}</div>
      </div>
      ${
        gauge
          ? html`<div class="side-col">${host.gauge()}${muting(host, 'round')}</div>`
          : steps
            ? html`<div class="side-col">
                ${turn(host, 1)}${turn(host, -1)}<span class="over">${text('wall_volume')}</span>
              </div>`
            : nothing
      }
    </div>`,
  };
}

const time = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** How far into the track, moving on while it plays: read only, a wall has no slider. */
function progress(host: PanelHost) {
  const { state } = host;
  const length = Number(state.attributes.media_duration);
  const from = Number(state.attributes.media_position);
  if (!(length > 0) || state.attributes.media_position === undefined || Number.isNaN(from)) {
    return undefined;
  }
  const since = Date.parse(words(state.attributes.media_position_updated_at));
  const gone = state.state === 'playing' && since ? (Date.now() - since) / 1000 : 0;
  const at = Math.min(length, Math.max(0, from + gone));
  return html`<div class="progress">
    <span class="track-bar"><span style="width:${(at / length) * 100}%"></span></span>
    <span class="times"><span>${time(at)}</span><span>${time(length)}</span></span>
  </div>`;
}

/** The players it can play with, and the way back to playing alone. */
function group(host: PanelHost): Level {
  const { state, entityId, text } = host;
  const together = list(state.attributes.group_members);
  const own = words(state.attributes.friendly_name) || entityId;
  const join = (members: string[]) =>
    host.send(press(entityId, 'join', { group_members: members }));
  const leave = (member: string) => host.send(press(member, 'unjoin'));
  return {
    title: text('wall_play_together'),
    body: html`<div class="rows-of">
      <div class="scroll">
        ${host.players.map((player) => {
          const on = together.indexOf(player.entity_id) >= 0;
          const line = on ? text('wall_plays_with', { name: own }) : text('wall_add');
          return html`<button
            type="button"
            class=${on ? 'item on' : 'item'}
            aria-label=${`${player.name} ${line}`}
            aria-pressed=${String(on)}
            ${touch(() => ({
              tap: () =>
                on
                  ? leave(player.entity_id)
                  : join([...together.filter((one) => one !== entityId), player.entity_id]),
            }))}
          >
            ${player.name}<small>${line}</small>
          </button>`;
        })}
      </div>
      ${key({ label: text('wall_alone', { name: own }), look: 'pill', run: () => leave(entityId) })}
    </div>`,
  };
}

/** What it has to play, folder by folder, and the queue to empty. */
function library(host: PanelHost): Level {
  const { entityId, text } = host;
  return {
    title: text('wall_choose'),
    body: html`<div class="rows-of">
      <zellige-library
        class="scroll"
        .hass=${host.hass}
        .entityId=${entityId}
        .labels=${{
          back: text('wall_back'),
          empty: text('wall_nothing_here'),
          failed: text('wall_unavailable'),
        }}
        @zellige-play=${(event: CustomEvent<{ id: string; type: string }>) => {
          host.send(
            press(entityId, 'play_media', {
              media_content_id: event.detail.id,
              media_content_type: event.detail.type,
            }),
          );
          host.open(undefined);
        }}
      ></zellige-library>
      ${
        features(host.state.attributes) & CLEAR_PLAYLIST
          ? key({
              label: text('wall_clear_queue'),
              icon: 'ui-close',
              look: 'pill',
              run: send(host, 'clear_playlist'),
            })
          : nothing
      }
    </div>`,
  };
}

function speakerPanel(host: PanelHost): Panel {
  const { state, text } = host;
  const supported = features(state.attributes);
  const { sources, modes } = offered(host);
  const title = words(state.attributes.media_title);
  const artist = words(state.attributes.media_artist);
  const album = words(state.attributes.media_album_name);
  const picture = words(state.attributes.entity_picture);
  const gauge = supported & VOLUME_SET;
  const steps = !gauge && supported & VOLUME_STEP;
  const bar = progress(host);
  const listen = supported & BROWSE_MEDIA && supported & PLAY_MEDIA;
  const together = supported & GROUPING && host.players.length > 0;
  const power = !!(supported & TURN_OFF);
  const look = power ? 'round' : 'pill';
  const source = words(state.attributes.source);
  const mode = words(state.attributes.sound_mode);
  const level: Level | undefined =
    host.level === 'group' && together
      ? group(host)
      : host.level === 'library' && listen
        ? library(host)
        : host.level === 'source' || host.level === 'sound_mode'
          ? {
              title: text(host.level === 'source' ? 'wall_source' : 'wall_sound_mode'),
              body: html`<div class="names two tall" data-list=${host.level}>
                ${names(
                  host,
                  host.level,
                  host.level === 'source' ? 'select_source' : 'select_sound_mode',
                )}
              </div>`,
            }
          : undefined;
  return {
    subtitle: stateWord(host.hass, state),
    power,
    ticking: !!bar && state.state === 'playing',
    level,
    actions:
      listen || together
        ? html`${
            listen
              ? key({
                  label: text('wall_listen'),
                  icon: 'media-music',
                  look,
                  run: () => host.open('library'),
                })
              : nothing
          }${
            together
              ? key({
                  label: text('wall_group'),
                  icon: 'media-speaker',
                  look,
                  run: () => host.open('group'),
                })
              : nothing
          }`
        : nothing,
    body: html`<div class="player">
      <div class="main-col">
        <div class=${picture ? 'playing with-art' : 'playing'}>
          ${picture ? html`<img src=${picture} alt="" />` : nothing}
          <div class="what">
            ${title ? html`<span class="title">${title}</span>` : nothing}
            ${artist ? html`<span class="artist">${artist}</span>` : nothing}
            ${album ? html`<span class="artist album">${album}</span>` : nothing}
          </div>
        </div>
        ${bar ?? nothing}
        <div class="keys">${transport(host)}</div>
        ${
          steps
            ? html`<span class="over">${text('wall_volume')}</span>
                <div class="volume">${turn(host, -1)}${turn(host, 1)}</div>`
            : nothing
        }
        ${
          sources || modes || steps
            ? html`<div class="keys below">
                ${
                  sources
                    ? key({
                        label: source || text('wall_source'),
                        look: 'pill',
                        run: () => host.open('source'),
                      })
                    : nothing
                }
                ${
                  modes
                    ? key({
                        label: mode || text('wall_sound_mode'),
                        look: 'pill',
                        run: () => host.open('sound_mode'),
                      })
                    : nothing
                }
                ${steps ? muting(host) : nothing}
              </div>`
            : nothing
        }
      </div>
      ${gauge ? html`<div class="side-col">${host.gauge()}${muting(host, 'round')}</div>` : nothing}
    </div>`,
  };
}

/** Nothing while it is off: the gauge and the switch of its tile say it all. */
export function mediaPanel(host: PanelHost): Panel | undefined {
  if (isOff(host.state.state)) return undefined;
  return isScreen(host.state) ? screenPanel(host) : speakerPanel(host);
}
