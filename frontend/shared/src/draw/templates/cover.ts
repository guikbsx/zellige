// The shutters, garages, gates and valves (docs/produit/domaines.md). Closing
// and stopping start at a tap. Opening a garage, a gate, a door or a valve that
// is closed asks for a gauge pushed to the top (FR-011), on the tile or on its
// full screen; once open, the position is free.
import { domainOf } from '../../domains';
import type { HassState } from '../../hass';
import { hasIcon, iconName } from '../../icons';
import { sceneKind } from '../scene';

import type { Command } from '../commands';
import { COLD } from './climate';
import { type Action, type Button, number, stateWord, type Template, type View } from './types';

// CoverEntityFeature and ValveEntityFeature of Home Assistant agree on these.
export const OPEN = 1;
export const CLOSE = 2;
export const SET_POSITION = 4;
export const STOP = 8;

/** The device classes that open onto the outside: they follow the risky way. */
const ACCESS = ['garage', 'gate', 'door'];

export const guarded = (domain: string, state: HassState) =>
  domain === 'valve' || ACCESS.indexOf(String(state.attributes.device_class)) >= 0;

export const features = (state: HassState) => number(state.attributes.supported_features, 0);

export function position(state: HassState): number | undefined {
  const { current_position: current } = state.attributes;
  if (state.state === 'closed') return 0;
  return typeof current === 'number' ? Math.min(100, Math.max(0, Math.round(current))) : undefined;
}

type Move = 'open' | 'close' | 'stop';

const MOVING = ['opening', 'closing'];

export function move(entityId: string, kind: Move): Command {
  const domain = domainOf(entityId);
  const wanted = kind === 'open' ? 'opening' : 'closing';
  return {
    entityId,
    domain,
    service: `${kind}_${domain === 'cover' ? 'cover' : 'valve'}`,
    expected: kind === 'stop' ? {} : { state: wanted },
    done: (state) =>
      kind === 'stop'
        ? MOVING.indexOf(state.state) < 0
        : [wanted, kind === 'open' ? 'open' : 'closed'].indexOf(state.state) >= 0,
  };
}

export function placed(entityId: string, part: number): Command {
  const domain = domainOf(entityId);
  const wanted = Math.round(part);
  return {
    entityId,
    domain,
    service: `set_${domain === 'cover' ? 'cover' : 'valve'}_position`,
    data: { position: wanted },
    expected: { state: wanted === 0 ? 'closed' : 'open', attributes: { current_position: wanted } },
    done: (state) => Math.abs(number(state.attributes.current_position, -999) - wanted) <= 2,
  };
}

/** What a device can do toward open and closed, from what it declares. */
export function directions(entityId: string, state: HassState) {
  const declared = features(state);
  const positioned = (declared & SET_POSITION) !== 0;
  const open =
    declared & OPEN ? move(entityId, 'open') : positioned ? placed(entityId, 100) : undefined;
  const close =
    declared & CLOSE ? move(entityId, 'close') : positioned ? placed(entityId, 0) : undefined;
  const stop = declared & STOP ? move(entityId, 'stop') : undefined;
  return { open, close, stop, positioned: positioned && position(state) !== undefined };
}

// The drawing of the open and of the closed device, where the set has both.
export function drawing(state: HassState, open: boolean) {
  const name = iconName(domainOf(state.entity_id), String(state.attributes.device_class));
  const variant = (suffix: string) => (hasIcon(`${name}-${suffix}`) ? `${name}-${suffix}` : name);
  return open ? variant('open') : variant('closed');
}

export const opening: Template = ({ hass, entityId, state, text }) => {
  const domain = domainOf(entityId);
  const risky = guarded(domain, state);
  const here = position(state);
  const { open, close, stop, positioned } = directions(entityId, state);
  const moving = MOVING.indexOf(state.state) >= 0;
  const shut = state.state === 'closed';
  const free = state.state === 'open';
  const lit = free || moving;

  const view: View = {
    word: stateWord(hass, state),
    active: lit,
    icon: drawing(state, lit),
    sheet: true,
    beside: true,
  };
  const water = domain === 'valve' && state.attributes.device_class === 'water';
  if (water) view.tint = COLD;
  if (here !== undefined) view.figure = { value: String(here), unit: '%' };

  const act = (command: Command | undefined, label: Action) => {
    if (!command) return;
    view.tap = command;
    view.circle = command;
    view.action = label;
  };
  const ways = {
    open: { label: text('wall_open'), icon: 'ui-up' },
    close: { label: text('wall_close'), icon: 'ui-down' },
    stop: { label: text('wall_stop'), icon: 'media-stop' },
  };
  if (moving && stop) act(stop, ways.stop);
  else if (free) act(close, ways.close);
  else if (shut) {
    if (!risky) act(open, ways.open);
    else if (open) {
      view.tap = 'sheet';
      view.circle = 'sheet';
      view.chevron = true;
    }
  } else if (moving) {
    // Back the way it came is always safe; further on only when it is no risk.
    if (state.state === 'opening') act(close, ways.close);
    else if (!risky) act(open, ways.open);
    else if (open) {
      view.tap = 'sheet';
      view.circle = 'sheet';
    }
  } else {
    view.tap = 'sheet';
    view.circle = 'sheet';
  }

  if (domain === 'cover') {
    const kind = sceneKind(domain, state.attributes.device_class);
    const part = here !== undefined ? here / 100 : shut ? 0 : 1;
    const tilt = state.attributes.current_tilt_position;
    view.scene = {
      kind,
      // An awning covers as it opens; everything else uncovers.
      closed: kind === 'awning' ? part : 1 - part,
      ...(typeof tilt === 'number' ? { tilt: tilt / 100 } : {}),
    };
  }

  if (!open && !close) return view;
  // Closed, or on its way, a guarded device opens by the push alone.
  const pushOnly = risky && !free;
  const ends = (part: number) => (part >= 1 ? open : part <= 0 ? close : undefined);
  if (pushOnly && shut && open) {
    view.ask = text('wall_push_to', {
      verb: text(water ? 'wall_open_water' : 'wall_open').toLocaleLowerCase(hass.language),
    });
  }
  // A guarded way is asked for below, not offered beside the others.
  if (domain === 'cover' && !(pushOnly && shut)) {
    view.buttons = [
      ...(open && !pushOnly
        ? [{ label: ways.open.label, icon: ways.open.icon, command: open }]
        : []),
      ...(stop ? [{ label: ways.stop.label, icon: ways.stop.icon, command: stop }] : []),
      ...(close ? [{ label: ways.close.label, icon: ways.close.icon, command: close }] : []),
    ] as Button[];
  }
  view.gauge = {
    label: text('wall_opening'),
    value: here !== undefined ? here / 100 : free ? 1 : 0,
    step: positioned ? 0.1 : 1,
    pushOnly,
    figure: (part) => ({ value: String(Math.round(part * 100)), unit: '%' }),
    set: (part) => {
      if (pushOnly) return part >= 1 ? open : undefined;
      return positioned ? placed(entityId, part * 100) : ends(part);
    },
  };
  return view;
};
