// The time of day as the account writes it.
import type { Hass } from '@zellige/shared/hass';

export function clockText(hass: Hass | undefined, now: Date): string {
  const format = hass?.locale?.time_format;
  const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  if (format === '12' || format === '24') options.hour12 = format === '12';
  const language = hass?.locale?.language ?? hass?.language;
  return new Intl.DateTimeFormat(language, options).format(now);
}
