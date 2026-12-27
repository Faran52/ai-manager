import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { writeSession } from '@mocks/claudeSessionFixtures';

import { computeProjectStats } from './statsService';

import type { RawHistoryLine } from '../history/utils/claudeRawUtils';

const newDir = async (): Promise<string> => {
  const path = join(tmpdir(), 'stats-');
  return mkdtemp(path);
};

const assistantTurn = (model: string, tokens: number, cost?: number): RawHistoryLine => {
  const rawHistoryLine: RawHistoryLine = {
    type: 'assistant',
    uuid: `a-${String(tokens)}-${String(cost ?? 'missing')}`,
    timestamp: '2026-07-01T09:00:00Z',
    ...(cost == null ? {} : { costUSD: cost }),
    message: {
      role: 'assistant',
      model,
      usage: {
        input_tokens: tokens,
        output_tokens: tokens * 2,
        cache_creation_input_tokens: tokens * 3,
        cache_read_input_tokens: tokens * 4,
      },
      content: [
        {
          type: 'text',
          text: `reply ${String(tokens)}`,
        },
        {
          type: 'tool_use',
          id: `tu-${String(tokens)}`,
          name: 'Bash',
          input: { command: 'ls' },
        },
      ],
    },
  };
  return rawHistoryLine;
};

describe('computeProjectStats', () => {
  test('returns undefined when the project has no sessions', async () => {
    const dir = await newDir();

    const projectStats = computeProjectStats(dir, 'ghost');
    await expect(projectStats).resolves.toBeUndefined();
  });

  const EXPECTED_ACTIVITY = [
    {
      date: '2026-07-01',
      messages: 4,
      tokens: 350,
    },
    {
      date: '2026-07-02',
      messages: 1,
      tokens: 0,
    },
  ];

  const EXPECTED_MODELS = [
    {
      model: 'claude-sonnet-5',
      requests: 2,
      inputTokens: 240,
      outputTokens: 60,
      costUsd: 1.5,
    },
    {
      model: 'gpt-5.5',
      requests: 1,
      inputTokens: 40,
      outputTokens: 10,
    },
  ];

  const EXPECTED_TOTALS = {
    usageRecorded: true,
    sessions: 2,
    messages: 3,
    inputTokens: 35,
    outputTokens: 70,
    cacheCreationTokens: 105,
    cacheReadTokens: 140,
    billingTokens: 350,
    costUsd: 1.5,
  };

  test('aggregates totals, models, tools, activity and top sessions', async () => {
    const dir = await newDir();

    await writeSession(dir, 'proj', 'big.jsonl', [
      assistantTurn('claude-sonnet-5', 10, 0.5),
      assistantTurn('claude-sonnet-5', 20),
      {
        type: 'user',
        uuid: 'u1',
        timestamp: '2026-07-01T08:59:00Z',
        message: {
          role: 'user',
          content: 'q',
        },
      },
    ]);

    await writeSession(dir, 'proj', 'small.jsonl', [
      assistantTurn('gpt-5.5', 5),
      {
        type: 'user',
        uuid: 'u2',
        timestamp: '2026-07-02T10:00:00Z',
        message: {
          role: 'user',
          content: 'q',
        },
      },
    ]);

    const stats = await computeProjectStats(dir, 'proj');

    expect(stats?.totals).toMatchObject(EXPECTED_TOTALS);
    expect(stats?.models).toEqual(EXPECTED_MODELS);

    expect(stats?.tools).toEqual([{
      tool: 'Bash',
      count: 3,
    }]);

    expect(stats?.activity).toEqual(EXPECTED_ACTIVITY);

    const mapped = stats?.topSessions
      .map((session) => {
        return session.sessionId;
      });
    expect(mapped).toEqual(['big', 'small']);

    expect(stats?.topSessions[0]).toMatchObject({
      messages: 2,
      title: 'q',
    });
  });

  test('reports zero token totals for a conversation without assistant turns', async () => {
    const dir = await newDir();

    await writeSession(dir, 'quiet', 'only-user.jsonl', [
      {
        type: 'user',
        uuid: 'u1',
        timestamp: '2026-07-03T00:00:00Z',
        message: {
          role: 'user',
          content: 'hello?',
        },
      },
    ]);

    const stats = await computeProjectStats(dir, 'quiet');

    expect(stats?.totals).toMatchObject({
      sessions: 1,
      messages: 0,
      inputTokens: 0,
      billingTokens: 0,
    });

    expect(stats?.activity).toEqual([{
      date: '2026-07-03',
      messages: 1,
      tokens: 0,
    }]);

    expect(stats?.models).toEqual([]);
    expect(stats?.tools).toEqual([]);
  });

  test('uses the session summary as the ranking title fallback', async () => {
    const dir = await newDir();

    await writeSession(dir, 'titled', 't.jsonl', [
      {
        type: 'summary',
        summary: 'A recap line',
      },
      assistantTurn('m', 1),
    ]);

    const stats = await computeProjectStats(dir, 'titled');

    expect(stats?.topSessions[0]?.title).toBe('A recap line');
  });
});

