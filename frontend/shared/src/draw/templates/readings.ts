// Sensors, detectors, counters and updates (specs/008, FR-029 and FR-032): what is read, and
// the little that can be asked.
import type { HassState } from '../../hass';

import { stateWord, type Template, type View } from './types';
import { figureOf } from './value';

/** What a detector finds that cannot wait, and what only asks for a look. */
const DANGER = ['smoke', 'gas', 'carbon_monoxide', 'moisture', 'safety'];
const WARNING = ['problem', 'battery', 'tamper'];

const reading: Template = ({ hass, state, text }) => {
  const view: View = {
    word: stateWord(hass, state),
    active: false,
    reading: true,
    tap: 'sheet',
    circle: 'sheet',
    action: { label: text('wall_show'), icon: 'tap-to-run' },
    sheet: true,
  };
  // A date or a text begins with digits too: only a whole number is written large.
  const current = state.state.trim() ? Number(state.state) : NaN;
  if (Number.isFinite(current)) view.figure = figureOf(hass, state, current);
  return view;
};

export const sensor: Template = reading;

export const detector: Template = ({ hass, state, text }) => {
  const on = state.state === 'on';
  const kind = String(state.attributes.device_class);
  return {
    word: stateWord(hass, state),
    active: on,
    written: true,
    danger: on && DANGER.indexOf(kind) >= 0,
    alert: on && WARNING.indexOf(kind) >= 0,
    unlit: on && WARNING.indexOf(kind) >= 0,
    tap: 'sheet',
    circle: 'sheet',
    action: { label: text('wall_show'), icon: 'tap-to-run' },
    sheet: true,
  };
};

export const counter: Template = (context) => ({
  ...reading(context),
  action: { label: context.text('wall_adjust'), icon: 'number' },
});

/** Where an update stands: Home Assistant says « off » for up to date and for skipped. */
export function updateOf(state: HassState) {
  const { attributes } = state;
  const busy = !!attributes.in_progress;
  const skipped =
    state.state === 'off' &&
    !!attributes.latest_version &&
    attributes.skipped_version === attributes.latest_version;
  const percent =
    busy && typeof attributes.update_percentage === 'number'
      ? Math.round(attributes.update_percentage)
      : undefined;
  return { busy, skipped, percent };
}

export const update: Template = ({ state, text }) => {
  const { busy, skipped, percent } = updateOf(state);
  return {
    word: busy
      ? percent === undefined
        ? text('wall_installing')
        : text('wall_installing_at', { percent })
      : text(
          skipped
            ? 'wall_update_skipped'
            : state.state === 'on'
              ? 'wall_update_available'
              : 'wall_update_current',
        ),
    active: busy || state.state === 'on',
    unlit: true,
    written: true,
    busy,
    tap: 'sheet',
    circle: 'sheet',
    action: { label: text('wall_show'), icon: 'tap-to-run' },
    sheet: true,
  };
};
