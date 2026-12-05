import { Button } from 'react-aria-components';

import type { ResolvedTask } from '../../model/task-graph.ts';
import type { ProjectPath } from '../../model/paths.ts';
import type { Tag } from '../../model/task.ts';
import { emphasisLabel, type Emphasis } from '../emphasis.ts';
import { tagStyle } from '../tag-colors.ts';
import { useTaskNav } from '../task-nav.ts';
import { useView } from '../use-view.ts';

export function TaskId({ task, from }: { task: ResolvedTask; from: ProjectPath | null }) {
  const { board } = useView();
  const { project, id, path } = board.from(from).parts(task);
  return (
    <span data-part="task-id">
      {project !== null && <span data-part="ref-project">{project}</span>}
      <span data-part="ref-id">{id}</span>
      {path !== null && <span data-part="ref-path">{path}</span>}
    </span>
  );
}

export function Tags({ task }: { task: ResolvedTask }) {
  return task.task.tags.map((tag) => <TagChip key={tag} tag={tag} />);
}

export function TagChip({ tag }: { tag: Tag }) {
  return (
    <span data-part="chip" data-chip="tag" data-tag={tag} style={tagStyle(tag)}>
      {tag}
    </span>
  );
}

/**
 * How a related row stands to the selected task, in words. Screen readers get
 * it; sighted users see the tint, and the label is hidden (ui.md, "Selection
 * and highlighting"). A user stylesheet can show it again.
 */
export function RelatedLabel({ emphasis }: { emphasis: Emphasis }) {
  const label = emphasisLabel(emphasis);
  return label === null ? null : (
    <span data-part="related-label" data-emphasis={emphasis.level}>
      {label}
    </span>
  );
}

// The namespace and the short name are separate parts, so a narrow place such
// as the rail can shorten the namespace and keep the name whole.
export function ProjectName({ project }: { project: ProjectPath }) {
  const { board } = useView();
  const path = board.sharedKeyPath(project);
  const name = board.project(project).name;
  return (
    <span data-part="project-name" title={path ?? undefined}>
      {name.kind === 'qualified' && <span data-part="project-namespace">{name.namespace}/</span>}
      <span data-part="project-short-name">{name.name}</span>
      {path !== null && <span data-part="project-path">{path}</span>}
    </span>
  );
}

export function ClearSelectionButton() {
  const nav = useTaskNav();
  return (
    <Button data-part="button" onPress={nav.close}>
      Clear selection
    </Button>
  );
}
