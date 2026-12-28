import { basename } from 'node:path';

import { CODEX_FILE_HEADER } from '../constants';

import type {
  ChangedFile,
  PatchHunk,
  ToolCall,
} from '../types';

export interface DecodedCodexTool {
  readonly call: ToolCall;
  /*
   * Codex desktop records an apply_patch inside the call's own JS source, and its
   * patch_apply_end arrives after the output, so the diff is handed over here.
   */
  readonly patch?: readonly PatchHunk[] | undefined;
  readonly changed?: readonly ChangedFile[] | undefined;
}

interface PatchedFile {
  readonly path: string;
  readonly op: 'add' | 'update' | 'delete';
  readonly hunk: PatchHunk | undefined;
}

const opOf = (header: string): PatchedFile['op'] => {
  if (header.includes('Add')) {
    return 'add';
  }

  if (header.includes('Delete')) {
    return 'delete';
  }

  return 'update';
};

const hunkOf = (lines: readonly string[]): PatchHunk | undefined => {
  const body = lines
    .filter((line) => {
      return /^[ +-]/u.test(line);
    });

  if (body.length === 0) {
    return undefined;
  }

  const oldLines = body
    .filter((line) => {
      return line.startsWith(' ') || line.startsWith('-');
    }).length;
  const newLines = body
    .filter((line) => {
      return line.startsWith(' ') || line.startsWith('+');
    }).length;

  const patchHunk: PatchHunk | undefined = {
    oldStart: 1,
    oldLines,
    newStart: 1,
    newLines,
    lines: body,
  };
  return patchHunk;
};

export const parsePatchEnvelope = (text: string): readonly PatchedFile[] => {
  const files: PatchedFile[] = [];
  let path = '';
  let op: PatchedFile['op'] = 'update';
  let lines: string[] = [];

  const flush = (): void => {
    if (path.length > 0) {
      files.push({
        path,
        op,
        hunk: hunkOf(lines),
      });
    }
  };

  for (const line of text.split('\n')) {
    const header = CODEX_FILE_HEADER.exec(line)?.[0];

    if (header != null) {
      flush();

      path = line
        .slice(header.length)
        .trim();

      op = opOf(header);
      lines = [];
      continue;
    }

    // A hunk marker with no line numbers to keep, and the envelope's own fences.
    if (line.startsWith('@@') || line.startsWith('*** ')) {
      continue;
    }

    lines.push(line);
  }

  flush();

  return files;
};

export const patchDecoded = (id: string, files: readonly PatchedFile[]): DecodedCodexTool => {
  const mapped = files
    .map((file) => {
      return file.path;
    });
  const paths = [...new Set(mapped)];
  const only = paths.length === 1 ? paths[0] : undefined;
  const hunks = files
    .flatMap((file) => {
      if (file.hunk == null) {
        return [];
      }

      // Across more than one file the diff has to say which file each hunk is in;
      // a single-file patch already names it on the card.
      const pair = [only == null
        ? {
            ...file.hunk,
            file: file.path,
          }
        : file.hunk];
      return pair;
    });
  const changed: readonly ChangedFile[] = paths
    .map((path) => {
      const ops = files
        .filter((file) => {
          return file.path === path;
        });

      const entry = {
        path,
        added: ops
          .some((file) => {
            return file.op === 'add';
          }) && !ops
          .some((file) => {
            return file.op === 'delete';
          }),
      };
      return entry;
    });
  const patch = hunks.length > 0 ? hunks : undefined;

  if (only != null) {
    const decodedCodexTool: DecodedCodexTool = {
      call: {
        id,
        name: 'apply_patch',
        input: {
          kind: 'file-edit',
          path: only,
          oldString: '',
          newString: '',
          replaceAll: false,
        },
      },
      patch,
      changed,
    };
    return decodedCodexTool;
  }

  const codexTool: DecodedCodexTool = {
    call: {
      id,
      name: 'apply_patch',
      input: {
        kind: 'generic',
        title: 'apply_patch',
        rows: files
          .map((file) => {
            const entry = {
              label: file.op,
              value: basename(file.path),
            };
            return entry;
          }),
      },
    },
    patch,
    changed,
  };
  return codexTool;
};
