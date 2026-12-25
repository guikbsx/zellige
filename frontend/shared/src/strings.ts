// The only module that loads texts. The `config_panel` section and its keys are
// cited by the documentation but their format is not described (B-30).
import { config_panel as english } from '../../../custom_components/zellige/translations/en.json';

import type { Hass, Localize } from './hass';

export type TextKey = keyof typeof english;

/**
 * The values of the texts that carry `{…}`. Home Assistant formats a text with
 * its values or returns an error text, never the English one: asking for such a
 * text without them does not compile. A test keeps this list equal to the files.
 */
export const TEXT_VALUES = {
  wall_energy_day: ['value'],
  wall_energy_with: ['value'],
  energy_foot_charging: ['level'],
  energy_foot_giving: ['level'],
  energy_foot_rest: ['level'],
  energy_expected: ['value'],
  energy_hour: ['hour'],
  energy_at: ['hour', 'value'],
  energy_fossil: ['value', 'total'],
  energy_rate: ['value'],
  energy_cost_today: ['value'],
  wall_push_to: ['verb'],
  editor_search_readings: ['count'],
  wall_push_hint: ['verb'],
  wall_code_to: ['verb'],
  wall_changed_by: ['name'],
  wall_towards: ['state', 'value'],
  wall_it_is: ['value'],
  wall_since: ['time'],
  wall_since_place: ['where', 'time'],
  wall_installing_at: ['percent'],
  wall_version_to: ['from', 'to'],
  wall_measured: ['value'],
  wall_wanted: ['value'],
  editor_common_unreadable_one: ['count'],
  editor_common_unreadable_many: ['count'],
  editor_create_devices_one: ['count'],
  editor_create_devices_many: ['count'],
  editor_create_with_one: ['count'],
  editor_create_with_many: ['count'],
  editor_create_with_rooms: ['rooms', 'count'],
  editor_create_placed: ['what'],
  editor_create_page_tiles_one: ['count'],
  editor_create_page_tiles_many: ['count'],
  editor_create_page_free_one: ['count'],
  editor_create_page_free_many: ['count'],
  editor_create_why_all: ['count'],
  editor_create_unplaced_one: ['count', 'names'],
  editor_create_unplaced_many: ['count', 'names'],
  editor_create_noun_light_one: ['count'],
  editor_create_noun_light_many: ['count'],
  editor_create_noun_switch_one: ['count'],
  editor_create_noun_switch_many: ['count'],
  editor_create_noun_cover_one: ['count'],
  editor_create_noun_cover_many: ['count'],
  editor_create_noun_climate_one: ['count'],
  editor_create_noun_climate_many: ['count'],
  editor_create_noun_media_player_one: ['count'],
  editor_create_noun_media_player_many: ['count'],
  editor_create_noun_fan_one: ['count'],
  editor_create_noun_fan_many: ['count'],
  editor_create_noun_humidifier_one: ['count'],
  editor_create_noun_humidifier_many: ['count'],
  editor_create_noun_water_heater_one: ['count'],
  editor_create_noun_water_heater_many: ['count'],
  editor_create_noun_valve_one: ['count'],
  editor_create_noun_valve_many: ['count'],
  editor_create_noun_lock_one: ['count'],
  editor_create_noun_lock_many: ['count'],
  editor_create_noun_vacuum_one: ['count'],
  editor_create_noun_vacuum_many: ['count'],
  editor_create_noun_lawn_mower_one: ['count'],
  editor_create_noun_lawn_mower_many: ['count'],
  editor_create_noun_scene_one: ['count'],
  editor_create_noun_scene_many: ['count'],
  editor_create_noun_script_one: ['count'],
  editor_create_noun_script_many: ['count'],
  editor_settings_sleep_custom: ['seconds'],
  editor_device_name: ['name'],
  editor_settings_copy_name: ['name'],
  editor_settings_copy_numbered: ['name', 'number'],
  editor_delete_title: ['name'],
  editor_delete_pages_many: ['count'],
  editor_delete_links_many: ['count'],
  editor_delete_panel_one: ['names'],
  editor_delete_panel_many: ['names'],
  editor_regenerate_replaces: ['pages'],
  editor_regenerate_notice: ['name'],
  editor_regenerate_lost_one: ['names'],
  editor_regenerate_lost_many: ['count', 'names'],
  editor_regenerate_custom_many: ['count'],
  editor_list_edit_named: ['name'],
  editor_list_pages_one: ['count'],
  editor_list_pages_many: ['count'],
  editor_screen_more: ['count'],
  editor_screen_page_name: ['name', 'number'],
  editor_search_screen: ['name'],
  editor_search_screen_room: ['name'],
  editor_search_screen_rooms: ['name'],
  editor_search_among_many: ['count'],
  editor_search_filters_active: ['count'],
  editor_search_remove_filter: ['name'],
  editor_search_others_many: ['count'],
  editor_search_nothing_in: ['rooms'],
  editor_search_show_results_many: ['count'],
  editor_search_results_many: ['count'],
  editor_search_on_page: ['page'],
  editor_search_show: ['name'],
  editor_pages_delete_title: ['page'],
  editor_pages_delete_one: ['count'],
  editor_pages_delete_many: ['count'],
  editor_pages_moved: ['number', 'total'],
  editor_screen_select: ['name'],
  editor_screen_add: ['name'],
  editor_row_remove: ['name'],
  editor_row_move: ['name'],
  editor_handle_taken: ['name'],
  editor_handle_done: ['name', 'shape'],
  editor_home_rooms_one: ['count'],
  editor_home_rooms_many: ['count'],
  editor_home_show: ['name'],
  editor_home_unreadable_one: ['count'],
  editor_home_unreadable_many: ['count'],
  editor_screen_removed: ['name'],
  editor_tile_blocked_occupied: ['name'],
  editor_place_full_title: ['page'],
  editor_place_full_all: ['count', 'name', 'page'],
  editor_place_full_size: ['name', 'page'],
  editor_place_page: ['page'],
  editor_place_page_detail: ['count', 'name', 'size'],
  editor_place_shrink: ['tile'],
  editor_place_shrink_detail: ['from', 'lost', 'name', 'tile', 'to'],
  editor_place_new_page_detail: ['name'],
  editor_place_confirm: ['name'],
  editor_pickers_icon_start: ['name'],
  editor_drag_title: ['name'],
  editor_drag_now_place: ['col', 'name', 'row'],
  editor_drag_now_swap: ['name', 'other'],
  editor_drag_now_other_size: ['name', 'other'],
  editor_drag_now_straddle: ['name'],
  editor_drag_now_outside: ['name'],
  editor_drag_now_same: ['name'],
  editor_drag_now_page: ['name', 'page'],
  editor_drag_now_full: ['name', 'page'],
  editor_drag_started: ['name'],
  editor_drag_done_place: ['name'],
  editor_drag_done_swap: ['name', 'other'],
  editor_drag_done_page: ['name', 'page'],
  editor_order_places: ['used', 'max'],
  editor_order_up: ['name'],
  editor_order_down: ['name'],
  editor_order_started: ['name', 'position', 'total'],
  editor_order_position: ['name', 'position', 'total'],
  editor_order_position_page: ['name', 'page', 'position', 'total'],
  editor_order_moved: ['name', 'position', 'total'],
  editor_order_resize_full: ['name', 'page', 'max'],
  editor_panels_waiting_screen: ['screen'],
  editor_panels_arrived_screen: ['name', 'screen'],
  editor_panels_arrived_idle: ['name'],
  editor_panels_shows: ['screen'],
  editor_panels_delete_named: ['name'],
  editor_panels_delete_title: ['name'],
  editor_panels_delete_keeps: ['screen'],
  editor_panels_dissociate_named: ['name'],
  editor_panels_default_name: ['number'],
  editor_panels_offline_since: ['ago'],
  editor_panels_seen: ['name', 'ago'],
  editor_panels_online_many: ['count'],
  editor_panels_known_many: ['count'],
  editor_panels_ago_seconds: ['count'],
  editor_panels_ago_minutes: ['count'],
  editor_panels_ago_hours: ['count'],
  editor_panels_ago_days: ['count'],
  editor_dashboard_open_named: ['name'],
  editor_delete_dashboard_one: ['names'],
  editor_delete_dashboard_many: ['names'],
  editor_delete_dashboard_kept_one: ['names'],
  editor_delete_dashboard_kept_many: ['names'],
  editor_suggest_banner_one: ['count'],
  editor_suggest_banner_many: ['count'],
  editor_suggest_banner_new_one: ['count'],
  editor_suggest_banner_new_many: ['count'],
  editor_suggest_banner_unreachable_one: ['count'],
  editor_suggest_banner_unreachable_many: ['count'],
  editor_suggest_banner_gone_one: ['count'],
  editor_suggest_banner_gone_many: ['count'],
  editor_suggest_pending_one: ['count'],
  editor_suggest_pending_many: ['count'],
  editor_suggest_new_since: ['ago'],
  editor_suggest_place: ['page', 'size'],
  editor_suggest_place_end: ['page', 'size'],
  editor_suggest_unreachable: ['ago', 'page'],
  editor_suggest_gone: ['page'],
  editor_suggest_target: ['name'],
  editor_suggest_ignored_one: ['count'],
  editor_suggest_ignored_many: ['count'],
  editor_reason_adjusted_often: ['count'],
  editor_reason_large_limit: ['count'],
  editor_phone_devices_count: ['count'],
  editor_phone_suggestions_count: ['count'],
  wall_connection_last: ['time'],
  wall_page_of: ['page', 'total'],
  editor_bar_up: ['name'],
  wall_back_to: ['name'],
  wall_alert_more: ['count'],
  wall_lamps_on_one: ['on', 'total'],
  wall_lamps_on_many: ['on', 'total'],
  wall_segment: ['number'],
  wall_sockets_one: ['count'],
  wall_sockets_many: ['count'],
  wall_open_room: ['name'],
  wall_plays_with: ['name'],
  wall_alone: ['name'],
  wall_clean_one: ['count'],
  wall_clean_many: ['count'],
  wall_room_number: ['number'],
  wall_battery: ['value'],
  wall_ends_at: ['value'],
  wall_of: ['value'],
  wall_range: ['min', 'max'],
  wall_by: ['value'],
  wall_items_one: ['count'],
  wall_items_many: ['count'],
  wall_now_until: ['value'],
  wall_next_event: ['value'],
} as const;
export type TextValues = {
  [Key in keyof typeof TEXT_VALUES]: Record<(typeof TEXT_VALUES)[Key][number], string | number>;
};
export type ValuedKey = keyof TextValues;
export type PlainKey = Exclude<TextKey, ValuedKey>;

