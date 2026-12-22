import type { Plugin } from 'vite';

export function filterTexts(texts: Record<string, string>, keep: string[]): Record<string, string>;

export function surfaceTexts(keep: string[]): Plugin;
