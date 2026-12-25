// The part of Home Assistant's `hass` object that Zellige reads. Home Assistant
// publishes no types for it, and any field can be missing while it starts.
/** Home Assistant formats every text as ICU: a `{name}` asked without its value is an error text, not a gap. */
export type Localize = (key: string, values?: Record<string, string | number>) => string;

export interface HassState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed?: string;
}

export type States = Record<string, HassState | undefined>;

export interface HassConnection {
  subscribeMessage: <T>(
    callback: (event: T) => void,
    message: { type: string },
    options?: { resubscribe?: boolean },
  ) => Promise<() => void | Promise<void>>;
  /** Of the connection library: tries again now, without waiting for its delay. */
  reconnect?: (force?: boolean) => void | Promise<void>;
}

export interface Hass {
  states?: States;
  language?: string;
  locale?: { language?: string; time_format?: string };
  connected?: boolean;
  user?: { is_admin?: boolean };
  connection?: HassConnection;
  localize?: Localize;
  loadBackendTranslation?: (
    category: string,
    integrations?: string | string[],
  ) => Promise<Localize>;
  /** `state` formats another state than the entity's. */
  formatEntityState?: (stateObj: HassState, state?: string) => string;
  formatEntityAttributeValue?: (stateObj: HassState, attribute: string, value?: unknown) => string;
  formatEntityName?: (
    stateObj: HassState,
    name: Array<{ type: 'device' | 'entity' | 'area' }>,
    options?: { separator?: string },
  ) => string;
  callService?: (
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: Record<string, unknown>,
    notifyOnError?: boolean,
    returnResponse?: boolean,
  ) => Promise<unknown>;
  callWS?: <T>(message: Record<string, unknown>) => Promise<T>;
  themes?: { darkMode?: boolean };
  /** The registry as the interface holds it; only the platform is read, by the energy. */
  entities?: Record<string, { platform?: string }>;
  config?: { currency?: string };
}

// What Home Assistant passes to a panel as `panel`; `config` is what Zellige
// registered.
export interface PanelInfo {
  config?: { version?: string };
}
