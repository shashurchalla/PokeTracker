import type { Theme } from './data/store';

export function showTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}
