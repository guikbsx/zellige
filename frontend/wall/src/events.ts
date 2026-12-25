// What happens now in the house, in front of the bar (specs/008, FR-019 and FR-020): the
// emergencies, someone at the door, the timers, an opening left open. Worked out from the states,
// for every screen; the lists of what to watch come from `zellige/rooms/subscribe`.
import { countdown, remaining } from '@zellige/shared/draw/templates/time';
import { clockText } from '@zellige/shared/draw/clock';
import type { Capsule } from '@zellige/shared/draw/row';
import type { Alert } from '@zellige/shared/draw/rooms';
import { nameOf } from '@zellige/shared/draw/shown';
import type { Hass, HassState } from '@zellige/shared/hass';
import type { Bar, Rooms } from '@zellige/shared/layout';
import type { Say } from '@zellige/shared/strings';

import { ALERT_ICON, ALERT_TEXT } from './alert';

/** How long a ring stays in front, and how long an opening is left before it counts. */
export const RING_FOR = 120_000;
export const LEFT_OPEN_AFTER = 600_000;

/** At most this many events stand in the bar; past that, two and « +N ». */
const SHOWN = 3;

export interface Happening {
  capsule: Capsule;
  kind: 'urgent' | 'doorbell' | 'timer' | 'opening';
  entityId: string;
  /** Under its name in the list. */
  detail: string;
}

/** When something began: the time today, the date before that. */
export function sinceText(hass: Hass, when: number): string {
  const date = new Date(when);
  return date.toDateString() === new Date().toDateString()
    ? clockText(hass, date)
    : date.toLocaleDateString(hass.language, { day: 'numeric', month: 'short' });
}

/** What happens, the most urgent first, and in how long it may differ (ms). */
export function happening(
  hass: Hass | undefined,
  rooms: Rooms | undefined,
  bar: Bar | undefined,
  alerts: Alert[],
  text: Say,
  now = Date.now(),
): { list: Happening[]; next: number | undefined } {
  const list: Happening[] = [];
  let next: number | undefined;
  const again = (ms: number) => (next = Math.min(next ?? ms, ms));
  const off: readonly string[] = bar?.events_off ?? [];
  const add = (
    kind: Happening['kind'],
    entityId: string,
    name: string,
    icon: string,
    detail: string,
    note?: string,
  ) => {
    const look = { urgent: 'urgent', doorbell: 'ring', timer: 'timer', opening: 'open' }[kind];
    list.push({
      kind,
      entityId,
      detail,
      capsule: {
        key: `event:${entityId}`,
        name,
        icon,
        look,
        go: true,
        command: undefined,
        unavailable: false,
        ...(note ? { note } : {}),
      },
    });
  };
  const states = hass?.states;
  if (!hass || !states) return { list, next };
  const changed = (state: HassState) => Date.parse(state.last_changed ?? '') || now;

  for (const alert of alerts) {
    const state = states[alert.entityId]!;
    add(
      'urgent',
      alert.entityId,
      text(ALERT_TEXT[alert.kind]),
      ALERT_ICON[alert.kind],
      text('wall_since_place', { where: alert.place, time: sinceText(hass, changed(state)) }),
    );
  }
  const later: Record<string, Array<[number, () => void]>> = {
    doorbell: [],
    timer: [],
    opening: [],
  };
  for (const { entity_id, kind } of rooms?.events ?? []) {
    const state = states[entity_id];
    if (!state) continue;
    if (kind === 'doorbell') {
      const rang = Date.parse(state.state);
      const age = now - rang;
      if (state.attributes.event_type !== 'ring' || !(age < RING_FOR)) continue;
      again(RING_FOR - age);
      later.doorbell!.push([
        rang,
        () =>
          add(
            'doorbell',
            entity_id,
            text('wall_ringing'),
            'doorbell',
            `${nameOf(hass, state)}, ${sinceText(hass, rang)}`,
          ),
      ]);
    } else if (kind === 'timer' && (state.state === 'active' || state.state === 'paused')) {
      if (state.state === 'active') again(1000);
      const left = countdown(remaining(state, now));
      later.timer!.push([
        changed(state),
        () =>
          add(
            'timer',
            entity_id,
            left,
            'timer',
            hass.formatEntityState?.(state) ?? state.state,
            nameOf(hass, state),
          ),
      ]);
    }
  }
  for (const { entity_id } of rooms?.openings ?? []) {
    const state = states[entity_id];
    if (state?.state !== 'on') continue;
    const since = changed(state);
    const age = now - since;
    if (age < LEFT_OPEN_AFTER) {
      again(LEFT_OPEN_AFTER - age);
      continue;
    }
    const minutes = Math.floor(age / 60_000);
    // Told again each minute.
    again(60_000 - (age % 60_000));
    const icon = state.attributes.device_class === 'window' ? 'window-open' : 'door-open';
    const duration =
      minutes < 60 ? `${minutes} min` : text('wall_since', { time: sinceText(hass, since) });
    later.opening!.push([
      since,
      () => add('opening', entity_id, nameOf(hass, state), icon, duration, duration),
    ]);
  }
  for (const [kind, found] of Object.entries(later)) {
    if (off.includes(kind)) continue;
    // The most recent first.
    for (const [, push] of found.sort((a, b) => b[0] - a[0])) push();
  }
  return { list, next };
}

/** The capsules that stand in front of the bar. */
export function frontCapsules(list: Happening[]): Capsule[] {
  const shown = list.length > SHOWN ? list.slice(0, SHOWN - 1) : list;
  const more = shown.length < list.length;
  // With others behind, the two in front share the width: « +N » is never off the screen.
  const capsules = shown.map(({ capsule }) =>
    more ? { ...capsule, look: `${capsule.look} short` } : capsule,
  );
  if (more) {
    capsules.push({
      key: 'more',
      name: `+${list.length - shown.length}`,
      icon: '',
      look: 'open',
      go: true,
      command: undefined,
      unavailable: false,
    });
  }
  return capsules;
}
