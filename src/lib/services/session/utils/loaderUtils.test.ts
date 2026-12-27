import {
  mkdir,
  mkdtemp,
  utimes,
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

import { writeSession } from '@mocks/claudeSessionFixtures';

import { listCursorSessions } from '../../history/utils/cursorStoreUtils';

import { loadSessionEntriesOrEmpty, loadSessionPage } from './loaderUtils';

import type { RawHistoryLine } from '../../history/utils/claudeRawUtils';

const claudeDir = async (): Promise<string> => {
  const path = join(tmpdir(), 'loader-');
  return mkdtemp(path);
};

const rootsFor = (dir: string): readonly string[] => {
  const texts: readonly string[] = [dir];
  return texts;
};

const userLine = (text: string, sidechain = false): RawHistoryLine => {
  const rawHistoryLine: RawHistoryLine = {
    type: 'user',
    uuid: `u-${text}`,
    timestamp: '2026-01-01T10:00:00Z',
    isSidechain: sidechain,
    message: {
      role: 'user',
      content: text,
    },
  };
  return rawHistoryLine;
};

describe('loadSessionEntriesOrEmpty', () => {
  test('returns nothing for a missing file', async () => {
    const sessionEntriesOrEmpty = loadSessionEntriesOrEmpty('/nonexistent/session.jsonl', 'claude', rootsFor('/tmp'));

    await expect(
      sessionEntriesOrEmpty,
    ).resolves.toEqual([]);
  });

  test('loads and caches Codex entries', async () => {
    const dir = await claudeDir();
    const filePath = join(dir, 'rollout.jsonl');
    const content = [
      JSON.stringify({
        type: 'session_meta',
        timestamp: '2026-01-01T00:00:00Z',
        payload: {
          id: 'c',
          cwd: '/repo',
        },
      }),
      JSON.stringify({
        type: 'response_item',
        timestamp: '2026-01-01T00:00:00Z',
        payload: {
          type: 'message',
          role: 'user',
          content: [{ text: 'Codex message' }],
        },
      }),
    ].join('\n');

    await writeFile(filePath, content);
    const sessionEntriesOrEmpty = await loadSessionEntriesOrEmpty(filePath, 'codex', rootsFor(dir));
    expect(sessionEntriesOrEmpty).toHaveLength(1);
    const secondSessionEntriesOrEmpty = await loadSessionEntriesOrEmpty(filePath, 'codex', rootsFor(dir));
    expect(secondSessionEntriesOrEmpty).toHaveLength(1);
  });

  test('returns every parsable entry in file order', async () => {
    const dir = await claudeDir();
    const filePath = await writeSession(dir, 'p1', 's1.jsonl', [
      {
        type: 'mode',
        mode: 'normal',
      },
      userLine('hello'),
      {
        type: 'assistant',
        uuid: 'a1',
        timestamp: '2026-01-01T10:00:05Z',
        message: {
          role: 'assistant',
          content: [{
            type: 'text',
            text: 'hi',
          }],
        },
      },
      'not json',
    ]);

    const entries = await loadSessionEntriesOrEmpty(filePath, 'claude', rootsFor(dir));

    const mapped = entries
      .map((entry) => {
        return entry.kind;
      });
    expect(mapped).toEqual(['user', 'assistant']);
  });

  test('treats an unreadable file as empty', async () => {
    const dir = await claudeDir();
    const projectDir = join(dir, 'projects', 'p2');

    await mkdir(projectDir, { recursive: true });
    const filePath = join(projectDir, 'blocked.jsonl');

    await mkdir(filePath);

    const sessionEntriesOrEmpty = loadSessionEntriesOrEmpty(filePath, 'claude', rootsFor(dir));
    await expect(sessionEntriesOrEmpty).resolves.toEqual([]);
  });

  test('re-reads a file whose size changed', async () => {
    const dir = await claudeDir();
    const filePath = await writeSession(dir, 'p3', 's3.jsonl', [userLine('first')]);

    const sessionEntriesOrEmpty = loadSessionEntriesOrEmpty(filePath, 'claude', rootsFor(dir));
    await expect(sessionEntriesOrEmpty).resolves.toHaveLength(1);
    const secondUserLine = userLine('second');
    await writeFile(filePath, `${JSON.stringify(secondUserLine)}\n`, 'utf8');
    const reloaded = await loadSessionEntriesOrEmpty(filePath, 'claude', rootsFor(dir));

    const any = reloaded
      .some((entry) => {
        return entry.kind === 'user' && entry.text === 'second';
      });
    expect(any).toBe(true);
  });

  test('leaves the cache alone, so a sweep never serves what it read', async () => {
    const dir = await claudeDir();
    const filePath = await writeSession(dir, 'p4', 's4.jsonl', [userLine('alpha')]);
    const pinned = new Date(1_767_225_600_000);

    await utimes(filePath, pinned, pinned);
    await loadSessionEntriesOrEmpty(filePath, 'claude', rootsFor(dir));
    const omegaUserLine = userLine('omega');
    await writeFile(filePath, JSON.stringify(omegaUserLine), 'utf8');
    await utimes(filePath, pinned, pinned);
    const second = await loadSessionEntriesOrEmpty(filePath, 'claude', rootsFor(dir));

    const any = second
      .some((entry) => {
        return entry.kind === 'user' && entry.text === 'omega';
      });
    expect(any).toBe(true);
  });

  test('serves a page from cache when the file is unchanged', async () => {
    const dir = await claudeDir();
    const filePath = await writeSession(dir, 'p5', 's5.jsonl', [userLine('alpha')]);
    const pinned = new Date(1_767_225_600_000);
    const page = {
      offset: 0,
      limit: 10,
      includeSidechain: true,
    };

    await utimes(filePath, pinned, pinned);
    await loadSessionPage(filePath, page, 'claude', rootsFor(dir));
    const omegaUserLine = userLine('omega');
    await writeFile(filePath, JSON.stringify(omegaUserLine), 'utf8');
    await utimes(filePath, pinned, pinned);
    const second = await loadSessionPage(filePath, page, 'claude', rootsFor(dir));

    const any = second?.entries
      .some((entry) => {
        return entry.kind === 'user' && entry.text === 'alpha';
      });
    expect(any).toBe(true);
  });
});

describe('loadSessionPage', () => {
  test('paginates with totals and continuation flags', async () => {
    const dir = await claudeDir();
    const filePath = await writeSession(dir, 'p4', 's4.jsonl', [
      userLine('one'),
      userLine('two'),
      userLine('three'),
      userLine('four'),
    ]);

    const roots = rootsFor(dir);
    const middle = await loadSessionPage(filePath, {
      offset: 1,
      limit: 2,
      includeSidechain: false,
    }, 'claude', roots);

    expect(middle).toMatchObject({
      total: 4,
      hasMore: true,
      nextOffset: 3,
    });

    const mapped = middle?.entries
      .map((entry) => {
        return entry.kind === 'user' ? entry.text : '';
      });
    expect(mapped).toEqual(['two', 'three']);

    const last = await loadSessionPage(filePath, {
      offset: 3,
      limit: 5,
      includeSidechain: false,
    }, 'claude', roots);

    expect(last).toMatchObject({
      hasMore: false,
      nextOffset: 4,
    });

    const beyond = await loadSessionPage(filePath, {
      offset: 99,
      limit: 5,
      includeSidechain: false,
    }, 'claude', roots);

    expect(beyond).toMatchObject({
      entries: [],
      total: 4,
      hasMore: false,
      nextOffset: 4,
    });
  });

  test('filters sidechain turns while keeping summaries', async () => {
    const dir = await claudeDir();
    const filePath = await writeSession(dir, 'p5', 's5.jsonl', [
      userLine('main'),
      userLine('agent thought', true),
      {
        type: 'summary',
        summary: 'recap',
      },
    ]);

    const roots = rootsFor(dir);
    const request = {
      offset: 0,
      limit: 10,
      includeSidechain: false,
    };
    const filtered = await loadSessionPage(filePath, request, 'claude', roots);

    expect(filtered?.total).toBe(2);

    const everything = await loadSessionPage(
      filePath,
      {
        ...request,
        includeSidechain: true,
      },
      'claude',
      roots,
    );

    expect(everything?.total).toBe(3);
  });

  test('returns nothing for a missing file', async () => {
    const sessionPage = loadSessionPage(
      '/nonexistent/x.jsonl',
      {
        offset: 0,
        limit: 1,
        includeSidechain: false,
      },
      'claude',
      rootsFor('/tmp'),
    );
    await expect(sessionPage).resolves.toBeUndefined();
  });
});

test('loads a page of a session kept in the Cursor store', async () => {
  const root = await claudeDir();
  const filePath = join(root, 'state.vscdb');
  const database = new DatabaseSync(filePath);

  database.exec('CREATE TABLE cursorDiskKV (key TEXT, value TEXT)');

  database
    .prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
    .run('composerData:c1', JSON.stringify({
      composerId: 'c1',
      createdAt: 1_000,
      fullConversationHeadersOnly: [{
        bubbleId: 'b1',
        type: 1,
      }],
    }));

  database
    .prepare('INSERT INTO cursorDiskKV VALUES (?, ?)')
    .run('bubbleId:c1:b1', JSON.stringify({
      type: 1,
      text: 'Question',
      createdAt: 1_000,
    }));

  database.close();

  const sessions = await listCursorSessions([filePath]);
  const page = await loadSessionPage(
    sessions[0]?.filePath ?? '',
    {
      offset: 0,
      limit: 5,
      includeSidechain: false,
    },
    'cursor',
    [filePath],
  );

  expect(page).toMatchObject({
    messageCount: 1,
    total: 1,
  });
});

test('does not count metadata, tool calls, or tool-result envelopes as messages', async () => {
  const root = await claudeDir();
  const filePath = join(root, 'semantic-count.jsonl');

  const path = [
    JSON.stringify({
      type: 'user',
      uuid: 'u1',
      timestamp: '2026-01-01T00:00:00Z',
      message: {
        role: 'user',
        content: 'Question',
      },
    }),
    JSON.stringify({
      type: 'assistant',
      uuid: 'a1',
      timestamp: '2026-01-01T00:00:01Z',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'call-1',
          name: 'Read',
          input: { file_path: join(root, 'a') },
        }],
      },
    }),
    JSON.stringify({
      type: 'user',
      uuid: 'u2',
      timestamp: '2026-01-01T00:00:02Z',
      message: {
        role: 'user',
        content: [{
          type: 'tool_result',
          tool_use_id: 'call-1',
          content: 'result',
        }],
      },
    }),
    JSON.stringify({
      type: 'assistant',
      uuid: 'a2',
      timestamp: '2026-01-01T00:00:03Z',
      message: {
        role: 'assistant',
        content: [{
          type: 'text',
          text: 'Answer',
        }],
      },
    }),
  ].join('\n');
  await writeFile(filePath, path);

  const page = await loadSessionPage(
    filePath,
    {
      offset: 0,
      limit: 10,
      includeSidechain: false,
    },
    'claude',
    rootsFor(root),
  );

  expect(page?.messageCount).toBe(2);
});
