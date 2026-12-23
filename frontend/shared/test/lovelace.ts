// The dashboards of a Home Assistant that answers as it does: `lovelace/dashboards/*` of
// helpers/collection.py and `lovelace/config*` of components/lovelace/websocket.py.
import type { Hass } from '../src/hass';

export interface FakeDashboard {
  id: string;
  url_path: string;
  title: string;
  mode: string;
  [key: string]: unknown;
}

export class FakeLovelace {
  dashboards: FakeDashboard[] = [];

  /** The configuration of each, by address; absent: Home Assistant has none to give. */
  readonly configs = new Map<string, unknown>();

  /** The commands Home Assistant refuses. */
  readonly refuse = new Set<string>();

  /** The writes received, whole. */
  readonly writes: Array<Record<string, unknown>> = [];

  add(url_path: string, config: unknown, extra: Partial<FakeDashboard> = {}) {
    const id = url_path.replace(/-/g, '_');
    this.dashboards.push({ id, url_path, title: url_path, mode: 'storage', ...extra });
    if (config !== undefined) this.configs.set(url_path, config);
  }

  readonly answer = async (message: Record<string, unknown>): Promise<unknown> => {
    const type = message.type as string;
    const url = message.url_path as string;
    const reading = type === 'lovelace/dashboards/list' || type === 'lovelace/config';
    if (!reading) this.writes.push(message);
    if (this.refuse.has(type)) throw { code: 'unknown_error' };
    if (type === 'lovelace/dashboards/list') return this.dashboards.map((one) => ({ ...one }));
    if (type === 'lovelace/config') {
      if (!this.configs.has(url)) throw { code: 'config_not_found' };
      return this.configs.get(url);
    }
    if (type === 'lovelace/dashboards/create') {
      if (this.dashboards.some((one) => one.url_path === url)) {
        throw { code: 'home_assistant_error', translation_key: 'url_already_exists' };
      }
      const data: Record<string, unknown> = { ...message };
      delete data.type;
      this.add(url, undefined, data as Partial<FakeDashboard>);
      return this.dashboards[this.dashboards.length - 1];
    }
    if (type === 'lovelace/config/save') {
      this.configs.set(url, message.config);
      return null;
    }
    if (type === 'lovelace/dashboards/delete') {
      const at = this.dashboards.findIndex((one) => one.id === message.dashboard_id);
      if (at < 0) throw { code: 'not_found' };
      this.configs.delete(this.dashboards[at]!.url_path);
      this.dashboards.splice(at, 1);
      return undefined;
    }
    throw { code: 'unknown_command' };
  };

  readonly hass = { callWS: this.answer } as unknown as Hass;
}
