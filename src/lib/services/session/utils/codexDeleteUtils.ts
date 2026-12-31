import { createReadStream } from 'node:fs';
import {
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PassThrough } from 'node:stream';
import { createZstdDecompress } from 'node:zlib';

import {
  mapAsync,
  partition,
  uniq,
} from 'es-toolkit';

import {
  hasString,
  isObject,
  type JsonObject,
  objectAt,
  parseJsonContainer,
  textAt,
  valueAt,
} from '@lib/utils/jsonUtils';

export interface CodexChat {
  readonly filePath: string;
  readonly threadId: string;
}

interface Rollout {
  readonly path: string;
  readonly threadId: string;
  readonly rolloutId: string;
  readonly header: JsonObject | undefined;
}

const DATABASE_WAIT_MS = 5000;
const RUNTIME_DATABASE = /^(?:state|logs|goals|memories(?:_v2)?|queue|thread_history)_\d+\.sqlite$/u;
// The desktop app's sidebar reads this one, and `codex delete` leaves it alone.
const DESKTOP_DATABASE = /^codex(?:-dev)?\.db$/u;
const TRANSCRIPT = /^rollout-.+\.jsonl(?:\.zst)?$/u;
const TRANSCRIPT_IDS = /^rollout-[\d-]{10}T[\d-]{8}-(?<thread>[^_.]+)(?:_(?<rollout>[^.]+))?\./u;
const OPEN_TRANSCRIPTS = 16;
const SPAWNED = `
  WITH RECURSIVE subtree(id) AS (
    VALUES (?)
    UNION
    SELECT child_thread_id FROM thread_spawn_edges JOIN subtree ON parent_thread_id = subtree.id
  )
  SELECT id FROM subtree
`;

const THREAD_COLUMNS: readonly (readonly [table: string, column: string])[] = [
  ['logs', 'thread_id'],
  ['queued_items', 'thread_id'],
  ['stage1_outputs', 'thread_id'],
  ['thread_goals', 'thread_id'],
  ['thread_items', 'thread_id'],
  ['thread_realtime_items', 'thread_id'],
  ['thread_turns', 'thread_id'],
  ['thread_history_projection_state', 'thread_id'],
  ['thread_dynamic_tools', 'thread_id'],
  ['thread_spawn_edges', 'parent_thread_id'],
  ['thread_spawn_edges', 'child_thread_id'],
  ['session_model_ids', 'session_id'],
  ['thread_read_receipts', 'thread_id'],
  ['local_thread_catalog_scan_entries', 'thread_id'],
  ['local_thread_catalog', 'thread_id'],
  ['threads', 'id'],
];

const filesIn = async (folder: string, pattern: RegExp, recursive = false): Promise<readonly string[]> => {
  try {
    const dirents = await readdir(folder, {
      recursive,
      withFileTypes: true,
    });

    return dirents
      .filter((dirent) => {
        return dirent.isFile() && pattern.test(dirent.name);
      })
      .map((dirent) => {
        return join(dirent.parentPath, dirent.name);
      });
  }
  catch {
    return [];
  }
};

const hasColumn = (database: DatabaseSync, table: string, column: string): boolean => {
  return database
    .prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?')
    .get(table, column) != null;
};

const deleteRows = (database: DatabaseSync, threadIds: ReadonlySet<string>): void => {
  for (const [table, column] of THREAD_COLUMNS) {
    if (hasColumn(database, table, column)) {
      const statement = database.prepare(`DELETE FROM ${table} WHERE ${column} = ?`);

      for (const threadId of threadIds) {
        statement.run(threadId);
      }
    }
  }

  if (hasColumn(database, 'local_thread_catalog_metadata', 'catalog_revision')) {
    database.exec('UPDATE local_thread_catalog_metadata SET catalog_revision = catalog_revision + 1');
  }
};

const forgetThreadNames = async (root: string, threadIds: ReadonlySet<string>): Promise<void> => {
  const [path] = await filesIn(root, /^session_index\.jsonl$/u);

  if (path == null) {
    return;
  }

  const content = await readFile(path, 'utf8');
  const kept = content
    .split('\n')
    .filter((line) => {
      const entry = parseJsonContainer(line);

      return !(isObject(entry) && hasString(entry, 'id') && threadIds.has(entry.id));
    })
    .join('\n');

  if (kept !== content) {
    const pending = `${path}.rewriting`;

    await writeFile(pending, kept, { mode: 0o600 });
    await rename(pending, path);
  }
};

const headerIn = (text: string): JsonObject | undefined => {
  const entry = text
    .split('\n')
    .map(parseJsonContainer)
    .find((line) => {
      return textAt(line, 'type') === 'session_meta';
    });

  return objectAt(entry, 'payload');
};

const readHeader = async (path: string): Promise<JsonObject | undefined> => {
  const source = createReadStream(path);
  const decoder = path.endsWith('.zst') ? createZstdDecompress() : new PassThrough();
  const chunks: AsyncIterable<string> = decoder.setEncoding('utf8');
  let pending = '';

  source
    .once('error', (error) => {
      decoder.destroy(error);
    });

  source.pipe(decoder);

  try {
    for await (const chunk of chunks) {
      const text = pending + chunk;
      const end = text.lastIndexOf('\n') + 1;
      const complete = text.slice(0, end);
      const header = headerIn(complete);

      if (header != null) {
        return header;
      }

      pending = text.slice(end);
    }

    return headerIn(pending);
  }
  catch {
    // Codex skips a transcript it cannot read when it looks for forks.
    return undefined;
  }
  finally {
    source.destroy();
  }
};

