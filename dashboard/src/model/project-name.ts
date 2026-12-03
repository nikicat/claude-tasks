// A project is named by its directory, unless an optional source such as a VCS
// adapter knows a better name (docs/adr/0004-no-vcs-dependency.md).

import { z } from 'zod';

// The characters a namespace or project name may have in a ref.
export const NAME_PATTERN = String.raw`[A-Za-z0-9_.-]+`;

// The optional first part of a project name. It tells apart projects with the
// same short name, and a ref without one resolves in the referring project's
// namespace (docs/design/dashboard/data.md, "Ref grammar").
export const Namespace = z.string().regex(new RegExp(`^${NAME_PATTERN}$`)).brand<'Namespace'>();
export type Namespace = z.infer<typeof Namespace>;

// The name part of `namespace/name`, or the whole of a bare name.
export const ProjectShortName = z.string().min(1).brand<'ProjectShortName'>();
export type ProjectShortName = z.infer<typeof ProjectShortName>;

export const ProjectKey = z.string().min(1).brand<'ProjectKey'>();
export type ProjectKey = z.infer<typeof ProjectKey>;

export const ProjectName = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('qualified'), namespace: Namespace, name: ProjectShortName }),
  z.object({ kind: z.literal('bare'), name: ProjectShortName }),
]);
export type ProjectName = z.infer<typeof ProjectName>;

export function projectKey(project: ProjectName): ProjectKey {
  return ProjectKey.parse(project.kind === 'qualified' ? `${project.namespace}/${project.name}` : project.name);
}

export function bareName(directory: string): ProjectName {
  return ProjectName.parse({ kind: 'bare', name: directory });
}
