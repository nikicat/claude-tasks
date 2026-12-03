// Serving the web app comes with the views milestone (task Tvy7p1).

import { parseArgs } from 'node:util';

import type { AbsolutePath } from '../model/paths.ts';
import { Snapshot } from '../model/snapshot.ts';
import { absolutePath } from './paths.ts';
import { scan } from './scan.ts';

const USAGE = 'usage: node dashboard/src/server/main.ts json [DIR]   (DIR defaults to the current directory)';

type Command = { kind: 'json'; root: AbsolutePath } | { kind: 'help' } | { kind: 'usage-error'; message: string };

function parseCommand(args: string[]): Command {
  let parsed;
  try {
    parsed = parseArgs({ args, allowPositionals: true, options: { help: { type: 'boolean', short: 'h' } } });
  } catch (error) {
    return { kind: 'usage-error', message: (error as Error).message };
  }
  if (parsed.values.help) return { kind: 'help' };
  const [command, dir, ...rest] = parsed.positionals;
  if (command === 'json' && rest.length === 0) return { kind: 'json', root: absolutePath(dir ?? '.') };
  return { kind: 'usage-error', message: command === undefined ? 'missing command' : `unknown arguments: ${parsed.positionals.join(' ')}` };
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
    // encode checks the snapshot against its schema before it leaves (docs/adr/0003-zod-schemas-define-domain-types.md).
    process.stdout.write(`${JSON.stringify(Snapshot.encode(await scan(command.root)), null, 2)}\n`);
    break;
}
