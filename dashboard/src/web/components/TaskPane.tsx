// The open task in full. One component has two presentations: the side pane
// beside a listed view, and the Task view (fr-dp.md, DP6; ui.md, "Layout" and "Task view").

import { createContext, useState, type ComponentProps, type ReactNode } from 'react';
import Markdown, { type Components, type ExtraProps } from 'react-markdown';
import { Button, Dialog, Link, Modal, ToggleButton } from 'react-aria-components';
import remarkGfm from 'remark-gfm';

import type { RelationDirection } from '../../model/derive.ts';
import { isShown } from '../../model/filter.ts';
import { refText } from '../../model/refs.ts';
import { taskKey, umbrellaLocators, unresolvedRefs, type ResolvedTask, type UnresolvedKind } from '../../model/task-graph.ts';
import { RELATION_LABEL } from '../emphasis.ts';
import { counted } from '../text.ts';
import { remarkDropTitle, remarkTaskRefs, taskRefOf } from '../markdown.ts';
import { useNarrowScreen } from '../narrow-screen.ts';
import { useProvided } from '../provided.ts';
import { placeOf, useTaskNav, type BackTo, type PaneVariant } from '../task-nav.ts';
import { useView } from '../use-view.ts';
import { StatusIcon } from './StatusIcon.tsx';
import { Resizer, type PanelSize } from './Resizer.tsx';
import { ClearSelectionButton, Tags, TaskId } from './TaskBits.tsx';

const PANE_LABEL = 'Selected task';

// The heading level of the task's title. The body's own headings sit below it.
type TitleLevel = 1 | 2;

// The task the pane shows. Its links and ids read refs from that task's project.
interface OpenPane {
  task: ResolvedTask;
  titleLevel: TitleLevel;
}

const PaneContext = createContext<OpenPane | null>(null);
PaneContext.displayName = 'PaneContext';

const usePane = (): OpenPane => useProvided(PaneContext);

// Returns the task pane beside the main area on a wide screen, and in a
// full-screen dialog on a narrow screen (ui.md, "Layout"). It returns nothing
// while no task is open, or while the open task is shown in the Task view.
export function SidePane({ size }: { size: PanelSize }) {
  const nav = useTaskNav();
  const narrow = useNarrowScreen();
  const open = placeOf(nav.opened) === 'side';
  if (!narrow)
    return open ? (
      <>
        <Resizer size={size} />
        <TaskPane />
      </>
    ) : null;
  return (
    <Modal data-part="pane-modal" isDismissable isOpen={open} onOpenChange={(isOpen) => !isOpen && nav.close()}>
      <Dialog data-part="pane-dialog" aria-label={PANE_LABEL}>
        <TaskPane />
      </Dialog>
    </Modal>
  );
}

export function TaskPane() {
  const { opened } = useTaskNav();
  switch (opened.kind) {
    case 'none':
      return null;
    case 'gone':
      // ui.md, "Empty and error states".
      return (
        <PaneFrame variant={opened.where}>
          {opened.where === 'page' && (
            <PaneBar>
              <BackButton />
            </PaneBar>
          )}
          <p data-part="empty-state" role="status">
            This task is no longer open (closed, renamed, or its file was removed).
          </p>
          {opened.where === 'side' && (
            <div data-part="pane-actions">
              <ClearSelectionButton />
            </div>
          )}
        </PaneFrame>
      );
    case 'side':
      return (
        <PaneContext value={{ task: opened.task, titleLevel: 2 }}>
          <PaneFrame variant="side">
            <SidePaneBar />
            <TaskHeading />
            <Relations />
            <TaskBody />
          </PaneFrame>
        </PaneContext>
      );
    case 'page':
      return (
        <PaneContext value={{ task: opened.task, titleLevel: 1 }}>
          <PaneFrame variant="page">
            <PageBar />
            <article data-part="pane-main">
              <TaskHeading lead={<TaskId task={opened.task} from={null} />} />
              <TaskBody />
            </article>
            <aside data-part="pane-relations" aria-label="Relations">
              <Relations />
              <UmbrellaSteps />
            </aside>
          </PaneFrame>
        </PaneContext>
      );
  }
}

// The side pane is an aside beside the listed view. The Task view is the page itself.
function PaneFrame({ variant, children }: { variant: PaneVariant; children: ReactNode }) {
  return variant === 'side' ? (
    <aside data-part="pane" data-variant="side" aria-label={PANE_LABEL}>
      {children}
    </aside>
  ) : (
    <div data-part="pane" data-variant="page">
      {children}
    </div>
  );
}

