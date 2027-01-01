import { type AgentRoots, pathsFor } from '../agents/agentsService';
import { loadSessionEntriesOrEmpty } from '../session/sessionService';

import type { AgentId } from '@config/agents';
import type { HistoryEntry, ToolCallInput } from '../history/types';

export type EditKind = 'edit' | 'write';

export interface FileEdit {
  readonly kind: EditKind;
  readonly sessionId: string;
  readonly sessionTitle: string;
  readonly sessionFilePath: string;
  readonly timestampMs: number;
  readonly changes: number;
}

export interface EditedFile {
  readonly path: string;
  readonly edits: number;
  readonly writes: number;
  readonly lastEditedMs: number;
  readonly recent: readonly FileEdit[];
}

export interface EditedSession {
  readonly agent: AgentId;
  readonly id: string;
  readonly filePath: string;
  readonly title: string;
  readonly modifiedMs: number;
}

interface EditTarget {
  readonly path: string;
  readonly kind: EditKind;
  readonly changes: number;
}

interface FileAccumulator {
  path: string;
  edits: number;
  writes: number;
  lastEditedMs: number;
  recent: FileEdit[];
}

const RECENT_PER_FILE = 8;
const MAX_FILES = 200;

// A tool call with no path is noise: the parser fills one in as empty rather than dropping the call.
const targetOf = (input: ToolCallInput): EditTarget | undefined => {
  if ('path' in input && input.path.length === 0) {
    return undefined;
  }

  switch (input.kind) {
    case 'file-edit': {
      const editTarget: EditTarget | undefined = {
        path: input.path,
        kind: 'edit',
        changes: 1,
      };
      return editTarget;
    }

    case 'multi-edit': {
      const editTarget: EditTarget | undefined = {
        path: input.path,
        kind: 'edit',
        changes: input.edits.length,
      };
      return editTarget;
    }

    case 'file-write': {
      const editTarget: EditTarget | undefined = {
        path: input.path,
        kind: 'write',
        changes: 1,
      };
      return editTarget;
    }

    default:
      return undefined;
  }
};

/*
 * A change is described by the call that asked for it or the report that followed,
 * depending on the agent. Both are read so no agent looks as though it did nothing.
 */
const editsInEntry = (entry: HistoryEntry): readonly EditTarget[] => {
  if (entry.kind === 'user') {
    return entry.outcomes
      .flatMap((outcome) => {
        return (outcome.changed ?? [])
          .map((file) => {
            const entry = {
              path: file.path,
              kind: file.added ? 'write' : 'edit',
              changes: 1,
            } as const;
            return entry;
          });
      });
  }

  if (entry.kind !== 'assistant') {
    return [];
  }

  return entry.blocks
    .flatMap((block) => {
      if (block.blockType !== 'tool-use') {
        return [];
      }

      const target = targetOf(block.call.input);

      const pair = target == null ? [] : [target];
      return pair;
    });
};

const record = (
  files: Map<string, FileAccumulator>,
  target: EditTarget,
  edit: FileEdit,
): void => {
  const existing = files.get(target.path) ?? {
    path: target.path,
    edits: 0,
    writes: 0,
    lastEditedMs: 0,
    recent: [],
  };

  existing.edits += target.kind === 'edit' ? target.changes : 0;
  existing.writes += target.kind === 'write' ? 1 : 0;
  existing.lastEditedMs = Math.max(existing.lastEditedMs, edit.timestampMs);
  existing.recent.push(edit);
  files.set(target.path, existing);
};

export const listSessionEdits = async (
  roots: AgentRoots,
  session: EditedSession,
): Promise<readonly EditedFile[]> => {
  const entries = await loadSessionEntriesOrEmpty(
    session.filePath,
    session.agent,
    pathsFor(roots, session.agent),
  );
  const files = new Map<string, FileAccumulator>();

  for (const entry of entries) {
    const timestampMs = entry.kind === 'summary' ? 0 : Date.parse(entry.timestamp);

    for (const target of editsInEntry(entry)) {
      record(files, target, {
        kind: target.kind,
        sessionId: session.id,
        sessionTitle: session.title,
        sessionFilePath: session.filePath,
        timestampMs: Number.isNaN(timestampMs) ? session.modifiedMs : timestampMs,
        changes: target.changes,
      });
    }
  }

  const newestFirst = [...files.values()]
    .sort((left, right) => {
      return right.lastEditedMs - left.lastEditedMs;
    });

  return newestFirst
    .slice(0, MAX_FILES)
    .map((file) => {
      const entry = {
        path: file.path,
        edits: file.edits,
        writes: file.writes,
        lastEditedMs: file.lastEditedMs,
        recent: [...file.recent]
          .sort((left, right) => {
            return right.timestampMs - left.timestampMs;
          })
          .slice(0, RECENT_PER_FILE),
      };
      return entry;
    });
};
