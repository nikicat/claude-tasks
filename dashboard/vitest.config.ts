// Tests run from the package root; the web app's own config (vite.config.ts)
// roots Vite in src/web and adds the dev API.

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({ plugins: [react()] });
