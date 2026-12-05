// One scan of a directory. Its schema's encode is what the server sends and its
// decode is what the browser reads, so both edges check the same shape (ADR 0003).

import { z } from 'zod';

import { Project } from './project.ts';
import { Instant } from './instant.ts';
import { AbsolutePath } from './paths.ts';
import { Task } from './task.ts';

export const Snapshot = z.object({
  scannedAt: Instant,
  root: AbsolutePath,
  projects: z.array(Project),
  tasks: z.array(Task),
});
export type Snapshot = z.output<typeof Snapshot>;
// The JSON form of a snapshot.
export type SnapshotJson = z.input<typeof Snapshot>;
