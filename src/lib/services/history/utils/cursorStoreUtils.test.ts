import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  decodeReference,
  deleteCursorDatabaseSession,
  encodeReference,
  listCursorProjects,
  listCursorSessions,
  loadCursorEntries,
} from './cursorStoreUtils';
import { pairToolOutcomes } from './outcomeUtils';

describe('Cursor store', () => {
  const EXPECTED_ENTRIES_5 = [
    {
      kind: 'user',
      text: 'Question',
      injectedText: '<environment_context>hidden</environment_context>',
    },
    {
      kind: 'assistant',
      model: 'cursor-model',
      blocks: [
        {
          blockType: 'thinking',
          thinking: 'Reasoning',
        },
        {
          blockType: 'text',
          text: 'Answer',
        },
      ],
    },
  ];

  test('decodes Cursor composers instead of exposing key-value tables', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cursor-history-'));
    const filePath = join(root, 'state.vscdb');
    const database = new DatabaseSync(filePath);

    database.exec(`
      CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB);
      CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB);
    `);
    const metadata = {
      composerId: 'composer-1',
      createdAt: 1_767_225_600_000,
      modelConfig: { modelName: 'cursor-model' },
      fullConversationHeadersOnly: [
        {
          bubbleId: 'u1',
          type: 1,
        },
        {
          bubbleId: 'a1',
          type: 2,
        },
      ],
    };
    database.prepare('INSERT INTO ItemTable VALUES (?, ?)').run('composer.composerHeaders', JSON.stringify({
      allComposers: [
        null,
        {},
        {
          composerId: 'composer-1',
          name: 'Cursor session',
          workspaceIdentifier: { uri: { fsPath: '/repo/cursor' } },
        },
      ],
    }));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('composerData:composer-1', Buffer.from(JSON.stringify(metadata)));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('bubbleId:composer-1:u1', Buffer.from(JSON.stringify({
        type: 1,
        text: 'Question\n<environment_context>hidden</environment_context>',
        createdAt: 1_767_225_600_000,
      })));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('bubbleId:composer-1:a1', Buffer.from(JSON.stringify({
        type: 2,
        text: 'Answer',
        createdAt: 1_767_225_601_000,
        allThinkingBlocks: ['Reasoning'],
      })));
    database.close();

    const sessions = await listCursorSessions([filePath]);
    const entries = await loadCursorEntries(sessions[0]?.filePath ?? '', [filePath]);

    expect(sessions).toMatchObject([{
      actualSessionId: 'composer-1',
      title: 'Cursor session',
      projectId: '/repo/cursor',
      messageCount: 2,
    }]);
    expect(entries).toMatchObject(EXPECTED_ENTRIES_5);
  });

  test('files a composer under the workspace folder that claims it', async () => {
    // The real layout: chat in the one global store, the folder beside it in the
    // workspace store, joined by composer id.
    const user = await mkdtemp(join(tmpdir(), 'cursor-user-'));
    const globalDir = join(user, 'globalStorage');
    const workspace = join(user, 'workspaceStorage', 'f6b8d10f');

    await mkdir(globalDir, { recursive: true });
    await mkdir(workspace, { recursive: true });
    await writeFile(
      join(workspace, 'workspace.json'),
      JSON.stringify({ folder: 'file:///repo/linteljs' }),
      'utf8',
    );

    const workspaceDatabase = new DatabaseSync(join(workspace, 'state.vscdb'));

    workspaceDatabase.exec('CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB)');
    workspaceDatabase.prepare('INSERT INTO ItemTable VALUES (?, ?)').run(
      'composer.composerData',
      JSON.stringify({ selectedComposerIds: ['owned', 42] }),
    );
    workspaceDatabase.close();

    const filePath = join(globalDir, 'state.vscdb');
    const database = new DatabaseSync(filePath);

    database.exec(`
      CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB);
      CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB);
    `);

    for (const id of ['owned', 'orphan']) {
      database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run(
        `composerData:${id}`,
        Buffer.from(JSON.stringify({
          composerId: id,
          createdAt: 1_767_225_600_000,
          fullConversationHeadersOnly: [{
            bubbleId: 'q1',
            type: 1,
          }],
        })),
      );
      database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run(
        `bubbleId:${id}:q1`,
        Buffer.from(JSON.stringify({
          type: 1,
          text: 'Question',
          createdAt: 1_767_225_600_000,
        })),
      );
    }

    database.close();

    const sessions = await listCursorSessions([filePath]);
    const owned = sessions.find((session) => {
      return session.actualSessionId === 'owned';
    });
    const orphan = sessions.find((session) => {
      return session.actualSessionId === 'orphan';
    });

    expect(owned?.projectId).toBe('/repo/linteljs');
    // No workspace claims it, so it falls back to the store it was found in.
    expect(orphan?.projectId).toBe(globalDir);
  });

  test('ignores a workspace store it cannot read', async () => {
    const user = await mkdtemp(join(tmpdir(), 'cursor-broken-'));
    const globalDir = join(user, 'globalStorage');
    const workspace = join(user, 'workspaceStorage', 'broken');

    await mkdir(globalDir, { recursive: true });
    await mkdir(workspace, { recursive: true });
    // A folder with no workspace.json, and one whose json is not a folder record.
    await mkdir(join(user, 'workspaceStorage', 'bare'), { recursive: true });
    await writeFile(join(workspace, 'workspace.json'), '{ not json', 'utf8');

    // A real folder whose store is missing: the name is known, the composers are not.
    const storeless = join(user, 'workspaceStorage', 'storeless');

    await mkdir(storeless, { recursive: true });
    await writeFile(
      join(storeless, 'workspace.json'),
      JSON.stringify({ folder: 'file:///repo/storeless' }),
      'utf8',
    );

    // A workspace that has a store but has never opened a composer in it.
    const empty = join(user, 'workspaceStorage', 'empty');

    await mkdir(empty, { recursive: true });
    await writeFile(
      join(empty, 'workspace.json'),
      JSON.stringify({ folder: 'file:///repo/empty' }),
      'utf8',
    );

    const emptyDatabase = new DatabaseSync(join(empty, 'state.vscdb'));

    emptyDatabase.exec('CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB)');
    emptyDatabase.close();

    const filePath = join(globalDir, 'state.vscdb');
    const database = new DatabaseSync(filePath);

    database.exec(`
      CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB);
      CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB);
    `);
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run(
      'composerData:lonely',
      Buffer.from(JSON.stringify({
        composerId: 'lonely',
        createdAt: 1_767_225_600_000,
        fullConversationHeadersOnly: [{
          bubbleId: 'q1',
          type: 1,
        }],
      })),
    );
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run(
      'bubbleId:lonely:q1',
      Buffer.from(JSON.stringify({
        type: 1,
        text: 'Question',
        createdAt: 1_767_225_600_000,
      })),
    );
    database.close();

    const sessions = await listCursorSessions([filePath]);

    expect(sessions[0]?.projectId).toBe(globalDir);
  });

  const EXPECTED_SQLITE_ENTRIES = [
    {
      kind: 'user',
      text: 'Legacy question',
    },
    {
      kind: 'assistant',
      blocks: [{
        blockType: 'thinking',
        thinking: 'Legacy thought',
      }],
    },
  ];

  test('handles legacy, incomplete, and malformed Cursor records', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cursor-legacy-'));
    const filePath = join(root, 'state.vscdb');
    const database = new DatabaseSync(filePath);

    database.exec(`
      CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB);
      CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB);
    `);
    database.prepare('INSERT INTO ItemTable VALUES (?, ?)').run('composer.composerHeaders', 'null');
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run('composerData:legacy', JSON.stringify({
      fullConversationHeadersOnly: [
        null,
        {},
        { bubbleId: 'missing' },
        {
          bubbleId: 'unsupported',
          type: 3,
        },
        {
          bubbleId: 'empty',
          type: 2,
        },
        {
          bubbleId: 'user',
          type: 1,
        },
        {
          bubbleId: 'thinking',
          type: 2,
        },
      ],
      conversationMap: {
        unsupported: { text: 'ignored' },
        empty: {},
        user: { text: 'Legacy question' },
        thinking: {
          allThinkingBlocks: [null, '', 3, { text: 'Legacy thought' }, { text: 4 }],
        },
      },
    }));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('composerData:no-headers', JSON.stringify({ fullConversationHeadersOnly: 'bad' }));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('composerData:no-bubbles', JSON.stringify({
        fullConversationHeadersOnly: [{
          bubbleId: 'absent',
          type: 1,
        }],
      }));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run('bubbleId:legacy:bad', '[1]');
    database.close();

    const sessions = await listCursorSessions([filePath]);

    expect(sessions).toMatchObject([{
      actualSessionId: 'legacy',
      projectId: root,
      title: undefined,
      messageCount: 1,
    }]);
    expect(await loadCursorEntries(sessions[0]?.filePath ?? '', [filePath])).toMatchObject(EXPECTED_SQLITE_ENTRIES);
  });

  test('accepts Cursor stores before the global header index exists', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cursor-no-index-'));
    const withoutTable = join(root, 'without-table.vscdb');
    const withoutRow = join(root, 'without-row.vscdb');
    const first = new DatabaseSync(withoutTable);
    const second = new DatabaseSync(withoutRow);

    first.exec('CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB)');
    second.exec(`
      CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB);
      CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB);
    `);
    first.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run('composerData:c1', JSON.stringify({
      composerId: 'c1',
      createdAt: 1_000,
      fullConversationHeadersOnly: [{
        bubbleId: 'b1',
        type: 2,
      }],
    }));
    first.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run('bubbleId:c1:b1', JSON.stringify({
      type: 2,
      text: 'Unprompted',
      createdAt: 1_000,
    }));
    first.close();
    second.close();

    expect(await listCursorSessions([withoutTable])).toMatchObject([{
      actualSessionId: 'c1',
      preview: undefined,
    }]);
    expect(await listCursorSessions([withoutRow])).toEqual([]);
  });

  test('ignores malformed and unsupported database paths', async () => {
    const root = await mkdtemp(join(tmpdir(), 'sqlite-bad-'));
    const invalid = join(root, 'broken.sqlite3');

    await writeFile(invalid, 'broken');

    expect(await listCursorProjects([invalid])).toEqual([]);
    expect(await listCursorProjects([join(root, 'plain.txt')])).toEqual([]);

    const reference = encodeReference({
      databasePath: invalid,
      sessionId: 'any',
    });

    await expect(loadCursorEntries(reference, [root])).resolves.toBeUndefined();
  });

  test('finds nothing in a database that holds no composers', async () => {
    const root = await mkdtemp(join(tmpdir(), 'sqlite-other-'));
    const other = join(root, 'other.db');
    const database = new DatabaseSync(other);

    database.exec('CREATE TABLE notes (value TEXT)');
    database.close();

    expect(await listCursorSessions([other])).toEqual([]);
  });

  test('refuses a reference it did not write', async () => {
    const foreign = `sqlite:${Buffer.from('{}').toString('base64url')}`;

    expect(decodeReference('sqlite:bad')).toBeUndefined();
    expect(decodeReference(foreign)).toBeUndefined();
    await expect(deleteCursorDatabaseSession(foreign, [])).rejects.toThrow('not a usable session reference');
  });
  const EXPECTED_ENTRIES = {
    kind: 'assistant',
    blocks: [{
      blockType: 'tool-use',
      call: {
        id: 'call-1',
        name: 'Read',
        input: {
          kind: 'file-read',
          path: '/repo/README.md',
        },
      },
    }],
  };

  test('renders Cursor tool calls, their results and single thought bubbles', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cursor-tools-'));
    const filePath = join(root, 'state.vscdb');
    const database = new DatabaseSync(filePath);

    database.exec(`
      CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB);
      CREATE TABLE ItemTable (key TEXT UNIQUE, value BLOB);
    `);
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('composerData:composer-2', Buffer.from(JSON.stringify({
        composerId: 'composer-2',
        createdAt: 1_767_225_600_000,
        fullConversationHeadersOnly: [
          {
            bubbleId: 'u1',
            type: 1,
          },
          {
            bubbleId: 'thought',
            type: 2,
          },
          {
            bubbleId: 'tool-ok',
            type: 2,
          },
          {
            bubbleId: 'tool-bad',
            type: 2,
          },
          {
            bubbleId: 'tool-unmapped',
            type: 2,
          },
        ],
      })));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('bubbleId:composer-2:u1', Buffer.from(JSON.stringify({
        type: 1,
        text: 'Read the readme',
        createdAt: 1_767_225_600_000,
      })));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('bubbleId:composer-2:thought', Buffer.from(JSON.stringify({
        type: 2,
        isThought: true,
        text: 'Considering the request',
        createdAt: 1_767_225_600_500,
      })));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('bubbleId:composer-2:tool-ok', Buffer.from(JSON.stringify({
        type: 2,
        text: '# Title',
        createdAt: 1_767_225_601_000,
        toolFormerData: {
          name: 'read_file',
          toolCallId: 'call-1',
          status: 'completed',
          rawArgs: JSON.stringify({ file_path: '/repo/README.md' }),
        },
      })));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('bubbleId:composer-2:tool-bad', Buffer.from(JSON.stringify({
        type: 2,
        text: 'command not found',
        createdAt: 1_767_225_602_000,
        toolFormerData: {
          name: 'run_terminal_cmd',
          status: 'rejected',
          rawArgs: 'not-json',
        },
      })));
    database.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
      .run('bubbleId:composer-2:tool-unmapped', Buffer.from(JSON.stringify({
        type: 2,
        text: '',
        createdAt: 1_767_225_603_000,
        toolFormerData: { toolCallId: 'call-3' },
      })));
    database.close();

    const sessions = await listCursorSessions([filePath]);
    const entries = await loadCursorEntries(sessions[0]?.filePath ?? '', [filePath]);
    const outcomes = pairToolOutcomes(entries ?? []);

    expect(entries?.[1]).toMatchObject({
      kind: 'assistant',
      blocks: [{
        blockType: 'thinking',
        thinking: 'Considering the request',
      }],
    });
    expect(entries?.[2]).toMatchObject(EXPECTED_ENTRIES);
    expect(outcomes.get('call-1')).toMatchObject({
      status: 'ok',
      text: '# Title',
    });
    expect(outcomes.get('tool-bad')).toMatchObject({ status: 'error' });
    expect(outcomes.get('call-3')?.text).toBeUndefined();

    const names = (entries ?? []).flatMap((entry) => {
      return entry.kind === 'assistant'
        ? entry.blocks.flatMap((block) => {
            return block.blockType === 'tool-use' ? [block.call.name] : [];
          })
        : [];
    });

    expect(names).toEqual(['Read', 'Bash', 'Tool']);
  });
});
