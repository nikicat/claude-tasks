// A scan covers every project at any depth under one directory: each directory
// that holds a `.tasks/` directory (docs/design/dashboard/fr-dp.md, DP1.1).

import { glob, readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

import type { AbsolutePath, ProjectPath } from '../model/paths.ts';
import { projectKey, type ProjectKey } from '../model/project-name.ts';
import type { Project, ProjectProblem } from '../model/project.ts';
import type { Snapshot } from '../model/snapshot.ts';
import { parseTaskFileName, readTask, tasksEntry } from '../model/task-file.ts';
import { TASKS_DIR, type Task } from '../model/task.ts';
import { nameProject } from './name-sources.ts';
import { absolutePath, projectPath } from './paths.ts';

export async function scan(root: AbsolutePath): Promise<Snapshot> {
  const scanned = await Promise.all((await findProjects(root)).map(scanProject));
  // A fixed order makes the `json` output the same on every run, so two scans diff cleanly.
  scanned.sort((a, b) => a.key.localeCompare(b.key) || a.project.path.localeCompare(b.project.path));
  return {
    scannedAt: Temporal.Now.instant(),
    root,
    projects: scanned.map((s) => s.project),
    tasks: scanned.flatMap((s) => s.tasks),
  };
}

interface FoundProject {
  path: ProjectPath;
  absolute: AbsolutePath;
}

// `**` does not enter hidden directories. Dependencies installed in
// `node_modules` can carry their own `.tasks/`; they are not the user's projects.
async function findProjects(root: AbsolutePath): Promise<FoundProject[]> {
  const entries = await Array.fromAsync(
    glob(`**/${TASKS_DIR}`, { cwd: root, withFileTypes: true, exclude: (entry) => entry.name === 'node_modules' }),
  );
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ path: projectPath(relative(root, entry.parentPath)), absolute: absolutePath(entry.parentPath) }));
}

interface ScannedProject {
  key: ProjectKey;
  project: Project;
  tasks: Task[];
}

async function scanProject({ path, absolute }: FoundProject): Promise<ScannedProject> {
  const [name, files] = await Promise.all([nameProject(absolute), new TasksDir(path, absolute).read()]);
  return { key: projectKey(name), project: { path, name, problems: files.problems }, tasks: files.tasks };
}

interface TaskFiles {
  tasks: Task[];
  problems: ProjectProblem[];
}

type TaskFileOutcome = { kind: 'task'; task: Task } | { kind: 'problem'; problem: ProjectProblem } | { kind: 'other' };

class TasksDir {
  readonly #project: ProjectPath;
  readonly #path: AbsolutePath;

  constructor(project: ProjectPath, projectAbsolute: AbsolutePath) {
    this.#project = project;
    this.#path = absolutePath(projectAbsolute, TASKS_DIR);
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
    if (parsed.kind === 'bad-id') return { kind: 'problem', problem: { kind: 'bad-task-file', file } };
    const text = await readFile(join(this.#path, name), 'utf8').catch((error: Error) => error);
    if (text instanceof Error) {
      return { kind: 'problem', problem: { kind: 'unreadable-task-file', file, message: text.message } };
    }
    return { kind: 'task', task: readTask(this.#project, parsed.name, text) };
  }
}
