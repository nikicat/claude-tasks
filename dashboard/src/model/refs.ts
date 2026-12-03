// Task ids and refs follow the forms that the tasks skill writes
// (skills/tasks/SKILL.md, "Referring to tasks").

import { z } from 'zod';

import { NAME_PATTERN, Namespace, ProjectShortName } from './project-name.ts';

// Ids drawn before the skill excluded `i l o u` still exist, so readers accept
// all of 0-9a-z (docs/design/dashboard/data.md, "Input").
const ID = String.raw`[0-9a-z]{5}|\d{4}`;

export const TaskId = z.string().regex(new RegExp(`^(?:${ID})$`)).brand<'TaskId'>();
export type TaskId = z.infer<typeof TaskId>;

export const Ref = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('local'), id: TaskId }),
  z.object({ kind: z.literal('sameNamespace'), project: ProjectShortName, id: TaskId }),
  z.object({ kind: z.literal('qualified'), namespace: Namespace, project: ProjectShortName, id: TaskId }),
]);
export type Ref = z.infer<typeof Ref>;

const REF = new RegExp(String.raw`^(?:(?:(?<namespace>${NAME_PATTERN})/)?(?<project>${NAME_PATTERN})#)?T(?<id>${ID})$`);

// A ref as written in a task: `T<id>`, `name#T<id>` or `namespace/name#T<id>`.
export const RefText = z
  .string()
  .regex(REF)
  .transform((text) => {
    const { namespace, project, id } = REF.exec(text)!.groups!;
    if (namespace !== undefined && project !== undefined) return { kind: 'qualified' as const, namespace, project, id };
    if (project !== undefined) return { kind: 'sameNamespace' as const, project, id };
    return { kind: 'local' as const, id };
  })
  .pipe(Ref);
