// The part of Home Assistant's `hass` object that Zellige reads. Home Assistant
// publishes no types for it, and any field can be missing while it starts.
export type Localize = (key: string) => string;

export interface Hass {
  language?: string;
  localize?: Localize;
  loadBackendTranslation?: (category: string, integration?: string) => Promise<Localize>;
  themes?: { darkMode?: boolean };
}

// What Home Assistant passes to a panel as `panel`; `config` is what Zellige
// registered.
export interface PanelInfo {
  config?: { version?: string };
}
