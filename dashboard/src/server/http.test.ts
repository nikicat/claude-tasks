import { mkdirSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { makeFixture } from '../../test/fixtures.ts';
import { API_PATHS } from '../model/api.ts';
import type { AbsolutePath } from '../model/paths.ts';
import { Snapshot } from '../model/snapshot.ts';
import { Api, orIfMissing, Port, RequestPath, startServer, StaticFiles, userStylesheet, type Server } from './http.ts';
import { absolutePath } from './paths.ts';
import { DEFAULT_SEARCH_DEPTH, Scanner } from './scan.ts';

// fetch() cannot set Host, so the guard is tested with node:http.
function get(url: string, headers: Record<string, string> = {}, method = 'GET'): Promise<{ status: number; type: string; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request(url, { method, headers }, (res) => {
      let body = '';
      res.on('data', (chunk: Buffer) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode!, type: String(res.headers['content-type']), body }));
    });
    req.on('error', reject).end();
  });
}

describe('server', () => {
  let server: Server | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  const api = (path: string) => new URL(path, server!.url).href;

  function start(root: AbsolutePath, web: StaticFiles | null = null, userCss = '/nonexistent/dashboard.css') {
    return startServer(new Api(new Scanner({ root, depth: DEFAULT_SEARCH_DEPTH }), absolutePath(userCss)), web, Port.parse(0));
  }

  it('serves a fresh snapshot of the scan root', async () => {
    using f = makeFixture([{ at: 'api', tasks: { 'aaaaa-a.md': '---\nstatus: todo\n---\n# A\n' } }]);
    server = await start(f.root);
    const first = await get(api(API_PATHS.snapshot));
    expect(first.type).toBe('application/json');
    expect(Snapshot.decode(JSON.parse(first.body)).tasks.map((t) => t.title)).toEqual(['A']);
    writeFileSync(join(f.root, 'api/.tasks/aaaaa-a.md'), '---\nstatus: todo\n---\n# Renamed\n');
    const second = Snapshot.decode(JSON.parse((await get(api(API_PATHS.snapshot))).body));
    expect(second.tasks.map((t) => t.title)).toEqual(['Renamed']);
  });

  it('accepts its own address and localhost, and rejects any other Host', async () => {
    using f = makeFixture([]);
    server = await start(f.root);
    const port = server.url.port;
    expect((await get(api(API_PATHS.snapshot), { host: `localhost:${port}` })).status).toBe(200);
    expect((await get(api(API_PATHS.snapshot), { host: `evil.example:${port}` })).status).toBe(403);
    expect((await get(api(API_PATHS.snapshot), { host: 'localhost:1' })).status).toBe(403);
  });

  it('is read-only', async () => {
    using f = makeFixture([]);
    server = await start(f.root);
    expect((await get(api(API_PATHS.snapshot), {}, 'POST')).status).toBe(405);
  });

  it('serves the user stylesheet, or an empty one when there is none', async () => {
    using f = makeFixture([]);
    const css = join(f.root, 'dashboard.css');
    server = await start(f.root, null, css);
    expect((await get(api(API_PATHS.userCss))).body).toBe('');
    writeFileSync(css, ':root { --radius-row: 0; }');
    const served = await get(api(API_PATHS.userCss));
    expect(served.type).toContain('text/css');
    expect(served.body).toBe(':root { --radius-row: 0; }');
  });

  it('answers 500 when the user stylesheet exists but cannot be read', async () => {
    using f = makeFixture([]);
    server = await start(f.root, null, f.root);
    expect((await get(api(API_PATHS.userCss))).status).toBe(500);
  });

  it('reads a missing app as not built, and fails on an unreadable one', async () => {
    using f = makeFixture([]);
    const file = join(f.root, 'file');
    writeFileSync(file, '');
    expect(await orIfMissing(StaticFiles.read(absolutePath(f.root, 'none')), null)).toBeNull();
    await expect(orIfMissing(StaticFiles.read(absolutePath(file)), null)).rejects.toThrow(/ENOTDIR/);
  });

  it('serves only the files of the built app, from memory', async () => {
    using f = makeFixture([]);
    const web = join(f.root, 'web');
    mkdirSync(join(web, 'assets'), { recursive: true });
    writeFileSync(join(web, 'index.html'), '<!doctype html>');
    writeFileSync(join(web, 'assets/app.js'), 'export {}');
    server = await start(f.root, await StaticFiles.read(absolutePath(web)));
    expect(await get(server.url.href)).toMatchObject({ status: 200, body: '<!doctype html>' });
    expect((await get(`${server.url.href}assets/app.js`)).type).toContain('text/javascript');
    // The URL is normalized before the lookup, so dot segments cannot leave the map.
    expect((await get(`${server.url.href}assets/../index.html`)).status).toBe(200);
    expect((await get(`${server.url.href}../package.json`)).status).toBe(404);
  });

  it('reads a request URL as its path, without dot segments or query', () => {
    expect(RequestPath.parse('/assets/../index.html?v=1')).toBe('/index.html');
    expect(RequestPath.parse('/../package.json')).toBe('/package.json');
    expect(RequestPath.parse('/')).toBe('/');
  });

  it('finds the user stylesheet under XDG_CONFIG_HOME, or ~/.config', () => {
    expect(userStylesheet({ XDG_CONFIG_HOME: '/cfg' })).toBe('/cfg/claude-tasks/dashboard.css');
    expect(userStylesheet({ XDG_CONFIG_HOME: 'relative' })).toMatch(/\/\.config\/claude-tasks\/dashboard\.css$/);
  });
});
