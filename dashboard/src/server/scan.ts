// A scan finds every project under one directory, down to the search depth. A
// project is a directory that holds a `.tasks/` directory (docs/design/dashboard/fr-dp.md, DP1.1; ADR 0006).

import type { Dirent } from 'node:fs';
import { glob, readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

import { z } from 'zod';

import { fitsOneCell, type AbsolutePath, type ProjectPath } from '../model/paths.ts';
import { projectKey } from '../model/project-name.ts';
import { compareProjects, type Project, type ProjectProblem } from '../model/project.ts';
import type { Snapshot } from '../model/snapshot.ts';
import { parseTaskFileName, readTask, TaskFileText, tasksEntry } from '../model/task-file.ts';
import { TASKS_DIR, type Task } from '../model/task.ts';
import { FileCache } from './file-cache.ts';
import { ProjectNamer } from './name-sources.ts';
import { absolutePath, projectPath } from './paths.ts';
import { DigitsText } from './text.ts';

/**
 * How many levels below the scan root a project may sit, or `any` for no limit.
 * The search is bounded because its cost grows with every directory under the
 * root (ADR 0006).
 */
export const SearchDepth = z.union([z.int().min(0).brand<'SearchDepth'>(), z.literal('any')]);
export type SearchDepth = z.infer<typeof SearchDepth>;

export const DEFAULT_SEARCH_DEPTH = SearchDepth.parse(3);

const SearchDepthText = z.union([z.literal('any'), DigitsText]).pipe(SearchDepth);

/**
 * Returns the search depth that the given text sets. Without text, returns the
 * one that `CLAUDE_TASKS_DEPTH` sets, and without that, the default (ADR 0006).
 * Fails when the text that decides is neither digits nor `any`. The error
 * quotes that text.
 */
export function searchDepth(
  text: string | undefined,
  env: NodeJS.ProcessEnv,
): { success: true; data: SearchDepth } | { success: false; error: string } {
  const setting = text ?? env.CLAUDE_TASKS_DEPTH;
  if (setting === undefined) return { success: true, data: DEFAULT_SEARCH_DEPTH };
  const depth = SearchDepthText.safeParse(setting);
  return depth.success ? depth : { success: false, error: `bad depth: ${setting}` };
}

export interface ProjectSearch {
  root: AbsolutePath;
  depth: SearchDepth;
}

export async function scan(search: ProjectSearch): Promise<Snapshot> {
  return new Scanner(search).scan();
}

/** A rescan reuses what is unchanged since the last scan (docs/design/dashboard/pv.md, "Server (security)"). */
export class Scanner {
  readonly #search: ProjectSearch;
  readonly #tasks = new FileCache<Task>();
  readonly #names = new ProjectNamer();

  constructor(search: ProjectSearch) {
    this.#search = search;
  }

  async scan(): Promise<Snapshot> {
    const scanned = await Promise.all((await findProjects(this.#search)).map((p) => this.#scanProject(p)));
    // A fixed order makes the `json` output the same on every run, so two scans diff cleanly.
    scanned.sort((a, b) => compareProjects(a.project, b.project));
    return {
      scannedAt: Temporal.Now.instant(),
      root: this.#search.root,
      projects: scanned.map((s) => s.project),
      tasks: scanned.flatMap((s) => s.tasks),
    };
  }

  async #scanProject({ path, absolute }: FoundProject): Promise<ScannedProject> {
    const [name, files] = await Promise.all([this.#names.name(absolute), new TasksDir(path, absolute, this.#tasks).read()]);
    return { project: { path, name, key: projectKey(name), problems: files.problems }, tasks: files.tasks };
  }
}

interface FoundProject {
  path: ProjectPath;
  absolute: AbsolutePath;
}

// Checks whether the project search skips a directory (docs/design/dashboard/fr-dp.md, DP1.1).
// `**` does not enter hidden directories, so this check need not cover them.
function isSkippedDir(name: string): boolean {
  return name === 'node_modules' || !fitsOneCell(name);
}

// Checks whether a directory lies below the search depth, where no project is
// looked for. The root is level 0. A `.tasks/` one level down is still read,
// since it belongs to the project above it.
function isBelowDepth({ root, depth }: ProjectSearch, entry: Dirent): boolean {
  if (depth === 'any' || entry.name === TASKS_DIR) return false;
  return relative(root, join(entry.parentPath, entry.name)).split(sep).length > depth;
}

async function findProjects(search: ProjectSearch): Promise<FoundProject[]> {
  const { root } = search;
  const entries = await Array.fromAsync(
    glob(`**/${TASKS_DIR}`, {
      cwd: root,
      withFileTypes: true,
      exclude: (entry) => isSkippedDir(entry.name) || isBelowDepth(search, entry),
    }),
  );
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ path: projectPath(relative(root, entry.parentPath)), absolute: absolutePath(entry.parentPath) }));
}

interface ScannedProject {
  project: Project;
  tasks: Task[];
}

interface TaskFiles {
  tasks: Task[];
  problems: ProjectProblem[];
}

type TaskFileOutcome = { kind: 'task'; task: Task } | { kind: 'problem'; problem: ProjectProblem } | { kind: 'other' };

class TasksDir {
  readonly #project: ProjectPath;
  readonly #path: AbsolutePath;
  readonly #cache: FileCache<Task>;

  constructor(project: ProjectPath, projectAbsolute: AbsolutePath, cache: FileCache<Task>) {
    this.#project = project;
    this.#path = absolutePath(projectAbsolute, TASKS_DIR);
    this.#cache = cache;
  }

  /** Returns the tasks in file name order, and the problems with files that look like tasks but cannot be read as one. */
  async read(): Promise<TaskFiles> {
    const names = (await readdir(this.#path)).sort();
    const outcomes = await Promise.all(names.map((name) => this.#readFile(name)));
    return {
      tasks: outcomes.flatMap((o) => (o.kind === 'task' ? [o.task] : [])),
      problems: outcomes.flatMap((o) => (o.kind === 'problem' ? [o.problem] : [])),
    };
  }

  async #readFile(name: string): Promise<TaskFileOutcome> {
    const parsed = parseTaskFileName(name);
    if (parsed.kind === 'other') return parsed;
    const file = tasksEntry(name);
    if (parsed.kind === 'bad-name') return { kind: 'problem', problem: { kind: 'bad-task-file', file } };
    const task = await this.#cache
      .read(absolutePath(this.#path, name), (text) => readTask(this.#project, parsed.name, TaskFileText.parse(text)))
      .catch((error: Error) => error);
    if (task instanceof Error) {
      return { kind: 'problem', problem: { kind: 'unreadable-task-file', file, message: task.message } };
    }
    return { kind: 'task', task };
  }
}
