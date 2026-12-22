// The colours of the editor: Citron, in light or in dark as Home Assistant is (B-29), with the
// colour of the installation. They are the paper and the ink of the wall, under names of their
// own: the preview sets the tokens of the screen it draws, which are not those of the editor.
import { themeTokens } from '@zellige/shared/theme';

/** What the text of the editor reads on, and the colours it is written in (FR-055). */
export function editorTokens(dark: boolean, color: string): Record<string, string> {
  const wall = themeTokens(dark, color);
  return {
    '--ed-bg': wall['--paper']!,
    '--ed-surface': wall['--tile']!,
    // Under a preview: a little off the paper, so the page drawn on it stands out.
    '--ed-well': dark ? '#0a0b09' : '#e9eae4',
    '--ed-text': wall['--ink']!,
    '--ed-muted': wall['--sub']!,
    '--ed-line': wall['--line']!,
    // Between two rows and under a bar: quieter than the border of a control.
    '--ed-hairline': dark ? wall['--edge']! : wall['--line']!,
    '--ed-accent': wall['--accent']!,
    '--ed-accent-edge': wall['--accent-stripe']!,
    '--ed-on-accent': wall['--on-accent']!,
    '--ed-danger': wall['--warn']!,
    '--ed-saved': dark ? '#8bd5a8' : '#1c6f45',
    '--ed-notice-bg': dark ? '#3b2d12' : '#fbefd9',
    '--ed-notice-text': dark ? '#f6d48a' : '#7a4a00',
  };
}

/** The tokens as the text of a `style` attribute. */
export const styleOf = (tokens: Record<string, string>): string =>
  Object.entries(tokens)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
