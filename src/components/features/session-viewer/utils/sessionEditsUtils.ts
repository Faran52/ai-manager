import { sumBy } from 'es-toolkit';

import type {
  EditedFile,
  EditKind,
  FileEdit,
} from '@services/edits/editsService';

export interface SplitPath {
  readonly name: string;
  readonly directory: string;
}

const changesOfKind = (edits: readonly FileEdit[], kind: EditKind): number => {
  return sumBy(edits, (edit) => {
    return edit.kind === kind ? edit.changes : 0;
  });
};

// An open session asks what it changed, not what the project did, so the counts
// are recomputed: a file touched forty times here may have been touched once.
export const editsInSession = (
  files: readonly EditedFile[],
  sessionFilePath: string | undefined,
): readonly EditedFile[] => {
  if (sessionFilePath == null) {
    return files;
  }

  return files
    .flatMap((file) => {
      const recent = file.recent
        .filter((edit) => {
          return edit.sessionFilePath === sessionFilePath;
        });

      if (recent.length === 0) {
        return [];
      }

      const pair = [{
        ...file,
        recent,
        edits: changesOfKind(recent, 'edit'),
        writes: changesOfKind(recent, 'write'),
        sessionCount: 1,
        lastEditedMs: Math.max(...recent
          .map((edit) => {
            return edit.timestampMs;
          })),
      }];
      return pair;
    });
};

/*
 * The name carries the row and the directory sits under it: a full path per row is
 * forty copies of the same prefix hiding the one part that differs.
 */
export const splitPath = (path: string, projectPath: string | undefined): SplitPath => {
  const relative = projectPath != null && path.startsWith(projectPath)
    ? path
        .slice(projectPath.length)
        .replace(/^\//u, '')
    : path;
  const cut = relative.lastIndexOf('/');

  const parts: SplitPath = {
    name: cut === -1 ? relative : relative.slice(cut + 1),
    directory: cut === -1 ? '' : relative.slice(0, cut),
  };
  return parts;
};
