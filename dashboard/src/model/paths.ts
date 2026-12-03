// Domain types are zod schemas, so a value of one exists only after its schema
// has checked it (docs/adr/0003-zod-schemas-define-domain-types.md).

import { z } from 'zod';

export const AbsolutePath = z.string().startsWith('/').brand<'AbsolutePath'>();
export type AbsolutePath = z.infer<typeof AbsolutePath>;

// A project's path relative to the scan root, `.` for the root itself. It names
// the project in the URL (docs/design/dashboard/ui.md, "Visibility").
export const ProjectPath = z.string().min(1).refine((p) => !p.startsWith('/'), 'must be relative').brand<'ProjectPath'>();
export type ProjectPath = z.infer<typeof ProjectPath>;
