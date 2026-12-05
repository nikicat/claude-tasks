// Built once per loaded snapshot, so its lookups are memoized with it
// (docs/design/dashboard/fr-dp.md, DP5.4).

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

export class Board {
  readonly graph: TaskGraph;
  // In rank order.
  readonly tasks: ResolvedTask[];
  readonly #tasks: Map<LocatorKey, ResolvedTask>;
  readonly #index: ProjectIndex;

  constructor(graph: TaskGraph) {
    this.graph = graph;
    this.tasks = graph.tasks.toSorted(byRank);
    this.#tasks = new Map(graph.tasks.map((t) => [taskKey(t), t]));
    this.#index = new ProjectIndex(graph.projects, graph.tasks.map((t) => t.task));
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

  /**
   * Returns the task that the ref resolves to, read from the given project or
   * from none. It is undefined when the ref resolves to no open task. Of several
   * tasks, the first in rank order wins (data.md, "Resolution").
   */
  resolveRef(ref: Ref, from: ProjectPath | null): ResolvedTask | undefined {
    const resolution = this.#index.resolve(from, ref);
    return resolution.kind === 'open' ? this.tasksAt(resolution.targets).toSorted(byRank)[0] : undefined;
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
    const tasks = this.tasks.filter((t) => t.task.project === path);
    return this.project(path).problems.length + tasks.reduce((n, t) => n + t.task.problems.length + t.problems.length, 0);
  }

  /** Returns the path that tells the project apart from others with its key, or null when no other project has it. */
  sharedKeyPath(path: ProjectPath): ProjectPath | null {
    return this.#index.sharesKey(path) ? path : null;
  }

  /** Returns the project's label: its key, with the path that sharedKeyPath gives. */
  projectLabel(path: ProjectPath): string {
    return withPath(this.project(path).key, this.sharedKeyPath(path));
  }

  /** Returns the ref that refParts gives, as one label. */
  refLabel(target: ResolvedTask, from: ProjectPath | null): string {
    const ref = this.#ref(target, from);
    return withPath(refText(ref), this.#refPath(target, ref));
  }

  /** Returns the ref to the task as a task file writes it, read from the given project (crossProjectRef). */
  writtenRef(target: ResolvedTask, from: ProjectPath | null): WrittenRef {
    return refText(this.#ref(target, from));
  }

  /** Returns the ref to the task as read from the given project, in parts. From no project, the ref is fully qualified. */
  refParts(target: ResolvedTask, from: ProjectPath | null): RefParts {
    const ref = this.#ref(target, from);
    return { project: refProjectText(ref), id: idText(ref.id), path: this.#refPath(target, ref) };
  }

  // A short id within the task's own project, and otherwise a project-qualified
  // ref (data.md, "Ref grammar").
  #ref(target: ResolvedTask, from: ProjectPath | null): Ref {
    const { project, id } = target.task;
    if (from === project) return { kind: 'local', id };
    return crossProjectRef(this.project(project).name, from === null ? null : this.project(from).name, id);
  }

  #refPath(target: ResolvedTask, ref: Ref): ProjectPath | null {
    return ref.kind === 'local' ? null : this.sharedKeyPath(target.task.project);
  }

  /** Returns the task that the typed ref resolves to from no project (fr-dp.md, FR4.4), or undefined when the text is no ref. */
  findRef(text: string): ResolvedTask | undefined {
    const ref = RefText.safeParse(text.trim());
    return ref.success ? this.resolveRef(ref.data, null) : undefined;
  }
}

function byRank(a: ResolvedTask, b: ResolvedTask): number {
  return a.rank - b.rank;
}

// A name that could mean two projects is followed by the path it means.
function withPath(text: string, path: ProjectPath | null): string {
  return path === null ? text : `${text} (${path})`;
}
