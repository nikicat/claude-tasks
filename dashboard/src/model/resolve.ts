// Ref resolution: a ref resolves in the referring project first, and otherwise
// to every project with the key it names (docs/design/dashboard/data.md, "Resolution").

import type { ProjectKey } from './project-name.ts';
import type { Project } from './project.ts';
import type { ProjectPath } from './paths.ts';
import { namedKey, type Ref, type TaskId } from './refs.ts';
import {
  locatorKey,
  locatorOf,
  openTargets,
  type Resolution,
  type Resolved,
  type ResolvedRef,
  taskKey,
  type TaskLocator,
  type Umbrellas,
} from './task-graph.ts';
import type { Task, TaskFilePath } from './task.ts';

export class ProjectIndex {
  readonly #projects: Map<ProjectPath, Project>;
  readonly #byKey: Map<ProjectKey, Project[]>;
  // Per project, the tasks with each id, in file name order.
  readonly #tasks: Map<ProjectPath, Map<TaskId, Task[]>>;

  constructor(projects: Project[], tasks: Task[]) {
    this.#projects = new Map(projects.map((p) => [p.path, p]));
    this.#byKey = Map.groupBy(projects, (p) => p.key);
    this.#tasks = new Map(
      Map.groupBy(tasks, (t) => t.project)
        .entries()
        .map(([project, inProject]) => [project, Map.groupBy(inProject.toSorted((a, b) => a.file.localeCompare(b.file)), (t) => t.id)]),
    );
  }

  project(path: ProjectPath): Project {
    return this.#projects.get(path)!;
  }

  /** Checks whether another project has the same key as the one at the path, as a clone and its worktree do. */
  sharesKey(path: ProjectPath): boolean {
    return this.#byKey.get(this.project(path).key)!.length > 1;
  }

  /**
   * Returns the task that a ref to the id resolves to in the given project. When
   * several files have the id, it is the first by file name (data.md, "Resolution").
   */
  taskWithId(project: ProjectPath, id: TaskId): Task | undefined {
    return this.#tasks.get(project)?.get(id)?.[0];
  }

  resolve(from: ProjectPath | null, ref: Ref): Resolution {
    const named = this.namedBy(ref, from);
    if (named.length === 0) return { kind: 'no-project' };
    const targets = named.flatMap((p) => {
      const task = this.taskWithId(p.path, ref.id);
      return task ? [locatorOf(task)] : [];
    });
    return isNonEmpty(targets) ? { kind: 'open', targets } : { kind: 'missing' };
  }

  /**
   * Returns the projects the ref names, read from the given project (data.md,
   * "Resolution"). Read from no project, a local ref names every project, and a
   * ref without a namespace names a project of that short name in any namespace.
   */
  namedBy(ref: Ref, from: ProjectPath | null): Project[] {
    if (from === null) return this.#namedFromNoProject(ref);
    const referring = this.project(from);
    if (ref.kind === 'local') return [referring];
    const key = namedKey(ref, referring.name);
    if (referring.key === key) return [referring];
    return this.#byKey.get(key) ?? [];
  }

  #namedFromNoProject(ref: Ref): Project[] {
    switch (ref.kind) {
      case 'local':
        return [...this.#projects.values()];
      case 'sameNamespace':
        return [...this.#projects.values()].filter((p) => p.name.name === ref.project);
      case 'qualified':
        return this.#byKey.get(namedKey(ref)) ?? [];
    }
  }

  /**
   * Returns the task's deps and umbrellas, resolved, and its resolution problems.
   * A dep that resolves only to the task itself is left out and returned as a
   * self-dep problem.
   */
  resolveTask(task: Task): Resolved {
    const deps = this.#resolveRefs(task, task.deps);
    const sharing = this.#filesSharingId(task);
    return {
      deps: deps.resolved,
      umbrella: umbrellasOf(openTargets(this.#resolveRefs(task, task.partOf).resolved)),
      problems: [
        ...deps.toSelf.map((ref) => ({ kind: 'self-dep' as const, ref })),
        ...(sharing.length > 0 ? [{ kind: 'duplicate-id' as const, files: sharing }] : []),
      ],
    };
  }

  // Resolves the refs from the task's project and leaves the task itself out of
  // their targets. A ref left with no target goes in toSelf.
  #resolveRefs(task: Task, refs: Ref[]): { resolved: ResolvedRef[]; toSelf: Ref[] } {
    const self = taskKey(task);
    const resolved: ResolvedRef[] = [];
    const toSelf: Ref[] = [];
    for (const ref of refs) {
      const resolution = this.resolve(task.project, ref);
      if (resolution.kind !== 'open') {
        resolved.push({ ref, resolution });
        continue;
      }
      const targets = resolution.targets.filter((t) => locatorKey(t) !== self);
      if (isNonEmpty(targets)) resolved.push({ ref, resolution: { kind: 'open', targets } });
      else toSelf.push(ref);
    }
    return { resolved, toSelf };
  }

  // The files in the task's project that use its id, itself included, when there are two or more.
  #filesSharingId(task: Task): TaskFilePath[] {
    const files = (this.#tasks.get(task.project)?.get(task.id) ?? []).map((t) => t.file);
    return files.length > 1 ? files : [];
  }
}

function isNonEmpty<T>(items: T[]): items is [T, ...T[]] {
  return items.length > 0;
}

// The first umbrella in body order is the primary one (data.md, "Resolution").
function umbrellasOf(targets: TaskLocator[]): Umbrellas | null {
  const [primary, ...also] = new Map(targets.map((t) => [locatorKey(t), t])).values();
  return primary ? { primary, also } : null;
}
