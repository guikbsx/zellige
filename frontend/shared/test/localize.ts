// The `localize` of Home Assistant, as far as the interface can tell: it formats every text
// as ICU, so a `{name}` asked without its value is an error text (not empty, so the
// English fallback does not apply), and a key it does not know is empty.
import english from '../../../custom_components/zellige/translations/en.json';
import french from '../../../custom_components/zellige/translations/fr.json';
import type { Localize } from '../src/hass';

const PREFIX = 'component.zellige.config_panel.';

export function homeAssistantLocalize(language: 'en' | 'fr' = 'en'): Localize {
  const strings: Record<string, string> = (language === 'fr' ? french : english).config_panel;
  return (key, values) => {
    const template = key.startsWith(PREFIX) ? strings[key.slice(PREFIX.length)] : undefined;
    if (template === undefined) return '';
    let missing: string | undefined;
    const formatted = template.replace(/\{(\w+)\}/g, (whole: string, name: string) => {
      if (values && name in values) return String(values[name]);
      missing = name;
      return whole;
    });
    return missing === undefined
      ? formatted
      : `Translation Error: the variable "${missing}" was not provided to "${template}"`;
  };
}
