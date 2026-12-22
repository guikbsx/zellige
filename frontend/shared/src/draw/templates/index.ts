import { action } from './action';
import { alarm } from './alarm';
import { climate, waterHeater } from './climate';
import { opening } from './cover';
import { fallback } from './fallback';
import { image } from './image';
import { calendar, todo, weather } from './list';
import { fan, humidifier, light } from './light';
import { lock, siren } from './lock';
import { media } from './media';
import { mower, vacuum } from './robot';
import { selector } from './selector';
import { automation, plug, remote, virtual } from './switch';
import { clock, timer } from './time';
import type { Template } from './types';
import { value } from './value';

const TEMPLATES: Record<string, Template> = {
  alarm_control_panel: alarm,
  automation,
  button: action,
  calendar,
  camera: image,
  climate,
  cover: opening,
  fan,
  humidifier,
  image,
  input_boolean: virtual,
  input_button: action,
  input_datetime: clock,
  input_number: value,
  input_select: selector,
  lawn_mower: mower,
  light,
  lock,
  media_player: media,
  number: value,
  remote,
  scene: action,
  script: action,
  select: selector,
  siren,
  switch: plug,
  time: clock,
  timer,
  todo,
  vacuum,
  valve: opening,
  water_heater: waterHeater,
  weather,
};

export const templateFor = (domain: string): Template => TEMPLATES[domain] ?? fallback;
