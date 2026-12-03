// A task is one Markdown file in `.tasks/` named `<id>-<slug>.md`, with YAML
// front matter and optional sections (skills/tasks/SKILL.md, "Layout").

import type { Heading, Root, RootContent, Yaml } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { frontmatterFromMarkdown } from 'mdast-util-frontmatter';
import { toString } from 'mdast-util-to-string';
import { frontmatter } from 'micromark-extension-frontmatter';
import { visit } from 'unist-util-visit';
import { parseDocument } from 'yaml';
import { z } from 'zod';

import type { ProjectPath } from './paths.ts';
import { RefText, TaskId, type Ref } from './refs.ts';
import {
  Markdown,
  parseStatus,
  PlainText,
  Tag,
  Task,
  TASKS_DIR,
  TaskFilePath,
  TasksEntry,
  type SectionName,
  type TaskProblem,
} from './task.ts';

// A task as the reader assembles it, before the `Task` schema checks and brands it.
type TaskInput = z.input<typeof Task>;

export const Slug = z.string().min(1).brand<'Slug'>();
export type Slug = z.infer<typeof Slug>;

export function tasksEntry(name: string): TasksEntry {
  return TasksEntry.parse(`${TASKS_DIR}/${name}`);
}

export interface TaskFileName {
  id: TaskId;
  slug: Slug;
  file: TaskFilePath;
}

// A file is a task when its name has the form `*-*.md`, so `README.md` is not one
// (skills/tasks/SKILL.md, "Layout").
export type TaskFileNameParse = { kind: 'task'; name: TaskFileName } | { kind: 'bad-id' } | { kind: 'other' };

export function parseTaskFileName(name: string): TaskFileNameParse {
  const groups = /^(?<id>[^-]+)-(?<slug>.+)\.md$/.exec(name)?.groups;
  if (!groups) return { kind: 'other' };
  const id = TaskId.safeParse(groups.id);
  if (!id.success) return { kind: 'bad-id' };
  const slug = Slug.parse(groups.slug);
  return { kind: 'task', name: { id: id.data, slug, file: TaskFilePath.parse(`${TASKS_DIR}/${id.data}-${slug}.md`) } };
}

// The whole text of a task file, front matter included.
export const TaskFileText = z.string().brand<'TaskFileText'>();
export type TaskFileText = z.infer<typeof TaskFileText>;

export function readTask(project: ProjectPath, name: TaskFileName, text: TaskFileText): Task {
  const tree = fromMarkdown(text, { extensions: [frontmatter()], mdastExtensions: [frontmatterFromMarkdown()] });
  const frontMatter = tree.children[0]?.type === 'yaml' ? tree.children[0] : null;
  const header = frontMatter ? readHeader(frontMatter) : NO_FRONT_MATTER;
  const title = readTitle(tree, name.slug);
  // Input errors were already turned into problems, so a failure here is a bug in this reader.
  return Task.parse({
    project,
    id: name.id,
    file: name.file,
    title: title.text,
    status: header.status,
    deps: header.deps,
    tags: header.tags,
    partOf: partOfRefs(tree),
    sections: sectionsOf(text, tree),
    body: bodyAfter(text, frontMatter),
    extra: header.extra,
    problems: [...header.problems, ...title.problems],
  } satisfies TaskInput);
}

// --- front matter

// `due` is accepted and dropped: due dates are not tracked (docs/design/dashboard/README.md, C7).
const FRONT_MATTER = z
  .object({
    status: z.string().optional(),
    deps: z.array(z.string()).default([]),
    tags: z.array(Tag).default([]),
    due: z.unknown().optional(),
  })
  .catchall(z.unknown());

type Header = Pick<Task, 'status' | 'deps' | 'tags' | 'extra' | 'problems'>;

function headerWithProblem(problem: TaskProblem): Header {
  return { status: { kind: 'missing' }, deps: [], tags: [], extra: {}, problems: [problem] };
}

const NO_FRONT_MATTER = headerWithProblem({ kind: 'no-front-matter' });

function readHeader(frontMatter: Yaml): Header {
  const document = parseDocument(frontMatter.value, { uniqueKeys: true });
  if (document.errors.length > 0) {
    return headerWithProblem({ kind: 'bad-front-matter', message: document.errors[0]!.message });
  }
  const parsed = FRONT_MATTER.safeParse(document.toJS() ?? {});
  if (!parsed.success) {
    return headerWithProblem({ kind: 'bad-front-matter', message: z.prettifyError(parsed.error) });
  }
  const { status, deps, tags, due: _due, ...extra } = parsed.data;
  const refs = deps.map((asWritten) => ({ asWritten, ref: RefText.safeParse(asWritten) }));
  return {
    status: parseStatus(status),
    deps: refs.flatMap(({ ref }) => (ref.success ? [ref.data] : [])),
    tags,
    extra,
    problems: refs.flatMap(({ asWritten, ref }) => (ref.success ? [] : [{ kind: 'bad-ref', asWritten } as const])),
  };
}

// --- body

function bodyAfter(text: TaskFileText, frontMatter: Yaml | null): Markdown {
  return Markdown.parse(frontMatter ? text.slice(span(frontMatter).end).replace(/^\r?\n/, '') : text);
}

function plainText(heading: Heading): PlainText {
  return PlainText.parse(toString(heading));
}

// A task without a `#` title is shown under its slug, so it still has a name in every list.
function readTitle(tree: Root, slug: Slug): { text: PlainText; problems: TaskProblem[] } {
  const heading = tree.children.find((node): node is Heading => node.type === 'heading' && node.depth === 1);
  return heading
    ? { text: plainText(heading), problems: [] }
    : { text: PlainText.parse(slug.replaceAll('-', ' ')), problems: [{ kind: 'no-title' }] };
}

const SECTION_BY_HEADING = new Map<PlainText, SectionName>(
  (
    [
      ['goal', 'goal'],
      ['decisions', 'decisions'],
      ['ruled out', 'ruledOut'],
      ['state', 'state'],
      ['next', 'next'],
    ] as const
  ).map(([heading, name]) => [PlainText.parse(heading), name]),
);

// A section runs from its `##` heading to the next heading of level 1 or 2.
function sectionsOf(text: TaskFileText, tree: Root): TaskInput['sections'] {
  const headings = tree.children.filter((node): node is Heading => node.type === 'heading' && node.depth <= 2);
  return Object.fromEntries(
    headings.flatMap((heading, i) => {
      const name = heading.depth === 2 ? SECTION_BY_HEADING.get(PlainText.parse(toString(heading).toLowerCase())) : undefined;
      const next = headings[i + 1];
      const content = Markdown.parse(text.slice(span(heading).end, next ? span(next).start : text.length).trim());
      return name && content ? [[name, content]] : [];
    }),
  );
}

// `part of <ref>` in prose marks the umbrella a step belongs to (skills/tasks/SKILL.md,
// "One task, one step"). Code spans and code blocks are not prose.
const PART_OF = /\b[Pp]art of\s+(\S+)/g;

function partOfRefs(tree: Root): Ref[] {
  const prose: PlainText[] = [];
  visit(tree, 'text', (node) => {
    prose.push(PlainText.parse(node.value));
  });
  const tokens = prose.flatMap((value) => Array.from(value.matchAll(PART_OF), (m) => m[1]!.replace(/[.,;:)]+$/, '')));
  return [...new Set(tokens)].flatMap((token) => {
    const ref = RefText.safeParse(token);
    return ref.success ? [ref.data] : [];
  });
}

function span(node: RootContent): { start: number; end: number } {
  return { start: node.position!.start.offset!, end: node.position!.end.offset! };
}
