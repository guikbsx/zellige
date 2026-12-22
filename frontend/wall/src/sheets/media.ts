// The remote of a media player: what it plays, the buttons of the track, the
// sources. Only what the device declares (FR-013). Its volume is the gauge.
import {
  features,
  isOff,
  NEXT_TRACK,
  PAUSE,
  PLAY,
  playing,
  playPause,
  press,
  PREVIOUS_TRACK,
  SELECT_SOURCE,
  STOP,
  VOLUME_MUTE,
} from '@zellige/shared/draw/templates/media';
import type { Choice, Group, Reading, Sheet } from '@zellige/shared/draw/templates/types';

export const mediaSheet: Sheet = ({ entityId, state, text }) => {
  const supported = features(state.attributes);
  const off = isOff(state.state);
  const running = playing(state.state);
  const buttons: Choice[] = [];
  const button = (flag: number, icon: string, label: string, command: Choice['command']) => {
    if (supported & flag) buttons.push({ label, selected: false, command, icon });
  };
  if (!off) {
    button(
      PREVIOUS_TRACK,
      'media-previous',
      text('wall_previous'),
      press(entityId, 'media_previous_track'),
    );
    if (supported & (PLAY | PAUSE)) {
      buttons.push({
        label: text(running ? 'wall_pause' : 'wall_play'),
        selected: running,
        command: playPause(entityId, running),
        icon: running ? 'media-pause' : 'media-play',
      });
    }
    button(STOP, 'media-stop', text('wall_stop'), press(entityId, 'media_stop'));
    button(NEXT_TRACK, 'media-next', text('wall_next'), press(entityId, 'media_next_track'));
    if (supported & VOLUME_MUTE) {
      const muted = state.attributes.is_volume_muted === true;
      buttons.push({
        label: text('wall_mute'),
        selected: muted,
        command: press(entityId, 'volume_mute', { is_volume_muted: !muted }),
        icon: 'media-mute',
      });
    }
  }
  const groups: Group[] = [];
  if (buttons.length)
    groups.push({ title: text('wall_playback'), style: 'moves', choices: buttons });

  const sources = (state.attributes.source_list ?? []) as string[];
  if (!off && supported & SELECT_SOURCE && sources.length > 1) {
    groups.push({
      title: text('wall_source'),
      style: 'list',
      icon: 'media-source',
      folded: groups.length > 0,
      choices: sources.map((source) => ({
        label: source,
        selected: state.attributes.source === source,
        command: {
          entityId,
          domain: 'media_player',
          service: 'select_source',
          data: { source },
          expected: { attributes: { source } },
          done: (current) => current.attributes.source === source,
        },
      })),
    });
  }
  const title = state.attributes.media_title;
  if (off || typeof title !== 'string' || !title) return { groups };
  const artist = state.attributes.media_artist;
  const reading: Reading = { title: text('wall_now_playing'), value: title, quiet: true };
  if (typeof artist === 'string' && artist) reading.note = artist;
  return { groups, reading };
};
