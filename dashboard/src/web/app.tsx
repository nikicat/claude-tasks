// The view state lives in the URL (fr-dp.md, DP4), through TanStack Router with
// hash history (pv.md, "DP → PV").

import { createHashHistory, createRootRoute, createRoute, createRouter, RouterProvider, type RouterHistory } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Shell } from './components/Shell.tsx';
import { ListView } from './components/ListView.tsx';
import { StrataView } from './components/StrataView.tsx';
import { BoardSource, loadBoard } from './snapshot-source.ts';
import { restoreLastView } from './last-view.ts';
import { decodeSearch, parseSearch, stringifySearch } from './view-search.ts';

export function makeRouter(source: BoardSource, history: RouterHistory = createHashHistory()) {
  const rootRoute = createRootRoute({
    validateSearch: decodeSearch,
    loader: async () => ({ board: await source.next() }),
    // Loaded once per page load (pv.md, "DP → PV", DP4).
    staleTime: Infinity,
    component: Shell,
    pendingComponent: () => <p data-part="loading">Scanning…</p>,
    errorComponent: ({ error }) => (
      <p data-part="load-error" role="alert">
        Could not load the tasks: {error instanceof Error ? error.message : String(error)}
      </p>
    ),
  });
  const listRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: ListView });
  const strataRoute = createRoute({ getParentRoute: () => rootRoute, path: '/strata', component: StrataView });
  return createRouter({
    routeTree: rootRoute.addChildren([listRoute, strataRoute]),
    history,
    parseSearch,
    stringifySearch,
    defaultPendingMs: 0,
  });
}

export type AppRouter = ReturnType<typeof makeRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}

export async function start(root: HTMLElement): Promise<void> {
  const first = loadBoard();
  await restoreLastView(first);
  const router = makeRouter(new BoardSource(first));
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}
