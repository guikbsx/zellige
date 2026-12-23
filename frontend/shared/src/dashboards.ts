// The dashboards of Home Assistant that show a screen (specs/007, contracts/dashboards.md):
// reading them, making one, deleting those that go with a screen. The only module that speaks
// their commands: Home Assistant documents none of them. When one fails, the reader shows no
// badge and the maker says how to add a dashboard by hand (FR-038). Zellige keeps nothing:
// what is shown is what Home Assistant holds.
import type { Hass } from './hass';
import { call } from './websocket/call';

const CARD = 'custom:zellige-card';
const STRATEGY = 'custom:zellige';

/** The overview Home Assistant opens on: never deleted by Zellige, whatever it holds. */
const DEFAULT_DASHBOARD = 'lovelace';

export interface DashboardRef {
  id: string;
  url_path: string;
  title: string;
  /** `storage` for one made in the pages of Home Assistant: the only kind that can be deleted. */
  mode: string;
  /** The screens it shows, by the card or the strategy of Zellige. */
  screens: string[];
  /** It holds nothing else than one of them. */
  only: boolean;
}

export interface DashboardOptions {
  title: string;
  /** `mdi:sofa`; empty, Home Assistant gives its own. */
  icon: string;
  sidebar: boolean;
  adminOnly: boolean;
}

type Thing = Record<string, unknown>;

const isThing = (value: unknown): value is Thing =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const empty = (value: unknown) => Array.isArray(value) && value.length === 0;

/** A value written beside what is looked at: text, a number, a choice, or an empty list. */
const slight = (value: unknown) => typeof value !== 'object' || value === null || empty(value);

/** Every screen a card of Zellige shows, wherever the card stands: stacks and sections too. */
function cardsIn(value: unknown, found: string[]) {
  if (Array.isArray(value)) value.forEach((one) => cardsIn(one, found));
  if (!isThing(value)) return;
  if (value.type === CARD && typeof value.screen === 'string') found.push(value.screen);
  else Object.keys(value).forEach((key) => cardsIn(value[key], found));
}

/** Nothing beside `key`, save words, numbers and empty lists. */
const nothingBut = (thing: Thing, key: string) =>
  Object.keys(thing).every((other) => other === key || slight(thing[other]));

// One strategy of Zellige, or one view holding the card alone: anything the person added keeps
// the dashboard from being deleted with the screen.
function read(config: unknown): { screens: string[]; only: boolean } {
  if (!isThing(config)) return { screens: [], only: false };
  const { strategy, views } = config;
  if (isThing(strategy)) {
    const screen = strategy.type === STRATEGY ? strategy.screen : undefined;
    return typeof screen === 'string'
      ? { screens: [screen], only: nothingBut(config, 'strategy') }
      : { screens: [], only: false };
  }
  const screens: string[] = [];
  cardsIn(views, screens);
  const view = Array.isArray(views) && views.length === 1 ? (views[0] as unknown) : undefined;
  const cards = isThing(view) && Array.isArray(view.cards) ? view.cards : [];
  const only =
    isThing(view) &&
    cards.length === 1 &&
    isThing(cards[0]) &&
    cards[0].type === CARD &&
    nothingBut(view, 'cards') &&
    nothingBut(config, 'views');
  return { screens: screens.filter((one, at) => screens.indexOf(one) === at), only };
}

/** The dashboards that show a screen of Zellige. Never rejects: what cannot be read is not shown. */
export async function listDashboards(hass: Hass): Promise<DashboardRef[]> {
  try {
    const all = await call<Array<Omit<DashboardRef, 'screens' | 'only'>>>(hass, {
      type: 'lovelace/dashboards/list',
    });
    const found = await Promise.all(
      all.map(async ({ id, url_path, title, mode }) => {
        const config = await call<unknown>(hass, { type: 'lovelace/config', url_path }).catch(
          () => undefined,
        );
        return { id, url_path, title, mode, ...read(config) };
      }),
    );
    return found.filter((one) => one.screens.length > 0);
  } catch {
    return [];
  }
}

export const dashboardsOf = (all: DashboardRef[], screenId: string) =>
  all.filter((one) => one.screens.indexOf(screenId) >= 0);

/** Those that may go with the screen: they show it and nothing else (FR-037). */
export const removableDashboards = (all: DashboardRef[], screenId: string) =>
  dashboardsOf(all, screenId).filter(
    (one) =>
      one.only &&
      one.screens.length === 1 &&
      one.mode === 'storage' &&
      one.url_path !== DEFAULT_DASHBOARD,
  );

const remove = (hass: Hass, id: string) =>
  call(hass, { type: 'lovelace/dashboards/delete', dashboard_id: id });

/** How many addresses are tried before giving up. */
const TRIES = 20;

/**
 * A dashboard that shows one screen. Its address is `zellige-<screen>`: Home Assistant asks for
 * a dash in it. If the card cannot be saved, the empty dashboard goes. Answers the address.
 */
export async function createDashboard(
  hass: Hass,
  screenId: string,
  { title, icon, sidebar, adminOnly }: DashboardOptions,
): Promise<string> {
  const base = `zellige-${screenId.replace(/^_/, '').replace(/_/g, '-')}`;
  for (let turn = 1; ; turn += 1) {
    const url_path = turn === 1 ? base : `${base}-${turn}`;
    let id: string;
    try {
      ({ id } = await call<{ id: string }>(hass, {
        type: 'lovelace/dashboards/create',
        url_path,
        title: title.trim(),
        ...(icon.trim() ? { icon: icon.trim() } : {}),
        show_in_sidebar: sidebar,
        require_admin: adminOnly,
        mode: 'storage',
      }));
    } catch (error) {
      const taken = (error as { translation_key?: string }).translation_key;
      if (taken === 'url_already_exists' && turn < TRIES) continue;
      throw error;
    }
    try {
      const card = { type: CARD, screen: screenId };
      await call(hass, {
        type: 'lovelace/config/save',
        url_path,
        config: { views: [{ type: 'panel', cards: [card] }] },
      });
    } catch (error) {
      await remove(hass, id).catch(() => undefined);
      throw error;
    }
    return url_path;
  }
}

/**
 * Delete the dashboards chosen when the screen was deleted, read again first: one where
 * something was added meanwhile is kept. A refusal is left to the pages of Home Assistant.
 */
export async function removeDashboards(hass: Hass, screenId: string, ids: string[]) {
  const still = removableDashboards(await listDashboards(hass), screenId);
  for (const { id } of still) {
    if (ids.indexOf(id) >= 0) await remove(hass, id).catch(() => undefined);
  }
}
