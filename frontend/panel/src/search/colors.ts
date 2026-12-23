// The colours of the labels of Home Assistant. A label carries a name of the theme (« amber ») or a
// code; the editor, in its own iframe, has no theme to read them in, so it keeps the values of the
// default theme (research.md, R2; read in home-assistant-frontend 20261125.7). An unknown name has
// no dot.
const THEME: Record<string, string> = {
  primary: '#009ac7',
  accent: '#ff9800',
  red: '#f44336',
  pink: '#e91e63',
  purple: '#926bc7',
  'deep-purple': '#6e41ab',
  indigo: '#3f51b5',
  blue: '#2196f3',
  'light-blue': '#03a9f4',
  cyan: '#00bcd4',
  teal: '#009688',
  green: '#4caf50',
  'light-green': '#8bc34a',
  lime: '#cddc39',
  yellow: '#ffeb3b',
  amber: '#ffc107',
  orange: '#ff9800',
  'deep-orange': '#ff6f22',
  brown: '#795548',
  'light-grey': '#bdbdbd',
  grey: '#9e9e9e',
  'dark-grey': '#606060',
  'blue-grey': '#607d8b',
  black: '#000000',
  white: '#ffffff',
};

export function labelColor(color: string | null): string | undefined {
  if (!color) return undefined;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  return Object.prototype.hasOwnProperty.call(THEME, color) ? THEME[color] : undefined;
}
