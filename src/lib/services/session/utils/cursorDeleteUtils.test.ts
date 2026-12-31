import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';

import {
  expect,
  onTestFinished,
  test,
} from 'vitest';

import { type CursorDeletion, deleteCursorChats } from './cursorDeleteUtils';

import type { JsonValue } from '@lib/utils/jsonUtils';
import type { BinaryRunResult } from '../../agents/utils/binaryUtils';
import type { ListProcesses } from './cursorProcessUtils';

const GONE = '00000000-0000-0000-0000-000000000001';
const KEPT = '00000000-0000-0000-0000-000000000002';
const CHILD = '00000000-0000-0000-0000-000000000003';
const GRANDCHILD = '00000000-0000-0000-0000-000000000004';
const SPAWNED = '00000000-0000-0000-0000-000000000005';

const STATE_TABLES = `
  CREATE TABLE ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);
  CREATE TABLE cursorDiskKV (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);
  CREATE TABLE composerHeaders (composerId TEXT PRIMARY KEY, isSubagent INTEGER, value TEXT);
`;

const processes = (output: string): ListProcesses => {
  return () => {
    const result: BinaryRunResult = {
      ok: true,
      output,
    };
    return Promise.resolve(result);
  };
};

const noCursor = processes('/sbin/launchd');

const run = (path: string, sql: string, ...values: readonly string[]): readonly SQLOutputValue[] => {
  const database = new DatabaseSync(path);

  try {
    return database
      .prepare(sql)
      .all(...values)
      .flatMap((row) => {
        return Object.values(row);
      });
  }
  finally {
    database.close();
  }
};

const create = async (path: string, sql: string): Promise<void> => {
  const folder = dirname(path);
  await mkdir(folder, { recursive: true });
  const database = new DatabaseSync(path);

  database.exec(sql);
  database.close();
};

const put = (path: string, table: string, key: string, value: JsonValue): void => {
  const text = typeof value === 'string' ? value : JSON.stringify(value);

  run(path, `INSERT INTO ${table} (key, value) VALUES (?, ?)`, key, text);
};

const putHeader = (path: string, composerId: string, parentComposerId?: string): void => {
  const value = JSON.stringify({
    composerId,
    ...parentComposerId == null ? {} : { subagentInfo: { parentComposerId } },
  });

  run(path, 'INSERT INTO composerHeaders VALUES (?, 0, ?)', composerId, value);
};

const keysOf = (path: string, table = 'cursorDiskKV'): readonly SQLOutputValue[] => {
  return run(path, `SELECT key FROM ${table} ORDER BY key`);
};

const itemOf = (path: string, key: string): string => {
  const [value] = run(path, 'SELECT CAST(value AS TEXT) FROM ItemTable WHERE key = ?', key);
  return String(value);
};

const headersOf = (path: string): readonly SQLOutputValue[] => {
  return run(path, 'SELECT composerId FROM composerHeaders ORDER BY composerId');
};

const fixture = async () => {
  const temporary = tmpdir();
  const root = await mkdtemp(join(temporary, 'cursor-delete-'));

  onTestFinished(() => {
    return rm(root, { recursive: true });
  });

  const user = join(root, 'User');
  const dotCursor = join(root, '.cursor');
  const state = join(user, 'globalStorage', 'state.vscdb');
  const workspace = join(user, 'workspaceStorage', 'abc', 'state.vscdb');
  const transcripts = join(dotCursor, 'projects', 'app', 'agent-transcripts');
  const chats = join(dotCursor, 'chats', 'hash');

  await create(state, STATE_TABLES);
  await create(workspace, STATE_TABLES);
  await mkdir(chats, { recursive: true });

  const composerIds = [
    GONE,
    KEPT,
    CHILD,
  ];

  for (const composerId of composerIds) {
    const folder = join(transcripts, composerId);
    const chat = join(chats, composerId);
    await mkdir(folder, { recursive: true });
    await mkdir(chat);
    await writeFile(join(folder, `${composerId}.jsonl`), '{}');
    await writeFile(join(chat, 'store.db'), '');
  }

  const deletion: CursorDeletion = {
    roots: [
      state,
      join(user, 'workspaceStorage'),
      dotCursor,
    ],
    databasePaths: [state],
    composerIds: [GONE],
  };

  const paths = {
    root,
    state,
    workspace,
    dotCursor,
    transcripts,
    chats,
    deletion,
  };
  return paths;
};

