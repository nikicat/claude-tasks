// The heading of a List group or a Strata lane.

import { statusCounts, type PlanningStatus } from '../../model/task-graph.ts';
import type { Section } from '../arrange.ts';
import { counted } from '../text.ts';
import { useView } from '../use-view.ts';
import { ProjectName } from './TaskBits.tsx';

export function SectionHeading({ section }: { section: Section }) {
  const { board } = useView();
  const { head } = section;
  switch (head.kind) {
    case 'project': {
      const problems = board.problemCount(head.project);
      return (
        <>
          <ProjectName project={head.project} />
          {problems > 0 && (
            <span data-part="warning-badge" title="Files or refs in this project have problems">
              {counted(problems, 'warning')}
            </span>
          )}
          <Counts section={section} />
        </>
      );
    }
    case 'umbrella':
      return (
        <span data-part="visually-hidden">
          Umbrella {board.from(null).label(head.umbrella)}: {head.umbrella.task.title}
        </span>
      );
    case 'no-umbrella':
      return (
        <>
          <span data-part="group-title">Not in an umbrella</span>
          <Counts section={section} />
        </>
      );
    case 'cycle':
      return (
        <>
          <span data-part="group-title">Cycle</span>
          <span data-part="warning-badge">These tasks wait on each other, so none of them can start.</span>
          <Counts section={section} />
        </>
      );
  }
}

const COUNTED: PlanningStatus[] = ['doing', 'ready'];

function Counts({ section }: { section: Section }) {
  const counts = statusCounts(section.rows.map((r) => r.task));
  const parts = [`${section.rows.length} open`, ...COUNTED.filter((s) => counts[s] > 0).map((s) => `${counts[s]} ${s}`)];
  return <span data-part="group-counts">{parts.join(' · ')}</span>;
}
