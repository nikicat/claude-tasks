// The dashboard's command line: serve the dashboard for a directory, or print
// its task graph as JSON (docs/design/dashboard/pv.md, "CLI and plugin integration").

import { parseArgs } from 'node:util';

import type { AbsolutePath } from '../model/paths.ts';
import { buildTaskGraph } from '../model/derive.ts';
import { TaskGraph } from '../model/task-graph.ts';
import { Api, orIfMissing, PortText, startServer, StaticFiles, WEB_DIR, type Port } from './http.ts';
import { absolutePath } from './paths.ts';
import { scan, Scanner } from './scan.ts';

const USAGE = `usage: node dashboard/src/server/main.ts [--port N] [DIR]   serve the dashboard for DIR, default the current directory
       node dashboard/src/server/main.ts json [DIR]         print the resolved task graph of DIR`;

type Command =
  | { kind: 'serve'; root: AbsolutePath; port: Port }
  | { kind: 'json'; root: AbsolutePath }
  | { kind: 'help' }
  | { kind: 'usage-error'; message: string };

function parseCommand(args: string[]): Command {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: { help: { type: 'boolean', short: 'h' }, port: { type: 'string', default: '0' } },
    });
  } catch (error) {
    return { kind: 'usage-error', message: (error as Error).message };
  }
  if (parsed.values.help) return { kind: 'help' };
  const [first, ...rest] = parsed.positionals;
  if (first === 'json') {
    if (rest.length > 1) return { kind: 'usage-error', message: `unknown arguments: ${rest.slice(1).join(' ')}` };
    return { kind: 'json', root: absolutePath(rest[0] ?? '.') };
  }
  if (rest.length > 0) return { kind: 'usage-error', message: `unknown arguments: ${rest.join(' ')}` };
  const port = PortText.safeParse(parsed.values.port);
  if (!port.success) return { kind: 'usage-error', message: `bad port: ${parsed.values.port}` };
  return { kind: 'serve', root: absolutePath(first ?? '.'), port: port.data };
}

const command = parseCommand(process.argv.slice(2));
switch (command.kind) {
  case 'help':
    process.stdout.write(`${USAGE}\n`);
    break;
  case 'usage-error':
    process.stderr.write(`${command.message}\n${USAGE}\n`);
    process.exitCode = 2;
    break;
  case 'json':
    process.stdout.write(`${JSON.stringify(TaskGraph.encode(buildTaskGraph(await scan(command.root))), null, 2)}\n`);
    break;
  case 'serve': {
    const web = await orIfMissing(StaticFiles.read(WEB_DIR), null);
    const server = await startServer(new Api(new Scanner(command.root)), web, command.port);
    process.stdout.write(`Tasks dashboard for ${command.root}: ${server.url.href}\n`);
    break;
  }
}
