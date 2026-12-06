// Builds snapshots and task graphs in memory from task file texts, read by the
// real task-file reader.

import { z } from 'zod';

import { buildTaskGraph } from '../src/model/derive.ts';
import { ProjectPath } from '../src/model/paths.ts';
import { ProjectName, projectKey } from '../src/model/project-name.ts';
import { RefText, refText, TaskId } from '../src/model/refs.ts';
import { Snapshot } from '../src/model/snapshot.ts';
import { parseTaskFileName, readTask, TaskFileText, type TaskFileName } from '../src/model/task-file.ts';
import { TaskGraph, TaskLocator, type ResolvedTask } from '../src/model/task-graph.ts';
import { Markdown, Tag } from '../src/model/task.ts';

// A fixture's task file name, `<id>-<slug>.md`, read as the scanner reads it.
const FixtureFileName = z.string().transform((file, ctx): TaskFileName => {
  const parsed = parseTaskFileName(file);
  if (parsed.kind === 'task') return parsed.name;
  ctx.issues.push({ code: 'custom', message: `${file} is not a task file name`, input: file });
  return z.NEVER;
});

// A fixture's project name, written `namespace/name` or `name`.
const FixtureProjectName = z
  .string()
  .transform((text): z.input<typeof ProjectName> => {
    const slash = text.indexOf('/');
    if (slash < 0) return { kind: 'bare', name: text };
    return { kind: 'qualified', namespace: text.slice(0, slash), name: text.slice(slash + 1) };
  })
  .pipe(ProjectName);

const FixtureProject = z.object({
  path: ProjectPath,
  name: FixtureProjectName,
  tasks: z.array(z.object({ name: FixtureFileName, text: TaskFileText })),
});

// Maps a project path to its name ("acme/api" or "scratch") and its task files,
// each a file name in `.tasks/` mapped to the file's text.
export const FixtureSpec = z
  .record(z.string(), z.object({ name: z.string(), tasks: z.record(z.string(), z.string()) }))
  .transform((projects) =>
    Object.entries(projects).map(([path, { name, tasks }]) => ({
      path,
      name,
      tasks: Object.entries(tasks).map(([name, text]) => ({ name, text })),
    })),
  )
  .pipe(z.array(FixtureProject));
export type FixtureSpec = z.input<typeof FixtureSpec>;

/** Returns the value the schema reads from the input. Errors with the schema's issues when it rejects the input. */
function parseFixture<S extends z.ZodType>(schema: S, input: z.input<S>): z.output<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Error(`bad fixture: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

export function snapshot(spec: FixtureSpec): Snapshot {
  const projects = parseFixture(FixtureSpec, spec);
  return Snapshot.parse({
    scannedAt: '2026-12-03T00:00:00Z',
    root: '/root',
    projects: projects.map(({ path, name }) => ({ path, name, key: projectKey(name), problems: [] })),
    tasks: projects.flatMap(({ path, tasks }) => tasks.map(({ name, text }) => readTask(path, name, text))),
  });
}

/** Returns the parsed name of a fixture's task file. Errors when the file name is not a task's. */
export function fixtureName(file: z.input<typeof FixtureFileName>): TaskFileName {
  return parseFixture(FixtureFileName, file);
}

export function graph(spec: FixtureSpec): TaskGraph {
  return buildTaskGraph(snapshot(spec));
}

/**
 * Returns a task file's text. The status is free text, not a `Status`, because
 * tests write unknown and legacy statuses to see how they are read.
 */
export function task(
  status: string,
  deps: z.input<typeof RefText>[] = [],
  body: z.input<typeof Markdown> = '',
  tags: z.input<typeof Tag>[] = [],
): TaskFileText {
  const refs = deps.map((dep) => refText(parseFixture(RefText, dep)));
  const tagList = tags.map((tag) => parseFixture(Tag, tag));
  return TaskFileText.parse(
    `---\nstatus: ${status}\ndeps: [${refs.join(', ')}]\ntags: [${tagList.join(', ')}]\n---\n# T\n${parseFixture(Markdown, body)}`,
  );
}

export function byId(graph: TaskGraph, project: z.input<typeof ProjectPath>, id: z.input<typeof TaskId>): ResolvedTask {
  const at = parseFixture(ProjectPath, project);
  const taskId = parseFixture(TaskId, id);
  const found = graph.tasks.find((t) => t.task.project === at && t.task.id === taskId);
  if (!found) throw new Error(`no task ${project} ${id}`);
  return found;
}

export const loc = (project: z.input<typeof ProjectPath>, file: z.input<typeof FixtureFileName>) =>
  TaskLocator.parse({ project, file: fixtureName(file).file });

// nb/tasks holds an umbrella u with steps in nb/api (s) and in nb/tasks (v);
// nb/api has a chain a -> b -> c and a cycle x <-> y.
export const UMBRELLA_AND_CHAINS: FixtureSpec = {
  tasks: {
    name: 'nb/tasks',
    tasks: { 'uuuuu-u.md': task('todo', ['api#Tsssss', 'Tvvvvv']), 'vvvvv-v.md': task('todo', [], '\npart of Tuuuuu\n') },
  },
  api: {
    name: 'nb/api',
    tasks: {
      'aaaaa-a.md': task('doing'),
      'bbbbb-b.md': task('todo', ['Taaaaa']),
      'ccccc-c.md': task('todo', ['Tbbbbb']),
      'sssss-s.md': task('todo', [], '\npart of tasks#Tuuuuu\n'),
      'xxxxx-x.md': task('todo', ['Tyyyyy']),
      'yyyyy-y.md': task('todo', ['Txxxxx']),
    },
  },
};
