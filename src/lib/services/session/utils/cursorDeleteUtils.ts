import {
  open,
  readdir,
  realpath,
  rename,
  rm,
} from 'node:fs/promises';
import {
  basename,
  dirname,
  join,
} from 'node:path';

import { filterAsync, uniq } from 'es-toolkit';

import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  type JsonValue,
  objectAt,
  parseJsonContainer,
  textAt,
  valueAt,
} from '@lib/utils/jsonUtils';

import { sqliteText } from '../../history/utils/sqliteSharedUtils';

import { type ListProcesses, refuseWhileCursorRuns } from './cursorProcessUtils';
import {
  filesIn,
  hasColumn,
  withLockedDatabases,
} from './databaseDeleteUtils';

import type { DatabaseSync } from 'node:sqlite';

export interface CursorDeletion {
  readonly roots: readonly string[];
  readonly databasePaths: readonly string[];
  readonly composerIds: readonly string[];
}

interface ChatParent {
  readonly composerId: string;
  readonly parentId: string;
}

interface ChatCopy {
  readonly path: string;
  readonly aside: string;
}

const GLOBAL_STATE = 'state.vscdb';
// Cursor restores the backup when it cannot read the state itself.
const STORES = /^(?:state\.vscdb(?:\.backup)?|conversation-search\.db|ai-code-tracking\.db)$/u;
const SQLITE_MAGIC = 'SQLite format 3\0';

// `inlineDiff:` is missing on purpose: it is keyed by workspace.
const CHAT_KEYS = [
  'agentKv:bubbleCheckpoint',
  'agentKv:checkpoint',
  'bubbleId',
  'checkpointId',
  'codeBlockDiff',
  'codeBlockPartialInlineDiffFates',
  'composerConvHeaders',
  'composerData',
  'composerDraft',
  'composerRootWriterDiagnostic',
  'composerTranscriptHeightTail',
  'messageRequestContext',
  'ofsContent',
];
const CHAT_COLUMNS: readonly (readonly [table: string, column: string])[] = [
  ['composerHeaders', 'composerId'],
  ['conversation_search_candidates', 'id'],
  ['conversation_summaries', 'conversationId'],
  ['conversations', 'id'],
];
const HEADERS_KEY = 'composer.composerHeaders';
const LIST_KEYS = [
  HEADERS_KEY,
  'composer.composerData',
  'composer.thinkTime.turnEnds',
];
const LIST_FIELDS = new Set([
  'allComposers',
  'lastFocusedComposerIds',
  'selectedComposerIds',
]);
const SELECTED_FIELD = 'selectedComposerId';
const SUB_CHAT_FIELDS = ['subComposerIds', 'subagentComposerIds'];
const LAST_CHAT_KEYS = [
  'cursor/glass.lastNonProjectAgent',
  'cursor/glass.lastRealAgent',
  'cursor/glass.lastStartedAgent',
];

const namesChat = (value: JsonValue, composerIds: ReadonlySet<string>): boolean => {
  const composerId = typeof value === 'string' ? value : textAt(value, 'composerId');

  return composerId != null && composerIds.has(composerId);
};

const itemsWithout = (
  items: readonly JsonValue[],
  composerIds: ReadonlySet<string>,
): readonly JsonValue[] => {
  return items
    .filter((item) => {
      return !namesChat(item, composerIds);
    });
};

const fieldsWithout = (value: JsonObject, composerIds: ReadonlySet<string>): JsonObject => {
  const kept = Object.entries(value)
    .filter(([field, item]) => {
      return field !== SELECTED_FIELD || !namesChat(item, composerIds);
    })
    .map(([field, item]) => {
      const isList = LIST_FIELDS.has(field) && isJsonArray(item);
      const pair: [string, JsonValue] = [field, isList ? itemsWithout(item, composerIds) : item];
      return pair;
    });
  return Object.fromEntries(kept);
};

const listWithout = (text: string, composerIds: ReadonlySet<string>): string | undefined => {
  const value = parseJsonContainer(text);
  let after: JsonValue = null;

  if (isJsonArray(value)) {
    after = itemsWithout(value, composerIds);
  }
  else if (isJsonObject(value)) {
    after = fieldsWithout(value, composerIds);
  }

  const rewritten = JSON.stringify(after);

  return rewritten === JSON.stringify(value) ? undefined : rewritten;
};

