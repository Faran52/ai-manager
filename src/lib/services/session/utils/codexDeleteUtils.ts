import {
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import {
  hasString,
  isObject,
  parseJsonContainer,
} from '@lib/utils/jsonUtils';

const DATABASE_WAIT_MS = 5000;
const RUNTIME_DATABASE = /^(?:state|logs|goals|memories(?:_v2)?|queue|thread_history)_\d+\.sqlite$/u;
// The desktop app's sidebar reads this one, and `codex delete` leaves it alone.
const DESKTOP_DATABASE = /^codex(?:-dev)?\.db$/u;
const TRANSCRIPT = /^rollout-.+\.jsonl(?:\.zst)?$/u;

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

const deleteRows = (database: DatabaseSync, threadId: string): void => {
  for (const [table, column] of THREAD_COLUMNS) {
    if (hasColumn(database, table, column)) {
      database
        .prepare(`DELETE FROM ${table} WHERE ${column} = ?`)
        .run(threadId);
    }
  }

  if (hasColumn(database, 'local_thread_catalog_metadata', 'catalog_revision')) {
    database.exec('UPDATE local_thread_catalog_metadata SET catalog_revision = catalog_revision + 1');
  }
};

const forgetThreadNames = async (root: string, threadId: string): Promise<void> => {
  const [path] = await filesIn(root, /^session_index\.jsonl$/u);

  if (path == null) {
    return;
  }

  const content = await readFile(path, 'utf8');
  const kept = content
    .split('\n')
    .filter((line) => {
      const entry = line.includes(threadId) ? parseJsonContainer(line) : undefined;

      return !(isObject(entry) && hasString(entry, 'id') && entry.id === threadId);
    })
    .join('\n');

  if (kept !== content) {
    const pending = `${path}.rewriting`;

    await writeFile(pending, kept, { mode: 0o600 });
    await rename(pending, path);
  }
};

export const deleteCodexThread = async (root: string, sessionFile: string, threadId: string): Promise<void> => {
  const activeFolder = join(root, 'sessions');
  const archivedFolder = join(root, 'archived_sessions');
  const desktopFolder = join(root, 'sqlite');
  const [
    active,
    archived,
    runtime,
    desktop,
  ] = await Promise.all([
    filesIn(activeFolder, TRANSCRIPT, true),
    filesIn(archivedFolder, TRANSCRIPT, true),
    filesIn(root, RUNTIME_DATABASE),
    filesIn(desktopFolder, DESKTOP_DATABASE),
  ]);
  const copies = [...active, ...archived]
    .filter((path) => {
      const [core = ''] = basename(path).split('.jsonl');

      return path !== sessionFile && (core.endsWith(`-${threadId}`) || core.includes(`-${threadId}_`));
    });
  const databasePaths = [...runtime, ...desktop];
  const transcripts = [...copies, sessionFile];
  const databases: DatabaseSync[] = [];

  try {
    for (const path of databasePaths) {
      const database = new DatabaseSync(path, { timeout: DATABASE_WAIT_MS });

      databases.push(database);
      database.exec('BEGIN IMMEDIATE');
      deleteRows(database, threadId);
    }

    await forgetThreadNames(root, threadId);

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