function PaneBar({ lead, children }: { lead?: ReactNode; children: ReactNode }) {
  return (
    <div data-part="pane-bar">
      {lead}
      <div data-part="pane-actions">{children}</div>
    </div>
  );
}

function CopyRefButton() {
  const nav = useTaskNav();
  const { task } = usePane();
  return (
    <Button data-part="button" onPress={nav.copyRef}>
      {nav.copied === taskKey(task) ? 'Copied' : 'Copy ref'}
    </Button>
  );
}

function SidePaneBar() {
  const nav = useTaskNav();
  const { task } = usePane();
  return (
    <PaneBar lead={<TaskId task={task} from={null} />}>
      <CopyRefButton />
      <Button data-part="button" aria-label="Maximize to Task view" onPress={nav.maximize}>
        <Icon path="M7 1.5 L10.5 1.5 L10.5 5 M10.5 1.5 L6.5 5.5 M5 10.5 L1.5 10.5 L1.5 7 M1.5 10.5 L5.5 6.5" />
      </Button>
      <Button data-part="button" aria-label="Close" onPress={nav.close}>
        <Icon path="M2 2 L10 10 M10 2 L2 10" />
      </Button>
    </PaneBar>
  );
}

function PageBar() {
  const nav = useTaskNav();
  return (
    <PaneBar
      lead={
        <span data-part="pane-position">
          {nav.position === null ? 'Not in the list' : `${nav.position + 1} of ${nav.rows.length}`} · <kbd>[</kbd> <kbd>]</kbd> to step
        </span>
      }
    >
      <CopyRefButton />
      <BackButton />
    </PaneBar>
  );
}

// The back button's look by where it leads (ui.md, "Task view").
const BACK_BUTTON: Record<BackTo, { label: string; icon: string }> = {
  // The maximize icon with its arrows turned inwards.
  list: { label: 'Back to the list', icon: 'M6.5 2 L6.5 5.5 L10 5.5 M6.5 5.5 L10.5 1.5 M5.5 10 L5.5 6.5 L2 6.5 M5.5 6.5 L1.5 10.5' },
  // A curved return arrow.
  task: { label: 'Back', icon: 'M4 2.5 L1.5 5 L4 7.5 M1.5 5 L7.5 5 A3 3 0 0 1 7.5 11 L5.5 11' },
};