const forgetInLists = (database: DatabaseSync, composerIds: ReadonlySet<string>): void => {
  for (const key of LIST_KEYS) {
    const stored = database
      .prepare('SELECT value FROM ItemTable WHERE key = ?')
      .get(key)?.value;
    const text = sqliteText(stored);
    const rewritten = listWithout(text, composerIds);

    if (rewritten != null) {
      database
        .prepare('UPDATE ItemTable SET value = ? WHERE key = ?')
        .run(typeof stored === 'string' ? rewritten : Buffer.from(rewritten), key);
    }
  }
};

const forgetItems = (database: DatabaseSync, composerIds: ReadonlySet<string>): void => {
  if (!hasColumn(database, 'ItemTable', 'key')) {
    return;
  }

  forgetInLists(database, composerIds);

  for (const composerId of composerIds) {
    for (const key of LAST_CHAT_KEYS) {
      database
        .prepare('DELETE FROM ItemTable WHERE key = ? AND CAST(value AS TEXT) = ?')
        .run(key, composerId);
    }

    database
      .prepare('DELETE FROM ItemTable WHERE key = ?')
      .run(`glass.agentConversationPanes.${composerId}`);
  }
};

const forgetChatKeys = (database: DatabaseSync, composerIds: ReadonlySet<string>): void => {
  if (!hasColumn(database, 'cursorDiskKV', 'key')) {
    return;
  }

  // A semicolon sorts right after the colon, so this range is the exact prefix and uses the index.
  const statement = database.prepare('DELETE FROM cursorDiskKV WHERE key = ? OR (key >= ? AND key < ?)');

  for (const composerId of composerIds) {
    for (const kind of CHAT_KEYS) {
      const key = `${kind}:${composerId}`;

      statement.run(key, `${key}:`, `${key};`);
    }
  }
};

const forgetSearchText = (database: DatabaseSync, composerId: string): void => {
  if (hasColumn(database, 'conversations', 'fts_rowid') && hasColumn(database, 'conversation_fts', 'title')) {
    database
      .prepare('DELETE FROM conversation_fts WHERE rowid IN (SELECT fts_rowid FROM conversations WHERE id = ?)')
      .run(composerId);
  }
};

const deleteRows = (database: DatabaseSync, composerIds: ReadonlySet<string>): void => {
  forgetItems(database, composerIds);
  forgetChatKeys(database, composerIds);

  for (const composerId of composerIds) {
    forgetSearchText(database, composerId);

    for (const [table, column] of CHAT_COLUMNS) {
      if (hasColumn(database, table, column)) {
        database
          .prepare(`DELETE FROM ${table} WHERE ${column} = ?`)
          .run(composerId);
      }
    }
  }
};

const listedHeaders = (database: DatabaseSync): readonly JsonValue[] => {
  if (!hasColumn(database, 'ItemTable', 'key')) {
    return [];
  }

  const row = database
    .prepare('SELECT value FROM ItemTable WHERE key = ?')
    .get(HEADERS_KEY);
  const text = sqliteText(row?.value);
  const headers = valueAt(parseJsonContainer(text), 'allComposers');

  return isJsonArray(headers) ? headers : [];
};

const headerRows = (database: DatabaseSync): readonly JsonValue[] => {
  if (!hasColumn(database, 'composerHeaders', 'value')) {
    return [];
  }

  return database
    .prepare('SELECT value FROM composerHeaders')
    .all()
    .map(({ value }) => {
      const header = sqliteText(value);
      return parseJsonContainer(header);
    });
};

const parentsIn = (database: DatabaseSync): readonly ChatParent[] => {
  const headers = [...headerRows(database), ...listedHeaders(database)];

  return headers
    .flatMap((header) => {
      const composerId = textAt(header, 'composerId');
      const parentId = textAt(objectAt(header, 'subagentInfo'), 'parentComposerId');
      const pair = composerId == null || parentId == null
        ? []
        : [{
            composerId,
            parentId,
          }];
      return pair;
    });
};

const subChatsIn = (database: DatabaseSync, composerId: string): readonly string[] => {
  if (!hasColumn(database, 'cursorDiskKV', 'key')) {
    return [];
  }

  const dataKey = `composerData:${composerId}`;
  const row = database
    .prepare('SELECT value FROM cursorDiskKV WHERE key = ?')
    .get(dataKey);
  const text = sqliteText(row?.value);
  const data = parseJsonContainer(text);

  return SUB_CHAT_FIELDS
    .flatMap((field) => {
      const ids = valueAt(data, field);
      return isJsonArray(ids) ? ids : [];
    })
    .filter((id) => {
      return typeof id === 'string';
    })
    .filter((id) => {
      return id.length > 0;
    });
};

