// The dashboard's local server is read-only and listens on 127.0.0.1 only
// (docs/design/dashboard/pv.md, "Server (security)").

import { readdir, readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { homedir } from 'node:os';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { z } from 'zod';

import { API_PATHS } from '../model/api.ts';
import type { AbsolutePath } from '../model/paths.ts';
import { Snapshot } from '../model/snapshot.ts';
import { absolutePath } from './paths.ts';
import type { Scanner } from './scan.ts';

const HOST = '127.0.0.1';

declare global {
  interface ImportMetaEnv {
    readonly WEB_DIR?: string;
  }
}

// The built web app. The bundle dist/server.mjs finds it beside itself, as
// vite.server.config.ts sets. Run from the sources, the server finds it in dist/.
export const WEB_DIR = absolutePath(
  fileURLToPath(new URL(import.meta.env?.WEB_DIR ?? '../../dist/web', import.meta.url)),
);

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
} as const satisfies Record<string, string>;
const BINARY = 'application/octet-stream';
const PLAIN_TEXT = 'text/plain; charset=utf-8';

type ContentType = (typeof CONTENT_TYPES)[keyof typeof CONTENT_TYPES] | typeof BINARY | typeof PLAIN_TEXT;

function contentType(extension: string): ContentType {
  return hasContentType(extension) ? CONTENT_TYPES[extension] : BINARY;
}

function hasContentType(extension: string): extension is keyof typeof CONTENT_TYPES {
  return Object.hasOwn(CONTENT_TYPES, extension);
}

type HttpStatus = 200 | 403 | 404 | 405 | 500;

export const Port = z.int().min(0).max(65535).brand<'Port'>();
export type Port = z.infer<typeof Port>;

// Digits only, since Number() would also take '', '0x10' and '1e3'.
export const PortText = z.string().regex(/^\d+$/).transform(Number).pipe(Port);

// A URL's path, normalized so that dot segments are gone.
export const RequestPath = z
  .string()
  .transform((url) => new URL(url, 'http://local').pathname)
  .pipe(z.string().startsWith('/').brand<'RequestPath'>());
export type RequestPath = z.output<typeof RequestPath>;

const INDEX = RequestPath.parse('/index.html');

const HostHeader = z.templateLiteral([z.enum([HOST, 'localhost']), ':', z.int()]);
type HostHeader = z.infer<typeof HostHeader>;

interface StaticFile {
  type: ContentType;
  body: Buffer;
}

export class StaticFiles {
  readonly #files: Map<RequestPath, StaticFile>;

  private constructor(files: Map<RequestPath, StaticFile>) {
    this.#files = files;
  }

  static async read(dir: AbsolutePath): Promise<StaticFiles> {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    const files = await Promise.all(
      entries
        .filter((e) => e.isFile())
        .map(async (e) => {
          const path = join(e.parentPath, e.name);
          const url = RequestPath.parse(`/${relative(dir, path).split('\\').join('/')}`);
          const file: StaticFile = { type: contentType(extname(path)), body: await readFile(path) };
          return [url, file] as const;
        }),
    );
    return new StaticFiles(new Map(files));
  }

  get(path: RequestPath): StaticFile | undefined {
    return this.#files.get(path === '/' ? INDEX : path);
  }
}

/** Returns what `read` gives, or `missing` when the file or directory does not exist. Other errors pass through. */
export async function orIfMissing<T, M>(read: Promise<T>, missing: M): Promise<T | M> {
  try {
    return await read;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return missing;
    throw error;
  }
}

/** Returns the user stylesheet's path: `$XDG_CONFIG_HOME/claude-tasks/dashboard.css`, by default under `~/.config` (ui.md, "Customizing the look"). */
export function userStylesheet(env: NodeJS.ProcessEnv = process.env): AbsolutePath {
  const config = env.XDG_CONFIG_HOME?.startsWith('/') ? env.XDG_CONFIG_HOME : join(homedir(), '.config');
  return absolutePath(config, 'claude-tasks', 'dashboard.css');
}

export function requestPath(req: IncomingMessage): RequestPath {
  return RequestPath.parse(req.url ?? '/');
}

type Served = 'served' | 'not-api';

export class Api {
  readonly #scanner: Scanner;
  readonly #userCss: AbsolutePath;

  constructor(scanner: Scanner, userCss: AbsolutePath = userStylesheet()) {
    this.#scanner = scanner;
    this.#userCss = userCss;
  }

  /** Answers an API path. Sends nothing for any other path. */
  async serve(path: RequestPath, res: ServerResponse): Promise<Served> {
    switch (path) {
      case API_PATHS.snapshot:
        send(res, 200, CONTENT_TYPES['.json'], JSON.stringify(Snapshot.encode(await this.#scanner.scan())));
        return 'served';
      case API_PATHS.userCss:
        // A missing stylesheet changes nothing, so it is served empty.
        send(res, 200, CONTENT_TYPES['.css'], await orIfMissing(readFile(this.#userCss, 'utf8'), ''));
        return 'served';
      default:
        return 'not-api';
    }
  }
}

export interface Server {
  url: URL;
  close(): Promise<void>;
}

/** Starts the server on 127.0.0.1, on the given port or a free one when it is 0. */
export async function startServer(api: Api, web: StaticFiles | null, port: Port): Promise<Server> {
  // Filled in once the port is known.
  let hosts = new Set<HostHeader>();
  const server = createServer((req, res) => {
    handle(req, res).catch((error: Error) => {
      if (!res.headersSent) sendText(res, 500, error.message);
      else res.destroy(error);
    });
  });

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const host = HostHeader.safeParse(req.headers.host);
    if (!host.success || !hosts.has(host.data)) return sendText(res, 403, 'forbidden host');
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendText(res, 405, 'read-only');
    const path = requestPath(req);
    if ((await api.serve(path, res)) === 'served') return;
    const file = web?.get(path);
    if (!file) return sendText(res, 404, web ? 'not found' : 'the web app is not built: run `npm run build` in dashboard/');
    send(res, 200, file.type, file.body);
  }

  await new Promise<void>((resolve) => server.listen(port, HOST, resolve));
  const bound = (server.address() as AddressInfo).port;
  hosts = new Set([HostHeader.parse(`${HOST}:${bound}`), HostHeader.parse(`localhost:${bound}`)]);
  return {
    url: new URL(`http://${HOST}:${bound}/`),
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}

function sendText(res: ServerResponse, status: HttpStatus, message: string): void {
  send(res, status, PLAIN_TEXT, `${message}\n`);
}

function send(res: ServerResponse, status: HttpStatus, type: ContentType, body: string | Buffer): void {
  res.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
  });
  res.end(res.req.method === 'HEAD' ? undefined : body);
}