function BackButton() {
  const nav = useTaskNav();
  const { label, icon } = BACK_BUTTON[nav.backTo];
  return (
    <Button data-part="button" aria-label={label} onPress={nav.back}>
      <Icon path={icon} />
    </Button>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <svg data-part="icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function TaskHeading({ lead }: { lead?: ReactNode }) {
  const { board } = useView();
  const { task, titleLevel } = usePane();
  const Title = `h${titleLevel}` as const;
  return (
    <header data-part="pane-heading">
      {lead}
      <Title data-part="pane-title">{task.task.title}</Title>
      <div data-part="pane-chips">
        <span data-part="chip" data-chip="status" data-status={task.planning}>
          <StatusIcon status={task.planning} />
          {task.planning}
        </span>
        <Tags task={task} />
        {board.tasksAt(umbrellaLocators(task.umbrella)).map((u) => (
          <span key={taskKey(u)} data-part="chip" data-chip="part-of">
            part of <TaskLink target={u} />
          </span>
        ))}
      </div>
      <div data-part="pane-path">{board.filePath(task.task)}</div>
    </header>
  );
}

// The target's id as the open task's file would write it.
function PaneTaskId({ task }: { task: ResolvedTask }) {
  return <TaskId task={task} from={usePane().task.task.project} />;
}

// A link that opens the target task in place of the open one.
function TaskLink({ target, children }: { target: ResolvedTask; children?: ReactNode }) {
  const nav = useTaskNav();
  return (
    <Link data-part="task-link" onPress={() => nav.open(target)}>
      {children ?? <PaneTaskId task={target} />}
    </Link>
  );
}

function Relations() {
  const { board } = useView();
  const { task } = usePane();
  const deps = board.openDeps(task);
  const blocks = board.tasksAt(task.dependents);
  return (
    <>
      <RelationList list="up" heading={`${RELATION_LABEL.up} · ${deps.length} open`} tasks={deps}>
        <UnresolvedRefs />
      </RelationList>
      <RelationList list="down" heading={`${RELATION_LABEL.down} · ${blocks.length}`} tasks={blocks} />
    </>
  );
}

function UmbrellaSteps() {
  const { board } = useView();
  const { task } = usePane();
  const umbrella = task.umbrella && board.task(task.umbrella.primary);
  if (!umbrella) return null;
  const lead = (
    <p data-part="pane-umbrella">
      <TaskLink target={umbrella}>
        <PaneTaskId task={umbrella} /> {umbrella.task.title}
      </TaskLink>
    </p>
  );
  return <RelationList list="steps" heading="Umbrella · other open steps" lead={lead} tasks={board.tasksAt(umbrella.steps).filter((t) => t !== task)} />;
}

// The two sides of the open task, and the umbrella's other open steps.
type RelationListKind = RelationDirection | 'steps';

// The data-list names that ui.md, "Customizing the look" documents.
const LIST_NAMES: Record<RelationListKind, string> = { up: 'depends-on', down: 'blocks', steps: 'steps' };

interface RelationListProps {
  list: RelationListKind;
  heading: string;
  tasks: ResolvedTask[];
  // Shown above the rows. The children are shown below them.
  lead?: ReactNode;
  children?: ReactNode;
}

function RelationList({ list, heading, tasks, lead, children }: RelationListProps) {
  const { visibility } = useView();
  const id = `relations-${LIST_NAMES[list]}`;
  return (
    <section data-part="dep-list" data-list={LIST_NAMES[list]} aria-labelledby={id}>
      <h3 id={id} data-part="dep-heading">
        {heading}
      </h3>
      {lead}
      {tasks.length > 0 && (
        <ul data-part="dep-rows">
          {tasks.map((t) => {
            const visible = isShown(visibility, t.task.project);
            return (
              <li key={taskKey(t)}>
                <TaskLink target={t}>
                  <span data-part="dep-row" data-visible={visible}>
                    <StatusIcon status={t.planning} />
                    <PaneTaskId task={t} />
                    <span data-part="dep-title">{t.task.title}</span>
                    {!visible && <span data-part="dep-note">not visible</span>}
                  </span>
                </TaskLink>
              </li>
            );
          })}
        </ul>
      )}
      {children}
    </section>
  );
}

// The note the pane shows beside a dep that names no open task, by how the ref
// failed to resolve (data.md, "Resolution").
const UNRESOLVED: Record<UnresolvedKind, string> = {
  missing: 'not open: closed, or a typo',
  'no-project': 'no scanned project has this name',
};

function UnresolvedRefs() {
  const { task } = usePane();
  const [shown, setShown] = useState(false);
  const unresolved = unresolvedRefs(task.deps);
  if (unresolved.length === 0) return null;
  return (
    <>
      <ToggleButton data-part="link-button" isSelected={shown} onChange={setShown}>
        {shown ? 'Hide' : 'Show'} {counted(unresolved.length, 'unresolved ref')}
      </ToggleButton>
      {shown && (
        <ul data-part="dep-rows">
          {unresolved.map(({ ref, kind }) => (
            <li key={refText(ref)} data-part="dep-row" data-resolution={kind}>
              <span data-part="task-id">{refText(ref)}</span>
              <span data-part="dep-note">{UNRESOLVED[kind]}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

// The body's headings move down below the title. A level-1 heading after the
// title sits at the level of a level-2 one.
function bodyComponents(titleLevel: TitleLevel): Components {
  const headings = HEADING_TAGS.map((tag, i) => [tag, HEADING_TAGS[Math.min(5, Math.max(1, i) + titleLevel - 1)]!] as const);
  return { ...Object.fromEntries(headings), a: BodyLink };
}

const BODY_COMPONENTS: Record<TitleLevel, Components> = { 1: bodyComponents(1), 2: bodyComponents(2) };

// A task ref opens its task in the pane. Any other link opens in a new tab.
function BodyLink({ node, href, children }: ComponentProps<'a'> & ExtraProps) {
  const { board } = useView();
  const { task } = usePane();
  const ref = taskRefOf(node);
  if (!ref) {
    return (
      <a href={href} target="_blank" rel="noreferrer noopener">
        {children}
      </a>
    );
  }
  const target = board.from(task.task.project).resolve(ref);
  return target ? (
    <TaskLink target={target}>{children}</TaskLink>
  ) : (
    <span data-part="task-link" data-resolved="false" title="Not an open task">
      {children}
    </span>
  );
}

function TaskBody() {
  const { task, titleLevel } = usePane();
  return (
    <div data-part="task-body">
      {/* Raw HTML in a task file is not rendered (fr-dp.md, DP6.2). */}
      <Markdown remarkPlugins={[remarkGfm, remarkDropTitle, remarkTaskRefs]} skipHtml components={BODY_COMPONENTS[titleLevel]}>
        {task.task.body}
      </Markdown>
    </div>
  );
}
