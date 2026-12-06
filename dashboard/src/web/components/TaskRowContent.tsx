// A List row, which Strata rows reuse (ui.md, "List" and "Strata").

import type { Row } from '../arrange.ts';
import type { Board } from '../board.ts';
import type { Emphasis } from '../emphasis.ts';
import { StatusIcon } from './StatusIcon.tsx';
import { isUmbrella } from '../../model/task-graph.ts';
import { counted } from '../text.ts';
import { useView } from '../use-view.ts';
import { RelatedLabel, Tags, TaskId } from './TaskBits.tsx';

export function TaskRowContent({ row, emphasis }: { row: Row; emphasis: Emphasis }) {
  const { board } = useView();
  const { task } = row;
  const also = board.tasksAt(task.umbrella?.also ?? []);
  const refs = board.from(task.task.project);
  return (
    <>
      <StatusIcon status={task.planning} />
      <TaskId task={task} from={row.context} />
      <span data-part="task-title">{task.task.title}</span>
      <Tags task={task} />
      {also.map((u) => (
        <span key={u.task.file} data-part="chip" data-chip="also-part-of">
          also part of {refs.label(u)}
        </span>
      ))}
      <RelatedLabel emphasis={emphasis} />
      <span data-part="relations">{relations(board, row)}</span>
    </>
  );
}

// Open relations only: what the task waits on and what waits on it, or an umbrella's open steps.
function relations(board: Board, { task }: Row): string {
  if (isUmbrella(task)) return `${counted(task.steps.length, 'step')} open`;
  const parts = [];
  const waits = board.openDeps(task).length;
  if (waits > 0) parts.push(`waits on ${waits}`);
  if (task.dependents.length > 0) parts.push(`blocks ${task.dependents.length}`);
  return parts.join(' · ');
}
