import { climate } from './climate';
import { fallback } from './fallback';
import { light } from './light';
import { plug } from './switch';
import type { Template } from './types';

const TEMPLATES: Record<string, Template> = { climate, light, switch: plug };

export const templateFor = (domain: string): Template => TEMPLATES[domain] ?? fallback;
