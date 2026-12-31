import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';

import { expect, test } from 'vitest';

import { deleteCodexThread } from './codexDeleteUtils';

const GONE = '00000000-0000-0000-0000-000000000001';
const KEPT = '00000000-0000-0000-0000-000000000002';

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

const fixture = async () => {
  const temporary = tmpdir();
  const root = await mkdtemp(join(temporary, 'codex-delete-'));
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

  await deleteCodexThread(paths.root, paths.file, GONE);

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

  const pending10 = deleteCodexThread(paths.root, paths.file, GONE);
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

  await deleteCodexThread(paths.root, paths.file, GONE);

  const pending12 = readFile(paths.index, 'utf8');
  await expect(pending12).resolves.toBe('{"id":"other"}\n');
});