const readRollout = async (path: string): Promise<Rollout> => {
  const name = basename(path);
  const ids = TRANSCRIPT_IDS.exec(name)?.groups;
  const threadId = ids?.thread ?? '';
  const header = await readHeader(path);
  const rollout: Rollout = {
    path,
    threadId,
    rolloutId: ids?.rollout ?? threadId,
    header,
  };
  return rollout;
};

const spawnedFrom = (database: DatabaseSync, threadId: string): readonly string[] => {
  if (!hasColumn(database, 'thread_spawn_edges', 'child_thread_id')) {
    return [];
  }

  return database
    .prepare(SPAWNED)
    .all(threadId)
    .map(({ id }) => {
      return String(id);
    });
};

const attachedTo = (database: DatabaseSync, threadId: string): readonly string[] => {
  if (!hasColumn(database, 'threads', 'attached_thread_parent_id')) {
    return [];
  }

  return database
    .prepare('SELECT id FROM threads WHERE attached_thread_parent_id = ?')
    .all(threadId)
    .map(({ id }) => {
      return String(id);
    });
};

const refuseDependents = (
  databases: readonly DatabaseSync[],
  threadIds: ReadonlySet<string>,
  removed: readonly Rollout[],
  kept: readonly Rollout[],
): void => {
  const rolloutIds = new Set(removed
    .map((rollout) => {
      return rollout.rolloutId;
    }));
  const fork = kept
    .find(({ header }) => {
      const base = textAt(objectAt(header, 'history_base'), 'thread_id');

      return base != null && rolloutIds.has(base);
    });

  if (fork != null) {
    throw new Error(`Nothing was deleted: the forked chat ${fork.threadId} still needs this history. Delete it first.`);
  }

  const attachedFile = kept
    .find(({ header }) => {
      const parent = textAt(header, 'forked_from_id');

      return valueAt(header, 'attached_thread') === true && parent != null && threadIds.has(parent);
    });
  const attachedRow = databases
    .flatMap((database) => {
      const children = [...threadIds]
        .flatMap((threadId) => {
          return attachedTo(database, threadId);
        });
      return children;
    })
    .find((threadId) => {
      return !threadIds.has(threadId);
    });
  const attached = attachedFile?.threadId ?? attachedRow;

  if (attached != null) {
    throw new Error(`Nothing was deleted: the chat ${attached} is attached to this one. Delete it first.`);
  }
};

const listTranscripts = async (root: string): Promise<readonly string[]> => {
  const activeFolder = join(root, 'sessions');
  const archivedFolder = join(root, 'archived_sessions');
  const [active, archived] = await Promise.all([
    filesIn(activeFolder, TRANSCRIPT, true),
    filesIn(archivedFolder, TRANSCRIPT, true),
  ]);

  const transcripts = [...active, ...archived];
  return transcripts;
};

export const hasCodexTranscript = async (root: string, threadId: string): Promise<boolean> => {
  const paths = await listTranscripts(root);

  return paths
    .some((path) => {
      const name = basename(path);
      return TRANSCRIPT_IDS.exec(name)?.groups?.thread === threadId;
    });
};

// Codex's own rule: spawned sub-chats go with a chat, and a fork or an attached chat outside the set blocks it.
export const deleteCodexThreads = async (root: string, chats: readonly CodexChat[]): Promise<void> => {
  const desktopFolder = join(root, 'sqlite');
  const [
    paths,
    runtime,
    desktop,
  ] = await Promise.all([
    listTranscripts(root),
    filesIn(root, RUNTIME_DATABASE),
    filesIn(desktopFolder, DESKTOP_DATABASE),
  ]);
  const rollouts = await mapAsync(paths, readRollout, { concurrency: OPEN_TRANSCRIPTS });
  const databasePaths = [...runtime, ...desktop];
  const databases: DatabaseSync[] = [];
  const chosenPaths = chats
    .map((chat) => {
      return chat.filePath;
    });

  try {
    for (const path of databasePaths) {
      const database = new DatabaseSync(path, { timeout: DATABASE_WAIT_MS });

      databases.push(database);
      database.exec('BEGIN IMMEDIATE');
    }

    const threadIds = new Set(chats
      .flatMap(({ threadId }) => {
        const spawned = databases
          .flatMap((database) => {
            return spawnedFrom(database, threadId);
          });

        const family = [threadId, ...spawned];
        return family;
      }));
    const [removed, kept] = partition(rollouts, (rollout) => {
      return threadIds.has(rollout.threadId) || chosenPaths.includes(rollout.path);
    });

    refuseDependents(databases, threadIds, removed, kept);

    for (const database of databases) {
      deleteRows(database, threadIds);
    }

    await forgetThreadNames(root, threadIds);

    const removedPaths = removed
      .map((rollout) => {
        return rollout.path;
      });
    const transcripts = uniq([...removedPaths, ...chosenPaths]);

    // Codex rebuilds a row from any transcript left, so the locks are held until all are gone.
    for (const path of transcripts) {
      await rm(path);
    }

    for (const database of databases) {
      database.exec('COMMIT');
    }
  }
  finally {
    // Closing rolls back whatever was not committed.
    for (const database of databases) {
      database.close();
    }
  }
};
