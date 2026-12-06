// Bundles the server and its libraries into dist/server.mjs, so that users
// need only node (docs/design/dashboard/pv.md, "Build and distribution").

import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { WEB_DIR } from './src/server/http.ts';

const OUT_DIR = fileURLToPath(new URL('dist', import.meta.url));

export default defineConfig({
  define: {
    'import.meta.env.WEB_DIR': JSON.stringify(`./${relative(OUT_DIR, WEB_DIR).split(sep).join('/')}`),
  },
  ssr: { noExternal: true },
  build: {
    ssr: 'src/server/main.ts',
    outDir: OUT_DIR,
    emptyOutDir: false,
    target: 'node26',
    rolldownOptions: { output: { entryFileNames: 'server.mjs' } },
  },
});
