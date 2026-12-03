// The browser remembers the last URL per scan root, and opening the dashboard
// without a view restores it (ui.md, "Visibility", Persistence). Storage can be
// missing or blocked; the dashboard then simply starts at the default view.

import { z } from 'zod';

import type { AbsolutePath } from '../model/paths.ts';
import type { Board } from './board.ts';

// A view's place in the app as the router gives it: its path and search (`/strata?q=api`).
export const ViewHref = z.string().startsWith('/').brand<'ViewHref'>();
export type ViewHref = z.infer<typeof ViewHref>;

// The stored form of a view: the URL hash that opens it (`#/strata?q=api`).
const ViewHash = z.string().startsWith('#/').brand<'ViewHash'>();
type ViewHash = z.infer<typeof ViewHash>;

const keyFor = (root: AbsolutePath) => `claude-tasks:last-view:${root}`;

/** Remembers the view for the scan root. */
export function rememberView(root: AbsolutePath, href: ViewHref): void {
  const hash = ViewHash.parse(`#${href}`);
  try {
    localStorage.setItem(keyFor(root), hash);
  } catch {}
}

/**
 * Replaces a URL that has no view by the last view remembered for the board's
 * scan root. A board that fails to load leaves the URL as it is.
 */
export async function restoreLastView(board: Promise<Board>): Promise<void> {
  if (location.hash !== '' && location.hash !== '#/') return;
  const loaded = await board.catch(() => null);
  const last = loaded && lastView(loaded.graph.root);
  if (last) history.replaceState(null, '', last);
}

// A stored value that is no view is ignored.
function lastView(root: AbsolutePath): ViewHash | null {
  try {
    return ViewHash.safeParse(localStorage.getItem(keyFor(root))).data ?? null;
  } catch {
    return null;
  }
}