describe('Codex project statistics', () => {
  test('loads agent-aware sessions', async () => {
    const tempDir = tmpdir();
    const dir = await mkdtemp(join(tempDir, 'stats-codex-'));

    await mkdir(join(dir, 'sessions'), { recursive: true });

    const path = [
      JSON.stringify({
        type: 'session_meta',
        timestamp: '2026-01-01T00:00:00Z',
        payload: {
          id: 's',
          cwd: '/repo',
        },
      }),
      JSON.stringify({
        type: 'response_item',
        timestamp: '2026-01-01T00:00:00Z',
        payload: {
          type: 'message',
          role: 'assistant',
          content: [{ text: 'Done' }],
        },
      }),
    ].join('\n');
    await writeFile(join(dir, 'sessions', 'rollout-s.jsonl'), path);

    const secondPath = [
      JSON.stringify({
        type: 'session_meta',
        timestamp: '2026-01-01T00:00:00Z',
        payload: {
          id: 'long',
          cwd: '/repo',
        },
      }),
      JSON.stringify({
        type: 'response_item',
        timestamp: '2026-01-01T00:00:00Z',
        payload: {
          type: 'message',
          role: 'assistant',
          content: [{ text: 'First' }],
        },
      }),
      JSON.stringify({
        type: 'response_item',
        timestamp: '2026-01-01T00:01:00Z',
        payload: {
          type: 'message',
          role: 'assistant',
          content: [{ text: 'Second' }],
        },
      }),
    ].join('\n');
    await writeFile(join(dir, 'sessions', 'rollout-long.jsonl'), secondPath);

    const stats = await computeProjectStats(dir, '/repo', 'codex');

    expect(stats?.totals).toMatchObject({
      sessions: 2,
      usageRecorded: false,
    });

    expect(stats?.topSessions[0]).toMatchObject({
      messages: 2,
    });

    const endsWith = stats?.topSessions[0]?.filePath.endsWith('rollout-long.jsonl');
    expect(endsWith).toBe(true);
  });
});

describe('stats edge inputs', () => {
  test('handles turns without timestamps, models or usage', async () => {
    const dir = await newDir();

    await writeSession(dir, 'edge', 'e.jsonl', [
      {
        type: 'assistant',
        uuid: 'a1',
        message: {
          role: 'assistant',
          content: [],
        },
      },
      assistantTurn('m2', 1),
    ]);

    const stats = await computeProjectStats(dir, 'edge');

    const sorted = stats?.models
      .map((model) => {
        return model.model;
      })
      .sort();
    expect(sorted).toEqual(['m2', 'unknown']);

    const every = stats?.activity
      .every((day) => {
        return day.date.length === 10;
      });
    expect(every).toBe(true);
  });
});

describe('tool comparator', () => {
  const EXPECTED_TOOLS = [
    {
      tool: 'Read',
      count: 2,
    },
    {
      tool: 'Bash',
      count: 1,
    },
  ];

  test('orders multiple tools by descending count', async () => {
    const dir = await newDir();

    await writeSession(dir, 'multi', 'm.jsonl', [
      {
        type: 'assistant',
        uuid: 'a1',
        timestamp: 't',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 't1',
              name: 'Bash',
              input: {},
            },
            {
              type: 'tool_use',
              id: 't2',
              name: 'Read',
              input: {},
            },
            {
              type: 'tool_use',
              id: 't3',
              name: 'Read',
              input: {},
            },
          ],
        },
      },
    ]);

    const stats = await computeProjectStats(dir, 'multi');

    expect(stats?.tools).toEqual(EXPECTED_TOOLS);
  });
});

describe('stats usage defaults', () => {
  test('counts assistant turns without usage as zero-token turns on a counted day', async () => {
    const dir = await newDir();

    await writeSession(dir, 'nousage', 'n.jsonl', [
      {
        type: 'user',
        uuid: 'u0',
        timestamp: '2026-08-08T00:00:00Z',
        message: {
          role: 'user',
          content: 'go',
        },
      },
      {
        type: 'assistant',
        uuid: 'a9',
        timestamp: '2026-08-08T01:00:00Z',
        message: {
          role: 'assistant',
          content: [],
        },
      },
    ]);

    const stats = await computeProjectStats(dir, 'nousage');

    expect(stats?.totals.messages).toBe(1);

    expect(stats?.activity).toEqual([{
      date: '2026-08-08',
      messages: 2,
      tokens: 0,
    }]);
  });
});

describe('statistics of an agent without a token split', () => {
  test('loads copilot journals for stats', async () => {
    const copilotRoot = await newDir();
    const sessions = join(copilotRoot, 'hash-1', 'chatSessions');

    await mkdir(sessions, { recursive: true });

    await writeFile(join(sessions, 'chat.jsonl'), JSON.stringify({
      kind: 0,
      v: {
        sessionId: 'stats-session',
        requests: [{
          requestId: 'r0',
          timestamp: Date.parse('2026-07-01T09:00:00Z'),
          modelId: 'copilot/kimi-k3',
          promptTokens: 10,
          completionTokens: 20,
          message: { text: 'Prompt' },
          response: [{ value: 'Reply' }],
        }],
      },
    }), 'utf8');

    const copilotStats = await computeProjectStats(copilotRoot, 'unknown', 'copilot');

    expect(copilotStats?.totals).toMatchObject({
      sessions: 1,
      billingTokens: 30,
    });
  });
});
