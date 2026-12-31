import {
  access,
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import { zstdCompressSync } from 'node:zlib';

import {
  expect,
  onTestFinished,
  test,
} from 'vitest';

import {
  type CodexChat,
  deleteCodexThreads,
  hasCodexTranscript,
} from './codexDeleteUtils';

import type { JsonObject } from '@lib/utils/jsonUtils';

const GONE = '00000000-0000-0000-0000-000000000001';
const KEPT = '00000000-0000-0000-0000-000000000002';
const CHILD = '00000000-0000-0000-0000-000000000003';
const GRANDCHILD = '00000000-0000-0000-0000-000000000004';

const seed = (path: string, tables: Readonly<Record<string, string>>): void => {
  const database = new DatabaseSync(path);

  for (const [table, column] of Object.entries(tables)) {
    database.exec(`CREATE TABLE ${table} (${column} TEXT)`);

    database
      .prepare(`INSERT INTO ${table} VALUES (?), (?)`)
      .run(GONE, KEPT);
  }

  database.close();
};

const rows = (path: string, table: string): readonly SQLOutputValue[] => {
  const database = new DatabaseSync(path);
  const found = database
    .prepare(`SELECT * FROM ${table}`)
    .all()
    .flatMap((row) => {
      return Object.values(row);
    });

  database.close();

  return found;
};

const chatOf = (filePath: string, threadId = GONE): CodexChat => {
  const chat: CodexChat = {
    filePath,
    threadId,
  };
  return chat;
};

const headerOf = (payload: JsonObject): string => {
  return `not json\n${JSON.stringify({
    type: 'session_meta',
    payload,
  })}\n{}`;
};

const spawn = (path: string, edges: readonly (readonly [parent: string, child: string])[]): void => {
  const database = new DatabaseSync(path);
  database.exec('CREATE TABLE thread_spawn_edges (parent_thread_id TEXT, child_thread_id TEXT)');

  for (const edge of edges) {
    database
      .prepare('INSERT INTO thread_spawn_edges VALUES (?, ?)')
      .run(...edge);
  }

  database.close();
};

const fixture = async () => {
  const temporary = tmpdir();
  const root = await mkdtemp(join(temporary, 'codex-delete-'));

  onTestFinished(() => {
    return rm(root, { recursive: true });
  });

  const sessions = join(root, 'sessions', '2026', '01', '02');
  const archived = join(root, 'archived_sessions');
  const stem = join(sessions, 'rollout-2026-01-02T03-04-05-');

  const folders = [
    sessions,
    archived,
    join(root, 'sqlite'),
  ];

  await Promise.all(folders
    .map((path) => {
      return mkdir(path, { recursive: true });
    }));

  const paths = {
    root,
    stem,
    archivedStem: join(archived, 'rollout-2026-01-02T03-04-05-'),
    file: `${stem}${GONE}.jsonl`,
    copies: [
      `${stem}${GONE}.jsonl.zst`,
      `${stem}${GONE}_${KEPT}.jsonl`,
      join(archived, `rollout-2026-01-02T03-04-05-${GONE}.jsonl`),
    ],
    neighbour: `${stem}${KEPT}.jsonl`,
    index: join(root, 'session_index.jsonl'),
    state: join(root, 'state_5.sqlite'),
    catalog: join(root, 'sqlite', 'codex-dev.db'),
  };

  const transcripts = [
    paths.file,
    ...paths.copies,
    paths.neighbour,
  ];

  await Promise.all(transcripts
    .map((path) => {
      return writeFile(path, '{}');
    }));

  await writeFile(paths.index, `{"id":"${GONE}"}\n{"id":"${KEPT}","thread_name":"${GONE}"}\n`);

  seed(paths.state, {
    threads: 'id',
    logs: 'other_column',
    thread_dynamic_tools: 'thread_id',
  });

  seed(paths.catalog, { local_thread_catalog: 'thread_id' });

  const catalog = new DatabaseSync(paths.catalog);
  catalog.exec('CREATE TABLE local_thread_catalog_metadata (catalog_revision INTEGER)');
  catalog.exec('INSERT INTO local_thread_catalog_metadata VALUES (4)');
  catalog.close();

  return paths;
};

test('removes a chat from every Codex store and leaves its neighbour', async () => {
  const paths = await fixture();

  await deleteCodexThreads(paths.root, [chatOf(paths.file)]);

  const removed = [paths.file, ...paths.copies];

  for (const path of removed) {
    const pending7 = access(path);
    await expect(pending7).rejects.toThrow('ENOENT');
  }

  const pending8 = access(paths.neighbour);
  await expect(pending8).resolves.toBeUndefined();
  const actual1 = rows(paths.catalog, 'local_thread_catalog');
  expect(actual1).toEqual([KEPT]);
  const actual2 = rows(paths.catalog, 'local_thread_catalog_metadata');
  expect(actual2).toEqual([5]);
  const actual3 = rows(paths.state, 'threads');
  expect(actual3).toEqual([KEPT]);
  const actual4 = rows(paths.state, 'thread_dynamic_tools');
  expect(actual4).toEqual([KEPT]);
  const actual5 = rows(paths.state, 'logs');
  expect(actual5).toEqual([GONE, KEPT]);
  const pending9 = readFile(paths.index, 'utf8');
  await expect(pending9).resolves.toBe(`{"id":"${KEPT}","thread_name":"${GONE}"}\n`);
});

test('changes nothing and reports it when a database is locked', async () => {
  const paths = await fixture();
  const holder = new DatabaseSync(paths.catalog);
  holder.exec('BEGIN IMMEDIATE');

  const pending10 = deleteCodexThreads(paths.root, [chatOf(paths.file)]);
  await expect(pending10).rejects.toThrow('locked');

  holder.close();
  const pending11 = access(paths.file);
  await expect(pending11).resolves.toBeUndefined();
  const actual6 = rows(paths.state, 'threads');
  expect(actual6).toEqual([GONE, KEPT]);
}, 30_000);

test('leaves the name index alone when the chat is not in it', async () => {
  const paths = await fixture();
  await writeFile(paths.index, '{"id":"other"}\n');

  await deleteCodexThreads(paths.root, [chatOf(paths.file)]);

  const pending12 = readFile(paths.index, 'utf8');
  await expect(pending12).resolves.toBe('{"id":"other"}\n');
});

test.each([
  [
    'a fork',
    { history_base: { thread_id: GONE } },
    `the forked chat ${KEPT} still needs`,
  ],
  [
    'an attached chat',
    {
      attached_thread: true,
      forked_from_id: GONE,
    },
    `the chat ${KEPT} is attached`,
  ],
])('changes nothing when %s still depends on the chat', async (_, payload, message) => {
  const paths = await fixture();
  await writeFile(paths.neighbour, headerOf(payload));

  const deletion = deleteCodexThreads(paths.root, [chatOf(paths.file)]);
  await expect(deletion).rejects.toThrow(message);

  const all = [paths.file, ...paths.copies];

  for (const path of all) {
    const reached = access(path);
    await expect(reached).resolves.toBeUndefined();
  }

  const threads = rows(paths.state, 'threads');
  expect(threads).toEqual([GONE, KEPT]);
  const listed = rows(paths.catalog, 'local_thread_catalog');
  expect(listed).toEqual([GONE, KEPT]);
  const names = await readFile(paths.index, 'utf8');
  expect(names).toContain(`{"id":"${GONE}"}`);
});

test('finds a fork in a compressed archive that builds on a reverted transcript', async () => {
  const paths = await fixture();
  const reverted = '00000000-0000-0000-0000-000000000009';
  await writeFile(`${paths.stem}${GONE}_${reverted}.jsonl`, '{}');
  const compressed = zstdCompressSync(headerOf({ history_base: { thread_id: reverted } }));
  await writeFile(`${paths.archivedStem}${CHILD}.jsonl.zst`, compressed);

  const deletion = deleteCodexThreads(paths.root, [chatOf(paths.file)]);
  await expect(deletion).rejects.toThrow(`the forked chat ${CHILD} still needs`);
});

test('refuses while the database alone records an attached chat', async () => {
  const paths = await fixture();
  const database = new DatabaseSync(paths.state);
  database.exec('ALTER TABLE threads ADD COLUMN attached_thread_parent_id TEXT');

  database
    .prepare('INSERT INTO threads VALUES (?, ?)')
    .run(CHILD, GONE);

  database.close();

  const deletion = deleteCodexThreads(paths.root, [chatOf(paths.file)]);
  await expect(deletion).rejects.toThrow(`the chat ${CHILD} is attached`);

  const both = [chatOf(paths.file), chatOf(paths.neighbour, CHILD)];
  await deleteCodexThreads(paths.root, both);
  const threads = rows(paths.state, 'threads');
  expect(threads).toEqual([KEPT, null]);
});

test('deletes a chat whose fork keeps its own copy of the history', async () => {
  const paths = await fixture();
  await writeFile(paths.neighbour, headerOf({ forked_from_id: GONE }));

  await deleteCodexThreads(paths.root, [chatOf(paths.file)]);

  const reached = access(paths.file);
  await expect(reached).rejects.toThrow('ENOENT');
});

test('deletes a fork together with the chat it builds on', async () => {
  const paths = await fixture();
  await writeFile(paths.neighbour, headerOf({ history_base: { thread_id: GONE } }));

  await deleteCodexThreads(paths.root, [chatOf(paths.file), chatOf(paths.neighbour, KEPT)]);

  const threads = rows(paths.state, 'threads');
  expect(threads).toEqual([]);
});

test('takes spawned sub-chats at every depth with the chat', async () => {
  const paths = await fixture();
  const child = `${paths.stem}${CHILD}.jsonl`;
  const grandchild = `${paths.archivedStem}${GRANDCHILD}.jsonl`;
  await writeFile(child, headerOf({ history_base: { thread_id: GONE } }));
  await writeFile(grandchild, '{}');

  spawn(paths.state, [
    [GONE, CHILD],
    [CHILD, GRANDCHILD],
    [GRANDCHILD, GONE],
    [KEPT, KEPT],
  ]);

  await deleteCodexThreads(paths.root, [chatOf(paths.file)]);

  const gone = [
    paths.file,
    child,
    grandchild,
  ];

  for (const path of gone) {
    const reached = access(path);
    await expect(reached).rejects.toThrow('ENOENT');
  }

  const kept = access(paths.neighbour);
  await expect(kept).resolves.toBeUndefined();
  const edges = rows(paths.state, 'thread_spawn_edges');
  expect(edges).toEqual([KEPT, KEPT]);
});

test('tells whether any transcript of a chat is left', async () => {
  const paths = await fixture();

  const found = await hasCodexTranscript(paths.root, KEPT);
  expect(found).toBe(true);
  const missing = await hasCodexTranscript(paths.root, CHILD);
  expect(missing).toBe(false);
});

test('deletes a chat beside a transcript that cannot be read or is not named like one', async () => {
  const paths = await fixture();
  await writeFile(`${paths.archivedStem}${CHILD}.jsonl.zst`, 'not compressed');
  const forbidden = `${paths.archivedStem}${GRANDCHILD}.jsonl`;
  await writeFile(forbidden, '{}');
  await chmod(forbidden, 0);
  const odd = `${paths.root}/sessions/rollout-odd.jsonl`;
  await writeFile(odd, '{}');

  await deleteCodexThreads(paths.root, [chatOf(paths.file)]);

  const reached = access(paths.file);
  await expect(reached).rejects.toThrow('ENOENT');
  const kept = access(odd);
  await expect(kept).resolves.toBeUndefined();
});
