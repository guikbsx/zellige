// Twin of custom_components/zellige/websocket/icons_get.py. Open to every account.
import type { Hass } from '../hass';

/** The most names the command takes in one question. */
export const ICONS_GET_MAX_NAMES = 200;

// What the command accepts; anything else would fail the whole question.
const ICON_NAME = /^(mdi:)?[a-z0-9]+(-[a-z0-9]+)*$/;
const ICON_NAME_MAX_LENGTH = 64;

export interface IconsGetResult {
  /** The path data of the icons found, by the name as asked. */
  icons: Record<string, string>;
}

/**
 * The SVG path data of Home Assistant's icons (`mdi:lightbulb`). An icon that
 * does not exist is absent: the caller draws its own then. Names the command
 * would refuse are left out of the question, and a long list goes in several.
 * Rejects when the command fails.
 */
export async function getIcons(hass: Hass, names: string[]): Promise<Record<string, string>> {
  const asked: string[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    if (seen.has(name) || name.length > ICON_NAME_MAX_LENGTH || !ICON_NAME.test(name)) continue;
    seen.add(name);
    asked.push(name);
  }

  const found: Record<string, string> = {};
  for (let start = 0; start < asked.length; start += ICONS_GET_MAX_NAMES) {
    const result = await hass.callWS?.<IconsGetResult>({
      type: 'zellige/icons/get',
      names: asked.slice(start, start + ICONS_GET_MAX_NAMES),
    });
    Object.assign(found, result?.icons);
  }
  return found;
}
