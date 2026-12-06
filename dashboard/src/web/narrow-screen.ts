// On narrow screens the pane is a full-screen dialog (ui.md, "Layout"). The rail
// becomes a menu there through app.css alone.

import { useSyncExternalStore } from 'react';

// smell: split protocol, app.css spells this width in its `@media` rule too — kept,
// a media query cannot read a custom property. Fix when CSS can share the width.
const NARROW_SCREEN = '(width < 900px)';

/** Checks whether the screen is narrow, and re-renders when that changes. */
export function useNarrowScreen(): boolean {
  return useSyncExternalStore(subscribe, isNarrow, () => false);
}

function subscribe(onChange: () => void): () => void {
  const query = matchMedia(NARROW_SCREEN);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isNarrow(): boolean {
  return matchMedia(NARROW_SCREEN).matches;
}
