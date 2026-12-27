import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  listPiProjects,
  listPiSessions,
  loadPiEntries,
  parsePiSession,
} from './piUtils';

import type { JsonObject } from '@utils/jsonUtils';

const STAMP = '2026-01-01T00:00:00Z';

const message = (body: JsonObject, extra: JsonObject = {}): JsonObject => {
  return {
    type: 'message',
    id: 'm',
    timestamp: STAMP,
    message: body,
    ...extra,
  };
};

const jsonl = (...lines: readonly JsonObject[]): string => {
  return lines.map((line) => {
    return JSON.stringify(line);
  }).join('\n');
};

const toolCall = (name: string, input: JsonObject): JsonObject => {
  return {
    type: 'toolCall',
    id: name,
    name,
    arguments: input,
  };
};

const HEADER = {
  type: 'session',
  id: 'abc',
  timestamp: STAMP,
  cwd: '/repo/app',
};

describe('parsePiSession', () => {
  test('reads the header and the newest title from either agent', () => {
    expect(parsePiSession(jsonl(HEADER, {
      type: 'session_info',
      name: 'Named in Pi',
    }))).toMatchObject({
      id: 'abc',
      cwd: '/repo/app',
      title: 'Named in Pi',
    });
    expect(parsePiSession(jsonl(
      {
        type: 'title',
        title: '',
      },
      {
        ...HEADER,
        title: 'First',
      },
      {
        type: 'title_change',
        title: 'Second',
      },
    )).title).toBe('Second');
  });

  test('reads an assistant turn with its model, usage and cost', () => {
    const { entries } = parsePiSession(jsonl(message({
      role: 'assistant',
      model: 'glm',
      stopReason: 'toolUse',
      usage: {
        input: 1,
        output: 2,
        cacheRead: 3,
        cacheWrite: 4,
        cost: { total: 0.5 },
      },
      content: [
        {
          type: 'thinking',
          thinking: 'Hm',
        },
        {
          type: 'text',
          text: 'Done',
        },
        { type: 'toolCall' },
      ],
    })));

    expect(entries).toMatchObject([{
      kind: 'assistant',
      uuid: 'm',
      model: 'glm',
      stopReason: 'toolUse',
      costUsd: 0.5,
      usage: {
        inputTokens: 1,
        outputTokens: 2,
        cacheReadTokens: 3,
        cacheCreationTokens: 4,
      },
      blocks: [{ blockType: 'thinking' }, { blockType: 'text' }],
    }]);
  });

  test('maps tool names and arguments onto the shared set', () => {
    const { entries } = parsePiSession(jsonl(message({
      role: 'assistant',
      usage: {},
      content: [
        toolCall('bash', { command: 'ls' }),
        toolCall('read', { path: '/a' }),
        toolCall('glob', { path: 'src/**' }),
        toolCall('find', { pattern: '*.ts' }),
        toolCall('glob', {}),
        toolCall('edit', {
          path: '/a',
          oldText: 'x',
          newText: 'y',
        }),
        toolCall('edit', { input: 'patch' }),
        toolCall('todo', { op: 'add' }),
        {
          type: 'toolCall',
          id: 'bare',
          name: 'wait',
        },
      ],
    })));
    const [entry] = entries;
    const calls = entry?.kind === 'assistant'
      ? entry.blocks.flatMap((block) => {
          return block.blockType === 'tool-use' ? [block.call] : [];
        })
      : [];

    expect(calls.map((call) => {
      return call.name;
    })).toEqual(['Bash', 'Read', 'Glob', 'Glob', 'Glob', 'Edit', 'edit', 'todo', 'wait']);
    expect(calls[1]?.input).toMatchObject({ path: '/a' });
    expect(calls[2]?.input).toMatchObject({ pattern: 'src/**' });
    expect(calls[3]?.input).toMatchObject({ pattern: '*.ts' });
  });

  test('ties a tool result to its call, with the images it carries', () => {
    const { entries } = parsePiSession(jsonl(
      message({
        role: 'toolResult',
        toolCallId: 't1',
        isError: true,
        content: [
          {
            type: 'text',
            text: 'boom',
          },
          {
            type: 'image',
            data: 'AAAA',
            mimeType: 'image/png',
          },
          {
            type: 'image',
            data: 'blob:sha256:1',
          },
          { type: 'image' },
          { type: 'text' },
        ],
      }),
      message({ role: 'toolResult' }),
    ));

    expect(entries).toMatchObject([
      {
        kind: 'user',
        meta: true,
        outcomes: [{
          toolUseId: 't1',
          status: 'error',
          text: 'boom',
          images: [{
            data: 'AAAA',
            mediaType: 'image/png',
          }],
        }],
      },
      {
        outcomes: [{
          toolUseId: 'm',
          status: 'ok',
        }],
      },
    ]);
  });

  test('keeps summaries and skips what is not a turn', () => {
    const { entries } = parsePiSession(jsonl(
      {
        type: 'compaction',
        summary: 'So far',
      },
      {
        type: 'branch_summary',
        summary: 'Other branch',
      },
      {
        type: 'custom',
        summary: 'ignored',
      },
      message({
        role: 'user',
        content: 'Hello',
      }, { id: null }),
      message({
        role: 'user',
        content: '',
      }),
      message({
        role: 'developer',
        content: 'hidden',
      }),
      message({
        role: 'assistant',
        content: [],
      }),
      message({}, { message: null }),
      message({ role: 'user' }, { timestamp: null }),
    ));

    expect(entries).toMatchObject([
      {
        kind: 'summary',
        text: 'So far',
      },
      {
        kind: 'summary',
        text: 'Other branch',
      },
      {
        kind: 'user',
        uuid: 'entry-3',
        text: 'Hello',
      },
    ]);
  });
});

