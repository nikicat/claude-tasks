// The page's theme, Auto, Light or Dark (ui.md, "Theme"). The choice is a
// per-browser preference, not view state (fr-dp.md, rule R3).

import { useState } from 'react';
import { z } from 'zod';

import { Stored } from './stored.ts';

export const Theme = z.enum(['auto', 'light', 'dark']);
export type Theme = z.infer<typeof Theme>;

export const storedTheme = new Stored('theme', Theme.exclude(['auto']));

/** Sets the theme on the page. Auto follows the OS through the tokens' `color-scheme` (ui.md, "Customizing the look"). */
export function applyTheme(theme: Theme): void {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export interface ThemeChoice {
  theme: Theme;
  // Applies the theme to the page and stores it.
  setTheme(theme: Theme): void;
}

/** Returns the stored theme, or Auto when none is stored. */
export function useTheme(): ThemeChoice {
  const [theme, setState] = useState<Theme>(() => storedTheme.get() ?? 'auto');
  const setTheme = (next: Theme) => {
    applyTheme(next);
    storedTheme.set(next === 'auto' ? null : next);
    setState(next);
  };
  return { theme, setTheme };
}
