// What « Add dashboard » of Home Assistant offers under « Community dashboards » (B-39): a
// strategy that asks for a screen, and makes one panel view that holds the card.
import type { Hass } from '@zellige/shared/hass';
import { HOME_SCREEN_ID } from '@zellige/shared/layout';
import { Subscription } from '@zellige/shared/subscription';
import { LAYOUT_SUBSCRIBE, type LayoutEvent } from '@zellige/shared/websocket/layout-subscribe';

import { say } from './words';

export class ZelligeStrategy extends HTMLElement {
  static configRequired = true;

  // Nothing of the home changes what this dashboard holds.
  static registryDependencies: string[] = [];

  static async getConfigElement() {
    return document.createElement('zellige-card-strategy-editor');
  }

  // Asked before the screen is chosen: the title cannot be its name.
  static getCreateSuggestions() {
    return { title: 'Zellige', icon: 'mdi:view-grid' };
  }

  static async generate(config: { screen?: string }) {
    const card = { type: 'custom:zellige-card', screen: config.screen };
    return { views: [{ type: 'panel', cards: [card] }] };
  }
}

type Config = Record<string, unknown> & { screen?: string };

const STYLE =
  ':host{display:block;padding:8px 0}label{display:block}' +
  'select{display:block;box-sizing:border-box;width:100%;margin-top:8px;min-height:44px;' +
  'padding:0 8px;font:inherit}';

/** The choice of the screen, in the window of the strategy. */
export class ZelligeStrategyEditor extends HTMLElement {
  private config: Config | undefined;

  private homeAssistant: Hass | undefined;

  private screens: Array<{ id: string; name: string }> | undefined;

  private drawn = '';

  private readonly feed = new Subscription<LayoutEvent>(LAYOUT_SUBSCRIBE, (event) => {
    this.screens = event.layout.screens.map(({ id, name }) => ({ id, name }));
    this.draw();
  });

  setConfig(config: Config) {
    this.config = config;
    this.draw();
  }

  set hass(hass: Hass) {
    this.homeAssistant = hass;
    this.feed.update(hass);
    this.draw();
  }

  connectedCallback() {
    this.feed.update(this.homeAssistant);
    this.draw();
  }

  disconnectedCallback() {
    this.feed.stop();
  }

  private draw() {
    if (!this.config || !this.screens) return;
    const language = this.homeAssistant?.language;
    const options = [
      { id: '', name: say('card_choose', language) },
      ...this.screens,
      { id: HOME_SCREEN_ID, name: say('card_home', language) },
    ];
    const chosen = options.some(({ id }) => id === this.config!.screen) ? this.config.screen! : '';
    // `hass` comes at every change of the home: the list is left alone, open or not.
    const drawn = JSON.stringify([say('card_screen', language), options, chosen]);
    if (drawn === this.drawn) return;
    this.drawn = drawn;

    const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLE;
    const label = document.createElement('label');
    label.textContent = say('card_screen', language);
    const select = document.createElement('select');
    for (const { id, name } of options) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = name;
      option.disabled = id === '';
      option.selected = id === chosen;
      select.appendChild(option);
    }
    select.addEventListener('change', () => {
      this.config = { ...this.config, screen: select.value };
      this.dispatchEvent(
        new CustomEvent('config-changed', {
          detail: { config: this.config },
          bubbles: true,
          composed: true,
        }),
      );
    });
    label.appendChild(select);
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(style);
    root.appendChild(label);
  }
}
