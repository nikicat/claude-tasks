import { Relations } from '../model/derive.ts';
import { taskFilePath, type AbsolutePath, type ProjectPath } from '../model/paths.ts';
import type { Project } from '../model/project.ts';
import { ProjectIndex } from '../model/resolve.ts';
import { crossProjectRef, idText, RefText, refProjectText, refText, type Ref, type WrittenId, type WrittenProject, type WrittenRef } from '../model/refs.ts';
import { locatorKey, locatorOf, openTargets, taskKey, type LocatorKey, type ResolvedTask, type TaskGraph, type TaskLocator } from '../model/task-graph.ts';
import type { Task } from '../model/task.ts';
import type { Selection } from './view-search.ts';

export interface RefParts {
  // Null for a local ref.
  project: WrittenProject | null;
  id: WrittenId;
  // The target's project path when the ref shows it (data.md, "Ref grammar"), and null otherwise.
  path: ProjectPath | null;
}

// Built once per loaded snapshot, so its lookups are memoized with it
// (docs/design/dashboard/fr-dp.md, DP5.4).
export class Board {
  readonly graph: TaskGraph;
  // In rank order.
  readonly tasks: ResolvedTask[];
  readonly relations: Relations;
  readonly #tasks: Map<LocatorKey, ResolvedTask>;
  readonly #index: ProjectIndex;
  readonly #problemCounts: Map<ProjectPath, number>;

  constructor(graph: TaskGraph) {
    this.graph = graph;
    this.tasks = graph.tasks.toSorted(byRank);
    this.#tasks = new Map(graph.tasks.map((t) => [taskKey(t), t]));
    this.relations = new Relations(graph);
    this.#index = new ProjectIndex(graph.projects, graph.tasks.map((t) => t.task));
    this.#problemCounts = problemCounts(graph);
  }

  get projects(): Project[] {
    return this.graph.projects;
  }

  project(path: ProjectPath): Project {
    return this.#index.project(path);
  }

  task(locator: TaskLocator | LocatorKey): ResolvedTask | undefined {
    return this.#tasks.get(typeof locator === 'string' ? locator : locatorKey(locator));
  }

  /** Returns the tasks at the locators, each once, in the order given. A locator with no task is left out. */
  tasksAt(locators: TaskLocator[]): ResolvedTask[] {
    return [...new Set(locators.flatMap((l) => this.task(l) ?? []))];
  }

  /** Returns the tasks of the task's open deps, in the order the task lists them. */
  openDeps(task: ResolvedTask): ResolvedTask[] {
    return this.tasksAt(openTargets(task.deps));
  }

  /** Returns the task that a ref to the selected id resolves to. */
  selected(selection: Selection | undefined): ResolvedTask | undefined {
    const task = selection && this.#index.taskWithId(selection.project, selection.id);
    return task && this.task(locatorOf(task));
  }

  /** Returns where the task's file is on disk. */
  filePath({ project, file }: Task): AbsolutePath {
    return taskFilePath(this.graph.root, project, file);
  }

  /**
   * Returns how many problems the project has: its own and those of all its
   * tasks. The count is the same whatever the filters show (fr-dp.md, R1).
   */
  problemCount(path: ProjectPath): number {
    return this.#problemCounts.get(path) ?? 0;
  }

  /** Returns the path that tells the project apart from others with its key, or null when no other project has it. */
  sharedKeyPath(path: ProjectPath): ProjectPath | null {
    return this.#index.sharesKey(path) ? path : null;
  }

  /** Returns the project's label. The label is its key, and it adds the project's path when another project has the same key. */
  projectLabel(path: ProjectPath): string {
    return withPath(this.project(path).key, this.sharedKeyPath(path));
  }

  /** Returns the ref lookups and labels as seen from the given project, or from no project when it is null. */
  from(project: ProjectPath | null): RefsFrom {
    return new RefsFrom(this, this.#index, project);
  }

  /** Returns the task that the typed ref resolves to from no project (fr-dp.md, FR4.4), or undefined when the text is no ref. */
  findRef(text: string): ResolvedTask | undefined {
    const ref = RefText.safeParse(text.trim());
    return ref.success ? this.from(null).resolve(ref.data) : undefined;
  }
}

export class RefsFrom {
  readonly #board: Board;
  readonly #index: ProjectIndex;
  readonly #from: ProjectPath | null;

  constructor(board: Board, index: ProjectIndex, from: ProjectPath | null) {
    this.#board = board;
    this.#index = index;
    this.#from = from;
  }

  /**
   * Returns the task that the ref resolves to, or undefined when it resolves to
   * no open task. Of several tasks, the first in rank order wins (data.md,
   * "Resolution").
   */
  resolve(ref: Ref): ResolvedTask | undefined {
    const resolution = this.#index.resolve(this.#from, ref);
    return resolution.kind === 'open' ? this.#board.tasksAt(resolution.targets).toSorted(byRank)[0] : undefined;
  }

  /** Returns the ref to the task as one label. */
  label(target: ResolvedTask): string {
    const ref = this.#ref(target);
    return withPath(refText(ref), this.#path(target, ref));
  }

  /** Returns the ref to the task as a task file in the project writes it. */
  written(target: ResolvedTask): WrittenRef {
    return refText(this.#ref(target));
  }

  /** Returns the ref to the task in parts. */
  parts(target: ResolvedTask): RefParts {
    const ref = this.#ref(target);
    return { project: refProjectText(ref), id: idText(ref.id), path: this.#path(target, ref) };
  }

  // A short id within the task's own project, and otherwise a project-qualified
  // ref (data.md, "Ref grammar").
  #ref(target: ResolvedTask): Ref {
    const { project, id } = target.task;
    if (this.#from === project) return { kind: 'local', id };
    return crossProjectRef(this.#board.project(project).name, this.#from === null ? null : this.#board.project(this.#from).name, id);
  }

  #path(target: ResolvedTask, ref: Ref): ProjectPath | null {
    return ref.kind === 'local' ? null : this.#board.sharedKeyPath(target.task.project);
  }
}

function byRank(a: ResolvedTask, b: ResolvedTask): number {
  return a.rank - b.rank;
}

function problemCounts(graph: TaskGraph): Map<ProjectPath, number> {
  const counts = new Map(graph.projects.map((p) => [p.path, p.problems.length]));
  for (const { task, problems } of graph.tasks) {
    counts.set(task.project, (counts.get(task.project) ?? 0) + task.problems.length + problems.length);
  }
  return counts;
}

// A name that could mean two projects is followed by the path it means.
function withPath(text: string, path: ProjectPath | null): string {
  return path === null ? text : `${text} (${path})`;
}