test('removes every record keyed by the chat and none of its neighbours', async () => {
  const { deletion, state } = await fixture();
  const kinds = [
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

  for (const kind of kinds) {
    put(state, 'cursorDiskKV', `${kind}:${GONE}`, {});
    put(state, 'cursorDiskKV', `${kind}:${GONE}:file:///a`, {});
  }

  const kept = [
    'agentKv:blob:aa',
    `bubbleId:${GONE}2:a`,
    `bubbleId:${GONE}a:a`,
    `bubbleId:${KEPT}:a`,
    `composerData:${GONE}2`,
    `composerData:${KEPT}`,
    `inlineDiff:${GONE}:a`,
  ];

  for (const key of kept) {
    put(state, 'cursorDiskKV', key, {});
  }

  putHeader(state, GONE);
  putHeader(state, KEPT);

  await deleteCursorChats(deletion, noCursor);

  const keys = keysOf(state);
  const headers = headersOf(state);
  expect(keys).toEqual(kept);
  expect(headers).toEqual([KEPT]);
});

test('treats an id with wildcard characters as plain text', async () => {
  const { deletion, state } = await fixture();

  put(state, 'cursorDiskKV', 'bubbleId:a_c:1', {});
  put(state, 'cursorDiskKV', 'bubbleId:abc:1', {});
  put(state, 'cursorDiskKV', 'bubbleId:A_C:1', {});

  await deleteCursorChats({
    ...deletion,
    composerIds: ['a_c'],
  }, noCursor);

  const keys = keysOf(state);
  expect(keys).toEqual(['bubbleId:A_C:1', 'bubbleId:abc:1']);
});

test('takes the chat out of the older lists, open tabs and last-used pointers', async () => {
  const {
    deletion,
    state,
    workspace,
  } = await fixture();

  put(state, 'ItemTable', 'composer.composerHeaders', {
    allComposers: [{ composerId: GONE }, { composerId: KEPT }],
    version: 1,
  });

  put(state, 'ItemTable', 'composer.thinkTime.turnEnds', [{ composerId: GONE }, { composerId: KEPT }]);
  put(state, 'ItemTable', 'cursor/glass.lastRealAgent', GONE);
  put(state, 'ItemTable', 'cursor/glass.lastStartedAgent', KEPT);
  put(state, 'ItemTable', `glass.agentConversationPanes.${GONE}`, {});
  put(state, 'ItemTable', `glass.agentConversationPanes.${KEPT}`, {});

  put(workspace, 'ItemTable', 'composer.composerData', {
    allComposers: [{ composerId: GONE }],
    selectedComposerId: GONE,
    selectedComposerIds: [GONE, KEPT],
    lastFocusedComposerIds: [GONE],
    hasMigratedComposerData: true,
  });

  putHeader(workspace, GONE);

  await deleteCursorChats(deletion, noCursor);

  const listed = itemOf(state, 'composer.composerHeaders');
  const turns = itemOf(state, 'composer.thinkTime.turnEnds');
  const open = itemOf(workspace, 'composer.composerData');
  const items = keysOf(state, 'ItemTable');
  const headers = headersOf(workspace);
  expect(listed).toBe(`{"allComposers":[{"composerId":"${KEPT}"}],"version":1}`);
  expect(turns).toBe(`[{"composerId":"${KEPT}"}]`);

  expect(open).toBe(JSON.stringify({
    allComposers: [],
    selectedComposerIds: [KEPT],
    lastFocusedComposerIds: [],
    hasMigratedComposerData: true,
  }));

  expect(items).toEqual([
    'composer.composerHeaders',
    'composer.thinkTime.turnEnds',
    'cursor/glass.lastStartedAgent',
    `glass.agentConversationPanes.${KEPT}`,
  ]);

  expect(headers).toEqual([]);
});

test('keeps the storage type of a rewritten value and leaves the rest byte for byte', async () => {
  const {
    deletion,
    state,
    workspace,
  } = await fixture();
  const spaced = `{ "selectedComposerIds": ["${KEPT}"] }`;
  const list = `{"allComposers":[{"composerId":"${GONE}"}]}`;

  run(state, "INSERT INTO ItemTable VALUES ('composer.composerHeaders', CAST(? AS BLOB))", list);
  put(workspace, 'ItemTable', 'composer.composerData', spaced);
  put(workspace, 'ItemTable', 'composer.composerHeaders', `{"allComposers":["${GONE}"`);
  put(workspace, 'ItemTable', 'composer.thinkTime.turnEnds', 'null');

  await deleteCursorChats(deletion, noCursor);

  const types = run(state, 'SELECT typeof(value) FROM ItemTable');
  const listed = itemOf(state, 'composer.composerHeaders');
  const untouched = itemOf(workspace, 'composer.composerData');
  const malformed = itemOf(workspace, 'composer.composerHeaders');
  expect(types).toEqual(['blob']);
  expect(listed).toBe('{"allComposers":[]}');
  expect(untouched).toBe(spaced);
  expect(malformed).toBe(`{"allComposers":["${GONE}"`);
});

test('removes the chat from the search index and the summaries', async () => {
  const {
    deletion,
    dotCursor,
    state,
  } = await fixture();
  const search = join(dirname(state), 'conversation-search.db');
  const tracking = join(dotCursor, 'ai-tracking', 'ai-code-tracking.db');

  await create(search, `
    CREATE TABLE conversations (fts_rowid INTEGER PRIMARY KEY, id TEXT);
    CREATE TABLE conversation_search_candidates (id TEXT PRIMARY KEY);
    CREATE VIRTUAL TABLE conversation_fts USING fts5(title, body);
    INSERT INTO conversations VALUES (1, '${GONE}'), (2, '${KEPT}');
    INSERT INTO conversation_search_candidates VALUES ('${GONE}'), ('${KEPT}');
    INSERT INTO conversation_fts (rowid, title, body) VALUES (1, 'secret', 'x'), (2, 'other', 'y');
  `);

  await create(tracking, `
    CREATE TABLE conversation_summaries (conversationId TEXT PRIMARY KEY);
    CREATE TABLE ai_code_hashes (conversationId TEXT);
    INSERT INTO conversation_summaries VALUES ('${GONE}'), ('${KEPT}');
    INSERT INTO ai_code_hashes VALUES ('${GONE}');
  `);

  await deleteCursorChats(deletion, noCursor);

  const titles = run(search, 'SELECT title FROM conversation_fts');
  const conversations = run(search, 'SELECT id FROM conversations');
  const candidates = run(search, 'SELECT id FROM conversation_search_candidates');
  const summaries = run(tracking, 'SELECT conversationId FROM conversation_summaries');
  const hashes = run(tracking, 'SELECT conversationId FROM ai_code_hashes');
  expect(titles).toEqual(['other']);
  expect(conversations).toEqual([KEPT]);
  expect(candidates).toEqual([KEPT]);
  expect(summaries).toEqual([KEPT]);
  expect(hashes).toEqual([GONE]);
});

test('takes sub-chats of every level along, with their copies on disk', async () => {
  const {
    chats,
    deletion,
    state,
    transcripts,
  } = await fixture();

  put(state, 'cursorDiskKV', `composerData:${GONE}`, {
    subComposerIds: [
      CHILD,
      7,
      '',
    ],
    subagentComposerIds: [GONE],
  });

  put(state, 'cursorDiskKV', `composerData:${CHILD}`, { subagentComposerIds: [GRANDCHILD] });
  put(state, 'cursorDiskKV', `composerData:${GRANDCHILD}`, {});
  put(state, 'cursorDiskKV', `composerData:${SPAWNED}`, {});
  put(state, 'cursorDiskKV', `composerData:${KEPT}`, {});
  put(state, 'ItemTable', 'composer.composerHeaders', { allComposers: 'none' });
  putHeader(state, SPAWNED, GRANDCHILD);
  putHeader(state, KEPT);
  await writeFile(join(transcripts, `${SPAWNED}.txt`), '');

  await deleteCursorChats(deletion, noCursor);

  const keys = keysOf(state);
  const headers = headersOf(state);
  const folders = await readdir(transcripts);
  const stores = await readdir(chats);
  expect(keys).toEqual([`composerData:${KEPT}`]);
  expect(headers).toEqual([KEPT]);
  expect(folders).toEqual([KEPT]);
  expect(stores).toEqual([KEPT]);
});

test('finds a sub-chat through the older header list', async () => {
  const { deletion, state } = await fixture();

  put(state, 'cursorDiskKV', `composerData:${CHILD}`, {});

  put(state, 'ItemTable', 'composer.composerHeaders', {
    allComposers: [{
      composerId: CHILD,
      subagentInfo: { parentComposerId: GONE },
    }],
  });

  await deleteCursorChats(deletion, noCursor);

  const keys = keysOf(state);
  expect(keys).toEqual([]);
});

test('changes nothing while Cursor is running', async () => {
  const {
    deletion,
    state,
    transcripts,
  } = await fixture();
  const running = processes('/Applications/Cursor.app/Contents/MacOS/Cursor');

  put(state, 'cursorDiskKV', `composerData:${GONE}`, {});

  const refused = deleteCursorChats(deletion, running);
  await expect(refused).rejects.toThrow('Cursor is running');

  const keys = keysOf(state);
  const folders = await readdir(transcripts);
  expect(keys).toHaveLength(1);
  expect(folders).toContain(GONE);
});

test('puts everything back when one of the databases refuses', async () => {
  const {
    deletion,
    state,
    transcripts,
    workspace,
  } = await fixture();

  put(state, 'cursorDiskKV', `composerData:${GONE}`, {});
  putHeader(workspace, GONE);
  run(state, 'CREATE TRIGGER keep BEFORE DELETE ON cursorDiskKV BEGIN SELECT RAISE(ABORT, \'kept\'); END');

  const refused = deleteCursorChats(deletion, noCursor);
  await expect(refused).rejects.toThrow('kept');

  const headers = headersOf(workspace);
  const folders = await readdir(transcripts);
  expect(headers).toEqual([GONE]);
  expect(folders).toContain(GONE);
});

test('restores the copies already moved when a later one cannot be', async () => {
  const {
    chats,
    deletion,
    state,
    transcripts,
  } = await fixture();

  put(state, 'cursorDiskKV', `composerData:${GONE}`, {});
  await chmod(chats, 0o500);

  const refused = deleteCursorChats(deletion, noCursor);
  await expect(refused).rejects.toThrow('EACCES');
  await chmod(chats, 0o700);

  const keys = keysOf(state);
  const transcript = await readFile(join(transcripts, GONE, `${GONE}.jsonl`), 'utf8');
  expect(keys).toHaveLength(1);
  expect(transcript).toBe('{}');
});

test('works on older layouts and skips files that are no database', async () => {
  const {
    deletion,
    state,
    workspace,
  } = await fixture();
  const folder = dirname(workspace);
  const older = join(folder, '..', 'older', 'state.vscdb');
  const odd = join(folder, '..', 'odd', 'state.vscdb');
  const search = join(dirname(state), 'conversation-search.db');

  await create(older, 'CREATE TABLE ItemTable (key TEXT, value BLOB)');
  await create(odd, 'CREATE TABLE unrelated (id TEXT)');
  await create(search, `CREATE TABLE conversations (id TEXT); INSERT INTO conversations VALUES ('${GONE}')`);
  await writeFile(`${state}.backup`, 'damaged');
  await writeFile(`${workspace}.backup`, '');
  put(state, 'cursorDiskKV', `composerData:${GONE}`, 'not json');

  await deleteCursorChats(deletion, noCursor);

  const keys = keysOf(state);
  const conversations = run(search, 'SELECT id FROM conversations');
  const damaged = await readFile(`${state}.backup`, 'utf8');
  expect(keys).toEqual([]);
  expect(conversations).toEqual([]);
  expect(damaged).toBe('damaged');
});

test('changes nothing when a database is locked by another program', async () => {
  const {
    deletion,
    state,
    workspace,
  } = await fixture();

  put(state, 'cursorDiskKV', `composerData:${GONE}`, {});
  const other = new DatabaseSync(workspace);
  other.exec('BEGIN IMMEDIATE');

  const refused = deleteCursorChats(deletion, noCursor);
  await expect(refused).rejects.toThrow('locked');
  other.close();

  const keys = keysOf(state);
  expect(keys).toHaveLength(1);
}, 20_000);
