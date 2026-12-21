// The only module that loads texts. The `config_panel` section and its keys are
// cited by the documentation but their format is not described (B-30).
import { config_panel as english } from '../../../custom_components/zellige/translations/en.json';

import type { Hass, Localize } from './hass';

export type TextKey = keyof typeof english;

const DOMAIN = 'zellige';
const SECTION = 'config_panel';

export async function loadStrings(hass: Hass): Promise<Localize | undefined> {
  try {
    return await hass.loadBackendTranslation?.(SECTION, DOMAIN);
  } catch {
    return undefined;
  }
}

/** The text in the user's language, or in English: never a raw identifier. */
export function text(localize: Localize | undefined, key: TextKey): string {
  return localize?.(`component.${DOMAIN}.${SECTION}.${key}`) || english[key];
}
