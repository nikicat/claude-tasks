// The tasks skill reads this text (docs/design/dashboard/pv.md, "CLI and plugin integration").

import { join } from 'node:path';

import { idText, refText } from '../model/refs.ts';
import { byRank, openTargets, unresolvedRefs, type ResolvedTask, type TaskGraph, type TaskLocator } from '../model/task-graph.ts';

function listEntry({ project, file }: TaskLocator): string {
  return join(project, file).replaceAll(/[% \t]/g, encodeURIComponent);
}

interface Column {
  name: string;
  cell: (task: ResolvedTask) => string;
}

/**
 * Returns a header line, then one tab-separated line per task, in rank order.
 * skills/tasks/SKILL.md, "Overview and planning", gives the form of each cell.
 */
export function taskListText(graph: TaskGraph): string {
  const columns: readonly Column[] = [
    { name: 'project', cell: (t) => t.task.project },
    { name: 'id', cell: (t) => idText(t.task.id) },
    { name: 'planning', cell: (t) => t.planning },
    { name: 'waits-on', cell: (t) => openTargets(t.deps).map(listEntry).join(' ') },
    { name: 'needed-by', cell: (t) => t.dependents.map(listEntry).join(' ') },
    { name: 'unresolved', cell: (t) => unresolvedRefs(t.deps).map((u) => `${refText(u.ref)}:${u.kind}`).join(' ') },
    { name: 'file', cell: (t) => listEntry(t.task) },
    { name: 'title', cell: (t) => t.task.title.replaceAll(/\s+/g, ' ') },
  ];
  const rows = graph.tasks.toSorted(byRank).map((t) => columns.map((c) => c.cell(t)));
  return tsv(columns.map((c) => c.name), rows);
}

/**
 * Returns a header line, then one tab-separated line per project, in snapshot
 * order. A project with no open tasks has its line too. The name is the key
 * that refs give.
 */
export function projectListText(graph: TaskGraph): string {
  return tsv(['path', 'name'], graph.projects.map((p) => [p.path, p.key]));
}

function tsv(header: string[], rows: string[][]): string {
  return [header, ...rows].map((row) => `${row.join('\t')}\n`).join('');
}
