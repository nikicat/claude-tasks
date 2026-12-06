import { normalize, resolve } from 'node:path';

import { AbsolutePath, ProjectPath } from '../model/paths.ts';

/** Returns the segments resolved against the working directory. */
export function absolutePath(...segments: string[]): AbsolutePath {
  return AbsolutePath.parse(resolve(...segments));
}

/** Returns a path relative to the scan root, normalized so that the root itself is ROOT_PROJECT. */
export function projectPath(relative: string): ProjectPath {
  return ProjectPath.parse(normalize(relative));
}
