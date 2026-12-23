// The texts of the card, from the files of the integration. Home Assistant names the strategy
// before it hands anyone its `hass`: both languages travel with the script.
/// <reference types="vite/client" />
import { config_panel as english } from '../../../custom_components/zellige/translations/en.json';
import { config_panel as french } from '../../../custom_components/zellige/translations/fr.json';

export type Word = Extract<keyof typeof english, `card_${string}`>;

export const say = (key: Word, language: string = navigator.language): string =>
  (language.toLowerCase().indexOf('fr') === 0 ? french : english)[key];
