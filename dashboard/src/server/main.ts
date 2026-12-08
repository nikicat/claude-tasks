// The dashboard's command line (docs/design/dashboard/pv.md, "CLI and plugin integration").

import { statSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { buildTaskGraph } from '../model/derive.ts';
import { TaskGraph } from '../model/task-graph.ts';
import { Api, orIfMissing, PortText, startServer, StaticFiles, WEB_DIR, type Port } from './http.ts';
import { absolutePath } from './paths.ts';
import { DEFAULT_SEARCH_DEPTH, scan, Scanner, searchDepth, type ProjectSearch } from './scan.ts';
import { projectListText, taskListText } from './task-list.ts';

const USAGE = `usage: node dashboard/dist/server.mjs [--port N] [--depth D] [DIR]   serve the dashboard for DIR, default the current directory
       node dashboard/dist/server.mjs json [--depth D] [DIR]         print the resolved task graph of DIR
       node dashboard/dist/server.mjs list [--depth D] [DIR]         print one tab-separated line per task of DIR
       node dashboard/dist/server.mjs projects [--depth D] [DIR]     print the path and name of each project of DIR
--depth D: how many levels below DIR a project may sit, or "any";
           default $CLAUDE_TASKS_DEPTH, else ${DEFAULT_SEARCH_DEPTH}`;

const QUERIES = ['json', 'list', 'projects'] as const;
type Query = (typeof QUERIES)[number];

type Command =
  | { kind: 'serve'; search: ProjectSearch; port: Port }
  | { kind: Query; search: ProjectSearch }
  | { kind: 'help' }
  | { kind: 'usage-error'; message: string };

function parseCommand(args: string[], env: NodeJS.ProcessEnv): Command {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        help: { type: 'boolean', short: 'h' },
        port: { type: 'string', default: '0' },
        depth: { type: 'string' },
      },
    });
  } catch (error) {
    return { kind: 'usage-error', message: (error as Error).message };
  }
  if (parsed.values.help) return { kind: 'help' };
  const [first, ...rest] = parsed.positionals;
  const query = QUERIES.find((q) => q === first);
  const dirs = query ? rest : parsed.positionals;
  if (dirs.length > 1) return { kind: 'usage-error', message: `unknown arguments: ${dirs.slice(1).join(' ')}` };
  const root = absolutePath(dirs[0] ?? '.');
  if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) return { kind: 'usage-error', message: `not a directory: ${root}` };
  const depth = searchDepth(parsed.values.depth, env);
  if (!depth.success) return { kind: 'usage-error', message: depth.error };
  const search = { root, depth: depth.data };
  if (query) return { kind: query, search };
  const port = PortText.safeParse(parsed.values.port);
  if (!port.success) return { kind: 'usage-error', message: `bad port: ${parsed.values.port}` };
  return { kind: 'serve', search, port: port.data };
}

async function taskGraphOf(search: ProjectSearch): Promise<TaskGraph> {
  return buildTaskGraph(await scan(search));
}

// A reader such as `head` may stop reading early, which is not an error.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EPIPE') throw error;
  process.exit(0);
});

const command = parseCommand(process.argv.slice(2), process.env);
switch (command.kind) {
  case 'help':
    process.stdout.write(`${USAGE}\n`);
    break;
  case 'usage-error':
    process.stderr.write(`${command.message}\n${USAGE}\n`);
    process.exitCode = 2;
    break;
  case 'json':
    process.stdout.write(`${JSON.stringify(TaskGraph.encode(await taskGraphOf(command.search)), null, 2)}\n`);
    break;
  case 'list':
    process.stdout.write(taskListText(await taskGraphOf(command.search)));
    break;
  case 'projects':
    process.stdout.write(projectListText(await taskGraphOf(command.search)));
    break;
  case 'serve': {
    const web = await orIfMissing(StaticFiles.read(WEB_DIR), null);
    const server = await startServer(new Api(new Scanner(command.search)), web, command.port);
    process.stdout.write(`Tasks dashboard for ${command.search.root}: ${server.url.href}\n`);
    break;
  }
}