/** Whether the files have a text under this key: for the keys that are built from a name. */
export const hasText = (key: string): key is TextKey => key in english;

/** How the interface asks for a text: by its key, and its values when it has some. */
export interface Say {
  (key: PlainKey): string;
  <Key extends ValuedKey>(key: Key, values: TextValues[Key]): string;
}

const DOMAIN = 'zellige';
const SECTION = 'config_panel';

export async function loadStrings(hass: Hass): Promise<Localize | undefined> {
  try {
    return await hass.loadBackendTranslation?.(SECTION, DOMAIN);
  } catch {
    return undefined;
  }
}

/** Put the values in a text of the files, as Home Assistant would. */
export function fill(template: string, values?: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole: string, name: string) =>
    values && name in values ? String(values[name]) : whole,
  );
}

/** The text in the user's language, or in English: never a raw identifier. */
export function text(localize: Localize | undefined, key: PlainKey): string;
export function text<Key extends ValuedKey>(
  localize: Localize | undefined,
  key: Key,
  values: TextValues[Key],
): string;
export function text(
  localize: Localize | undefined,
  key: TextKey,
  values?: Record<string, string | number>,
): string {
  const full = `component.${DOMAIN}.${SECTION}.${key}`;
  const found = values ? localize?.(full, values) : localize?.(full);
  return found || fill(english[key], values);
}

/** `text` for one language, as a function to hand to the parts that write words. */
export function sayer(localize: () => Localize | undefined): Say {
  return ((key: TextKey, values?: Record<string, string | number>) =>
    text(localize(), key as never, values as never)) as Say;
}