describe('Pi session discovery', () => {
  test('lists sessions newest first and leaves subagent files inside them', async () => {
    const root = await mkdtemp(join(tmpdir(), 'pi-sessions-'));
    const user = (content: string, timestamp: string): JsonObject => {
      return message({
        role: 'user',
        content,
      }, { timestamp });
    };
    const files = {
      'app/old.jsonl': jsonl(HEADER, user('Old', '2026-01-01T00:00:00Z')),
      'app/new.jsonl': jsonl(user('New', '2026-01-02T00:00:00Z')),
      'app/new/child.jsonl': jsonl(user('Child', '2026-01-03T00:00:00Z')),
      'app/empty.jsonl': jsonl(HEADER),
      'app/notes.md': 'notes',
      'lib/reply.jsonl': jsonl(message({
        role: 'assistant',
        content: 'Reply',
      })),
    };

    for (const [name, content] of Object.entries(files)) {
      await mkdir(dirname(join(root, name)), { recursive: true });
      await writeFile(join(root, name), content);
    }

    const sessions = await listPiSessions('pi', [root], 'app');

    expect(sessions).toMatchObject([
      {
        agent: 'pi',
        id: 'new',
        preview: 'New',
      },
      {
        id: 'abc',
        cwd: '/repo/app',
        messageCount: 1,
      },
    ]);
    expect((await listPiSessions('ompi', [root], 'lib'))[0]).toMatchObject({
      agent: 'ompi',
      preview: undefined,
    });
    expect(new Map((await listPiProjects('pi', [root])).map((project) => {
      return [project.id, project.sessionCount];
    }))).toEqual(new Map([['app', 2], ['lib', 1]]));
    expect(await loadPiEntries(join(root, 'app', 'new.jsonl'))).toHaveLength(1);
    await expect(loadPiEntries(join(root, 'gone.jsonl'))).resolves.toBeUndefined();
  });

  test('skips a file it cannot read', async () => {
    const root = await mkdtemp(join(tmpdir(), 'pi-locked-'));

    await mkdir(join(root, 'app'));
    await writeFile(join(root, 'app', 'locked.jsonl'), '{}', { mode: 0o000 });

    await expect(listPiSessions('pi', [root])).resolves.toEqual([]);
  });
});