const familyOf = (
  databases: readonly DatabaseSync[],
  composerIds: readonly string[],
): ReadonlySet<string> => {
  const parents = databases.flatMap(parentsIn);
  const family = new Set(composerIds);

  // A set yields what is added while it is walked, so this reaches every level.
  for (const composerId of family) {
    const named = databases
      .flatMap((database) => {
        return subChatsIn(database, composerId);
      });
    const spawned = parents
      .filter(({ parentId }) => {
        return parentId === composerId;
      })
      .map((child) => {
        return child.composerId;
      });

    const children = [...named, ...spawned];

    for (const child of children) {
      family.add(child);
    }
  }

  return family;
};

const entriesIn = async (folder: string): Promise<readonly string[]> => {
  try {
    const names = await readdir(folder);

    return names
      .map((name) => {
        return join(folder, name);
      });
  }
  catch {
    return [];
  }
};

const childrenOf = async (folders: readonly string[]): Promise<readonly string[]> => {
  const children = await Promise.all(folders.map(entriesIn));
  return children.flat();
};

// ai-manager lists a chat from its transcript, and the CLI resumes one from its folder.
export const cursorChatCopies = async (
  roots: readonly string[],
  composerIds: ReadonlySet<string>,
): Promise<readonly string[]> => {
  const projectFolders = roots
    .map((root) => {
      return join(root, 'projects');
    });
  const chatFolders = roots
    .map((root) => {
      return join(root, 'chats');
    });
  const [projects, workspaces] = await Promise.all([childrenOf(projectFolders), childrenOf(chatFolders)]);
  const transcriptFolders = projects
    .map((project) => {
      return join(project, 'agent-transcripts');
    });
  const copies = await childrenOf([...transcriptFolders, ...workspaces]);

  return copies
    .filter((path) => {
      const id = basename(path).replace(/\.(?:jsonl|txt)$/u, '');
      return composerIds.has(id);
    });
};

const isDatabase = async (path: string): Promise<boolean> => {
  const file = await open(path);

  try {
    const magic = Buffer.alloc(SQLITE_MAGIC.length);
    const { bytesRead } = await file.read(magic);

    return bytesRead > 0 && magic.toString('latin1') === SQLITE_MAGIC;
  }
  finally {
    await file.close();
  }
};

const storesOf = async ({ roots, databasePaths }: CursorDeletion): Promise<readonly string[]> => {
  const stateFolders = [...roots, ...databasePaths]
    .filter((path) => {
      return basename(path) === GLOBAL_STATE;
    })
    .map(dirname);
  const nested = await childrenOf(roots);
  const folders = uniq([
    ...nested,
    ...roots,
    ...stateFolders,
  ]);
  const found = await Promise.all(folders
    .map((folder) => {
      return filesIn(folder, STORES);
    }));
  const candidates = [...found.flat(), ...databasePaths];
  const paths = await Promise.all(candidates
    .map((path) => {
      return realpath(path);
    }));
  const own = paths.slice(paths.length - databasePaths.length);
  const others = paths
    .filter((path) => {
      return !own.includes(path);
    });
  // The chat's own database is committed last, so a deletion that stops halfway can be repeated.
  const stores = uniq([...others, ...own]);

  return filterAsync(stores, isDatabase);
};

export const deleteCursorChats = async (
  deletion: CursorDeletion,
  listProcesses: ListProcesses,
): Promise<void> => {
  await refuseWhileCursorRuns(listProcesses);

  const stores = await storesOf(deletion);
  const hidden: ChatCopy[] = [];

  try {
    await withLockedDatabases(stores, async (databases) => {
      const family = familyOf(databases, deletion.composerIds);

      for (const database of databases) {
        deleteRows(database, family);
      }

      const copies = await cursorChatCopies(deletion.roots, family);

      for (const path of copies) {
        const aside = join(dirname(path), `.deleting-${basename(path)}`);

        await rm(aside, {
          recursive: true,
          force: true,
        });

        await rename(path, aside);

        hidden.push({
          path,
          aside,
        });
      }
    });
  }
  catch (error) {
    for (const { path, aside } of hidden) {
      await rename(aside, path);
    }

    throw error;
  }

  for (const { aside } of hidden) {
    await rm(aside, { recursive: true });
  }
};
