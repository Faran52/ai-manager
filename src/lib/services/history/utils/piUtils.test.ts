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
  const jsonObject: JsonObject = {
    type: 'message',
    id: 'm',
    timestamp: STAMP,
    message: body,
    ...extra,
  };
  return jsonObject;
};

const jsonl = (...lines: readonly JsonObject[]): string => {
  return lines
    .map((line) => {
      return JSON.stringify(line);
    })
    .join('\n');
};

const toolCall = (name: string, input: JsonObject): JsonObject => {
  const jsonObject: JsonObject = {
    type: 'toolCall',
    id: name,
    name,
    arguments: input,
  };
  return jsonObject;
};

const HEADER = {
  type: 'session',
  id: 'abc',
  timestamp: STAMP,
  cwd: '/repo/app',
};

describe('parsePiSession', () => {
  test('reads the header and the newest title from either agent', () => {
    const piSession = parsePiSession(jsonl(HEADER, {
      type: 'session_info',
      name: 'Named in Pi',
    }));

    expect(piSession).toMatchObject({
      id: 'abc',
      cwd: '/repo/app',
      title: 'Named in Pi',
    });

    const titleJsonl = jsonl(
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
    );
    expect(parsePiSession(titleJsonl).title).toBe('Second');
  });

  test('reads an assistant turn with its model, usage and cost', () => {
    const assistantMessage = message({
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
    });
    const { entries } = parsePiSession(jsonl(assistantMessage));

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
    const assistantMessage = message({
      role: 'assistant',
      usage: {},
      content: [
        toolCall('bash', { command: 'ls' }),
        toolCall('read', {
          path: '/a',
          limit: 5,
        }),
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
    });
    const { entries } = parsePiSession(jsonl(assistantMessage));
    const [entry] = entries;
    const calls = entry?.kind === 'assistant'
      ? entry.blocks
          .flatMap((block) => {
            const pair = block.blockType === 'tool-use' ? [block.call] : [];
            return pair;
          })
      : [];

    const mapped = calls
      .map((call) => {
        return call.name;
      });

    expect(mapped).toEqual([
      'Bash',
      'Read',
      'Glob',
      'Glob',
      'Glob',
      'Edit',
      'edit',
      'todo',
      'wait',
    ]);

    expect(calls[1]?.input).toMatchObject({ limit: 5 });
    expect(calls[2]?.input).toMatchObject({ pattern: 'src/**' });
    expect(calls[3]?.input).toMatchObject({ pattern: '*.ts' });
  });

  test('ties a tool result to its call, with the images it carries', () => {
    const toolResultMessage = message({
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
    });
    const secondMessage = message({ role: 'toolResult' });
    const { entries } = parsePiSession(jsonl(
      toolResultMessage,
      secondMessage,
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
    const userMessage = message({
      role: 'user',
      content: 'Hello',
    }, { id: null });
    const secondMessage = message({
      role: 'user',
      content: '',
    });
    const developerMessage = message({
      role: 'developer',
      content: 'hidden',
    });
    const assistantMessage = message({
      role: 'assistant',
      content: [],
    });
    const thirdMessage = message({}, { message: null });
    const fourthMessage = message({ role: 'user' }, { timestamp: null });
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
      userMessage,
      secondMessage,
      developerMessage,
      assistantMessage,
      thirdMessage,
      fourthMessage,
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
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'pi-sessions-'));

    const user = (content: string, timestamp: string): JsonObject => {
      return message({
        role: 'user',
        content,
      }, { timestamp });
    };

    const oldUser = user('Old', '2026-01-01T00:00:00Z');
    const newUser = user('New', '2026-01-02T00:00:00Z');
    const childUser = user('Child', '2026-01-03T00:00:00Z');
    const assistantMessage = message({
      role: 'assistant',
      content: 'Reply',
    });
    const files = {
      'app/old.jsonl': jsonl(HEADER, oldUser),
      'app/new.jsonl': jsonl(newUser, {
        type: 'compaction',
        summary: 'So far',
      }),
      'app/new/child.jsonl': jsonl(childUser),
      'app/empty.jsonl': jsonl(HEADER),
      'app/notes.md': 'notes',
      'lib/reply.jsonl': jsonl(assistantMessage),
    };

    for (const [name, content] of Object.entries(files)) {
      const path = join(root, name);
      await mkdir(dirname(path), { recursive: true });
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

    const piSessions = (await listPiSessions('ompi', [root], 'lib'));

    expect(piSessions[0]).toMatchObject({
      agent: 'ompi',
      preview: undefined,
    });

    const piProjects = (await listPiProjects('pi', [root]));
    const map = new Map(piProjects
      .map((project) => {
        const pair = [project.id, project.sessionCount] as const;
        return pair;
      }));
    expect(map).toEqual(new Map([['app', 2], ['lib', 1]]));

    const piEntries = await loadPiEntries(join(root, 'app', 'new.jsonl'));
    expect(piEntries).toHaveLength(2);
    const goneJsonlPiEntries = loadPiEntries(join(root, 'gone.jsonl'));
    await expect(goneJsonlPiEntries).resolves.toBeUndefined();
  });

  test('skips a file it cannot read', async () => {
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'pi-locked-'));

    await mkdir(join(root, 'app'));
    await writeFile(join(root, 'app', 'locked.jsonl'), '{}', { mode: 0o000 });

    const piSessions = listPiSessions('pi', [root]);
    await expect(piSessions).resolves.toEqual([]);
  });
});
