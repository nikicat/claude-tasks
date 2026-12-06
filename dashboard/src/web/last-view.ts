// The browser remembers the last URL per scan root, and opening the dashboard
// without a view restores it (ui.md, "Visibility", Persistence).

import { z } from 'zod';

import type { AbsolutePath } from '../model/paths.ts';
import type { Board } from './board.ts';
import { Stored } from './stored.ts';

// A view's place in the app as the router gives it: its path and search (`/strata?q=api`).
export const ViewHref = z.string().startsWith('/').brand<'ViewHref'>();
export type ViewHref = z.infer<typeof ViewHref>;

// The stored form of a view: the URL hash that opens it (`#/strata?q=api`).
const ViewHash = z.string().startsWith('#/').brand<'ViewHash'>();

const storedView = (root: AbsolutePath) => new Stored(`last-view:${root}`, ViewHash);

/** Remembers the view for the scan root. */
export function rememberView(root: AbsolutePath, href: ViewHref): void {
  storedView(root).set(ViewHash.parse(`#${href}`));
}

/**
 * Replaces a URL that has no view by the last view remembered for the board's
 * scan root. A board that fails to load leaves the URL as it is.
 */
export async function restoreLastView(board: Promise<Board>): Promise<void> {
  if (location.hash !== '' && location.hash !== '#/') return;
  const loaded = await board.catch(() => null);
  const last = loaded && storedView(loaded.graph.root).get();
  if (last) history.replaceState(null, '', last);
}
