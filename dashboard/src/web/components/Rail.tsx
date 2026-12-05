// Every rail entry is a filter shortcut (ui.md, "Projects" and "Visibility").

import { useMemo } from 'react';
import { Button, ToggleButton, type PressEvent } from 'react-aria-components';

import { hasTag, isOnlyShown, isShown, keepOnlyTag, onlyStatus, onlyUmbrellas, showOnly, tagCounts, toggleEye, toggleOnlyStatus, toggleOnlyUmbrellas, toggleShown, toggleTag } from '../../model/filter.ts';
import type { Project } from '../../model/project.ts';
import { isUmbrella, statusCounts } from '../../model/task-graph.ts';
import { counted } from '../text.ts';
import { useSetFilter, useSetVisibility, useView } from '../use-view.ts';
import { ProjectName, TagChip } from './TaskBits.tsx';

export function Rail() {
  const { board, filter, visibility, visible } = useView();
  const setFilter = useSetFilter();
  const setVisibility = useSetVisibility();
  const perProject = useMemo(() => Map.groupBy(board.tasks, (t) => t.task.project), [board]);
  const tags = useMemo(() => tagCounts(visible), [visible]);
  const { ready } = useMemo(() => statusCounts(visible), [visible]);
  const umbrellas = visible.filter(isUmbrella).length;

  return (
    <nav data-part="rail" aria-label="Projects and filters">
      <section data-part="rail-section" aria-labelledby="rail-projects">
        <h2 id="rail-projects" data-part="rail-heading">
          Projects
        </h2>
        <div data-part="rail-row" data-visible="true">
          <Button data-part="rail-button" aria-pressed={visibility.kind === 'all'} onPress={() => setVisibility({ kind: 'all' })}>
            <span>All projects</span>
            <span data-part="count">{board.tasks.length}</span>
          </Button>
        </div>
        {board.projects.map((project) => (
          <ProjectRow key={project.path} project={project} count={perProject.get(project.path)?.length ?? 0} />
        ))}
      </section>
      <section data-part="rail-section" aria-labelledby="rail-quick">
        <h2 id="rail-quick" data-part="rail-heading">
          Quick filters
        </h2>
        <div data-part="rail-row">
          <Button data-part="rail-button" aria-pressed={onlyStatus(filter, 'ready')} onPress={() => setFilter(toggleOnlyStatus(filter, 'ready'))}>
            <span>Ready to start</span>
            <span data-part="count" data-status="ready">
              {ready}
            </span>
          </Button>
        </div>
        <div data-part="rail-row">
          <Button
            data-part="rail-button"
            aria-pressed={onlyUmbrellas(filter)}
            onPress={() => setFilter(toggleOnlyUmbrellas(filter))}
          >
            <span>Umbrellas</span>
            <span data-part="count">{umbrellas}</span>
          </Button>
        </div>
      </section>
      {tags.length > 0 && (
        <section data-part="rail-section" aria-labelledby="rail-tags">
          <h2 id="rail-tags" data-part="rail-heading">
            Tags
          </h2>
          {tags.map(({ tag, count }) => (
            <div key={tag} data-part="rail-row">
              <Button data-part="rail-button" aria-pressed={hasTag(filter, tag)} onPress={(e) => setFilter(isToggleClick(e) ? toggleTag(filter, tag) : keepOnlyTag(filter, tag))}>
                <TagChip tag={tag} />
                <span data-part="count">{count}</span>
              </Button>
            </div>
          ))}
        </section>
      )}
    </nav>
  );
}

// A Ctrl/⌘-click adds the clicked project to the shown projects, or the clicked tag to the tag filter, or
// removes it. A plain click keeps only that project or tag (ui.md, "Visibility" and "Layout").
function isToggleClick(e: PressEvent): boolean {
  return e.ctrlKey || e.metaKey;
}

function ProjectRow({ project, count }: { project: Project; count: number }) {
  const { board, visibility } = useView();
  const setVisibility = useSetVisibility();
  const { path } = project;
  const shown = isShown(visibility, path);
  const problems = board.problemCount(path);
  return (
    <div data-part="rail-row" data-visible={shown}>
      <Button
        data-part="rail-button"
        aria-pressed={isOnlyShown(visibility, path)}
        onPress={(e) => setVisibility(isToggleClick(e) ? toggleShown(visibility, path) : showOnly(path))}
      >
        <ProjectName project={path} />
        {problems > 0 && (
          <span data-part="warning-badge" title={counted(problems, 'warning')}>
            ⚠ {problems}
          </span>
        )}
        <span data-part="count">{count}</span>
      </Button>
      <ToggleButton data-part="eye" isSelected={shown} onChange={() => setVisibility(toggleEye(visibility, path))} aria-label={`Show ${board.projectLabel(path)}`}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M1.5 8 C3.5 4.5 5.5 3.5 8 3.5 C10.5 3.5 12.5 4.5 14.5 8 C12.5 11.5 10.5 12.5 8 12.5 C5.5 12.5 3.5 11.5 1.5 8 Z" />
          {shown ? <circle cx="8" cy="8" r="2" /> : <path d="M2.5 13.5 L13.5 2.5" />}
        </svg>
      </ToggleButton>
    </div>
  );
}
