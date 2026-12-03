// A project is named by its directory unless an optional name source, such as a
// VCS adapter, recognizes it and knows a better name (docs/adr/0004-no-vcs-dependency.md).

import { basename } from 'node:path';

import type { AbsolutePath } from '../model/paths.ts';
import { bareName, type ProjectName } from '../model/project-name.ts';
import { FileCache, type FileText } from './file-cache.ts';
import { gitRemoteName } from './git-remote-name.ts';

export interface NameSource {
  /** Returns the file that holds the project's name. Returns null when the source does not recognize the directory. */
  nameFile(project: AbsolutePath): Promise<AbsolutePath | null>;
  /** Returns the name in the text of that file, or null when it holds none. */
  parseName(text: FileText): ProjectName | null;
}

const NAME_SOURCES: NameSource[] = [gitRemoteName];

export class ProjectNamer {
  readonly #sources = NAME_SOURCES.map((source) => ({ source, files: new FileCache<ProjectName | null>() }));

  async name(project: AbsolutePath): Promise<ProjectName> {
    for (const { source, files } of this.#sources) {
      const file = await source.nameFile(project);
      if (file === null) continue;
      // An unreadable name file holds no name.
      const name = await files.read(file, (text) => source.parseName(text)).catch(() => null);
      if (name) return name;
    }
    return bareName(basename(project));
  }
}
