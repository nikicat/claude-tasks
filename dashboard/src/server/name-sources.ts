// A project is named by its directory unless an optional name source, such as a
// VCS adapter, recognizes it and knows a better name (docs/adr/0004-no-vcs-dependency.md).

import { basename } from 'node:path';

import type { AbsolutePath } from '../model/paths.ts';
import { bareName, type ProjectName } from '../model/project-name.ts';
import { gitRemoteName } from './git-remote-name.ts';

export interface NameSource {
  /** Returns null when the source does not recognize the directory. */
  name(project: AbsolutePath): Promise<ProjectName | null>;
}

const NAME_SOURCES: NameSource[] = [gitRemoteName];

export async function nameProject(project: AbsolutePath): Promise<ProjectName> {
  for (const source of NAME_SOURCES) {
    const name = await source.name(project);
    if (name) return name;
  }
  return bareName(basename(project));
}
