// The browser entry. Temporal comes first: the model's schemas use it when they
// load, and a browser without it gets the polyfill (docs/adr/0002-temporal-for-time.md).

if (!('Temporal' in globalThis)) {
  const { Temporal } = await import('temporal-polyfill');
  Object.assign(globalThis, { Temporal });
}

// The CSP forbids eval (pv.md, "Server (security)").
const { z } = await import('zod');
z.config({ jitless: true });

const { start } = await import('./app.tsx');
await start(document.getElementById('root')!);
