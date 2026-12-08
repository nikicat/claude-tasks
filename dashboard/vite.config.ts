// In dev, Vite answers the API with the server's own handler
// (docs/design/dashboard/pv.md, "Frontend stack").

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

import { Api, requestPath, WEB_DIR } from './src/server/http.ts';
import { absolutePath } from './src/server/paths.ts';
import { Scanner, searchDepth } from './src/server/scan.ts';

function searchDepthOrThrow() {
  const depth = searchDepth(undefined, process.env);
  if (!depth.success) throw new Error(depth.error);
  return depth.data;
}

function api(): Plugin {
  return {
    name: 'tasks-dashboard-api',
    configureServer(server) {
      const api = new Api(new Scanner({ root: absolutePath(process.env.SCAN_ROOT ?? process.cwd()), depth: searchDepthOrThrow() }));
      server.middlewares.use((req, res, next) => {
        api.serve(requestPath(req), res).then((served) => {
          if (served === 'not-api') next();
        }, next);
      });
    },
  };
}

export default defineConfig({
  root: 'src/web',
  plugins: [react(), api()],
  // The app is served from localhost, so its size does not matter (pv.md, "Frontend stack").
  build: { outDir: WEB_DIR, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: { host: '127.0.0.1' },
});
