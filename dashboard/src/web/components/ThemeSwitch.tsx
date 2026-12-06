// The header's Auto/Light/Dark switch (ui.md, "Theme").

import { Theme, useTheme } from '../theme.ts';
import { Segmented } from './Segmented.tsx';

const THEMES: Record<Theme, { label: string; shown: boolean; icon: React.ReactNode }> = {
  auto: {
    label: 'Auto',
    shown: true,
    icon: (
      <>
        <circle cx="8" cy="8" r="5.5" />
        <path d="M8 2.5 A5.5 5.5 0 0 1 8 13.5 Z" data-fill="" />
      </>
    ),
  },
  light: {
    label: 'Light',
    shown: false,
    icon: (
      <>
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1 V3 M8 13 V15 M1 8 H3 M13 8 H15 M3 3 L4.4 4.4 M11.6 11.6 L13 13 M3 13 L4.4 11.6 M11.6 4.4 L13 3" />
      </>
    ),
  },
  dark: {
    label: 'Dark',
    shown: false,
    icon: <path d="M12.5 10.5 A5.5 5.5 0 0 1 5.5 3.5 A5.5 5.5 0 1 0 12.5 10.5 Z" />,
  },
};

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  return (
    <Segmented
      data-part="theme-switch"
      aria-label="Theme"
      options={Theme.options}
      selected={theme}
      onChange={setTheme}
      segment={(t) => {
        const { label, shown, icon } = THEMES[t];
        return {
          ...(shown ? {} : { 'aria-label': label, title: label }),
          children: (
            <>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                {icon}
              </svg>
              {shown && label}
            </>
          ),
        };
      }}
    />
  );
}
