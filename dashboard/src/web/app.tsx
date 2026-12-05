// The view state lives in the URL (fr-dp.md, DP4), through TanStack Router with
// hash history (pv.md, "DP → PV").

import { createHashHistory, createRootRouteWithContext, createRoute, createRouter, RouterProvider, type RouterHistory } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Shell } from './components/Shell.tsx';
import { ListView } from './components/ListView.tsx';
import { StrataView } from './components/StrataView.tsx';
import { TaskView } from './components/TaskView.tsx';
import { VIEW_PATHS } from './listed-view.ts';
import { TASK_ROUTE } from './task-nav.ts';
import { BoardSource, loadBoard } from './snapshot-source.ts';
import { restoreLastView } from './last-view.ts';
import { errorText } from './text.ts';
import { decodeSearch, parseSearch, Selection, stringifySearch } from './view-search.ts';

export function makeRouter(source: BoardSource, history: RouterHistory = createHashHistory()) {
  const rootRoute = createRootRouteWithContext<RouterContext>()({
    validateSearch: decodeSearch,
    loader: async ({ context }) => ({ board: await context.source.next() }),
    // Loaded once per page load, and again on Rescan (pv.md, "DP → PV", DP4).
    staleTime: Infinity,
    component: Shell,
    pendingComponent: () => <p data-part="loading">Scanning…</p>,
    errorComponent: ({ error }) => (
      <p data-part="load-error" role="alert">
        Could not load the tasks: {errorText(error)}
      </p>
    ),
  });
  const listRoute = createRoute({ getParentRoute: () => rootRoute, path: VIEW_PATHS.list, component: ListView });
  const strataRoute = createRoute({ getParentRoute: () => rootRoute, path: VIEW_PATHS.strata, component: StrataView });
  const taskRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: TASK_ROUTE,
    // A splat that is no selection parses to none, and the Task view shows it as gone (ui.md, "Empty and error states").
    params: {
      parse: ({ _splat }) => ({ sel: Selection.safeDecode(_splat ?? '').data }),
      stringify: ({ sel }) => ({ _splat: sel ? Selection.encode(sel) : '' }),
    },
    component: TaskView,
  });
  return createRouter({
    routeTree: rootRoute.addChildren([listRoute, strataRoute, taskRoute]),
    history,
    context: { source },
    parseSearch,
    stringifySearch,
    defaultPendingMs: 0,
  });
}

export interface RouterContext {
  source: BoardSource;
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
