import { action } from './action';
import { alarm } from './alarm';
import { climate } from './climate';
import { opening } from './cover';
import { fallback } from './fallback';
import { light } from './light';
import { lock, siren } from './lock';
import { plug } from './switch';
import type { Template } from './types';

const TEMPLATES: Record<string, Template> = {
  alarm_control_panel: alarm,
  button: action,
  climate,
  cover: opening,
  input_button: action,
  light,
  lock,
  scene: action,
  script: action,
  siren,
  switch: plug,
  valve: opening,
};

export const templateFor = (domain: string): Template => TEMPLATES[domain] ?? fallback;
