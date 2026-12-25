// What a full screen has to ask Home Assistant for, beyond the state of its
// entity: the items of a list, the events of a day, the forecast. Nothing is
// asked again until the state of the entity changes.
import { domainOf } from '@zellige/shared/domains';
import type { Hass, HassState } from '@zellige/shared/hass';

export type Loader = (hass: Hass, state: HassState) => Promise<unknown>;

// WeatherEntityFeature of Home Assistant.
const DAILY = 1;
const HOURLY = 2;
const TWICE_DAILY = 4;

interface Answer {
  response?: Record<string, { events?: unknown[]; forecast?: unknown[] }>;
}

const local = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ` +
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:00`;

async function respond(
  hass: Hass,
  domain: string,
  service: string,
  data: Record<string, unknown>,
  entityId: string,
) {
  const answer = (await hass.callService?.(domain, service, data, undefined, false, true)) as
    Answer | undefined;
  return answer?.response?.[entityId];
}

const LOADERS: Record<string, Loader> = {
  async todo(hass, state) {
    const answer = await hass.callWS?.<{ items?: unknown[] }>({
      type: 'todo/item/list',
      entity_id: state.entity_id,
    });
    return answer?.items ?? [];
  },
  async calendar(hass, state) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const day = await respond(
      hass,
      'calendar',
      'get_events',
      { entity_id: state.entity_id, start_date_time: local(start), end_date_time: local(end) },
      state.entity_id,
    );
    return day?.events ?? [];
  },
  async weather(hass, state) {
    const features = Number(state.attributes.supported_features ?? 0);
    const ask = async (type: string | undefined) => {
      if (!type) return [];
      const answer = await respond(
        hass,
        'weather',
        'get_forecasts',
        { entity_id: state.entity_id, type },
        state.entity_id,
      );
      return answer?.forecast ?? [];
    };
    const daily = features & DAILY ? 'daily' : features & TWICE_DAILY ? 'twice_daily' : undefined;
    const [days, hours] = await Promise.all([
      ask(daily),
      ask(features & HOURLY ? 'hourly' : undefined),
    ]);
    return { days, hours, twice: daily === 'twice_daily' };
  },
};

export const loaderFor = (entityId: string): Loader | undefined => LOADERS[domainOf(entityId)];
