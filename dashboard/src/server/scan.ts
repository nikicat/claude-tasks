// A scan covers every project at any depth under one directory: each directory
// that holds a `.tasks/` directory (docs/design/dashboard/fr-dp.md, DP1.1).

import { glob, readdir } from 'node:fs/promises';
import { relative } from 'node:path';

import { fitsOneCell, type AbsolutePath, type ProjectPath } from '../model/paths.ts';
import { projectKey } from '../model/project-name.ts';
import { compareProjects, type Project, type ProjectProblem } from '../model/project.ts';
import type { Snapshot } from '../model/snapshot.ts';
import { parseTaskFileName, readTask, TaskFileText, tasksEntry } from '../model/task-file.ts';
import { TASKS_DIR, type Task } from '../model/task.ts';
import { FileCache } from './file-cache.ts';
import { ProjectNamer } from './name-sources.ts';
import { absolutePath, projectPath } from './paths.ts';

export async function scan(root: AbsolutePath): Promise<Snapshot> {
  return new Scanner(root).scan();
}

/** A rescan reuses what is unchanged since the last scan (docs/design/dashboard/pv.md, "Server (security)"). */
export class Scanner {
  readonly #root: AbsolutePath;
  readonly #tasks = new FileCache<Task>();
  readonly #names = new ProjectNamer();

  constructor(root: AbsolutePath) {
    this.#root = root;
  }

  async scan(): Promise<Snapshot> {
    const scanned = await Promise.all((await findProjects(this.#root)).map((p) => this.#scanProject(p)));
    // A fixed order makes the `json` output the same on every run, so two scans diff cleanly.
    scanned.sort((a, b) => compareProjects(a.project, b.project));
    return {
      scannedAt: Temporal.Now.instant(),
      root: this.#root,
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

async function findProjects(root: AbsolutePath): Promise<FoundProject[]> {
  const entries = await Array.fromAsync(
    glob(`**/${TASKS_DIR}`, { cwd: root, withFileTypes: true, exclude: (entry) => isSkippedDir(entry.name) }),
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
