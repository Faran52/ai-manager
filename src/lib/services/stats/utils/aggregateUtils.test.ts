import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  aggregateByDay,
  aggregateSession,
  aggregateSince,
  cachedAggregate,
  createAccumulator,
  type DailyAggregates,
  foldAggregate,
} from './aggregateUtils';

import type {
  AssistantTurnEntry,
  HistoryEntry,
  SessionSummary,
  TokenUsage,
} from '../../history/types';

interface Counter {
  readonly calls: () => number;
  readonly compute: () => Promise<DailyAggregates>;
}

const usage = (input: number, output: number, creation = 0, read = 0): TokenUsage => {
  const tokenUsage: TokenUsage = {
    inputTokens: input,
    outputTokens: output,
    cacheCreationTokens: creation,
    cacheReadTokens: read,
  };
  return tokenUsage;
};

const assistant = (overrides: Partial<AssistantTurnEntry> = {}): HistoryEntry => {
  const historyEntry: HistoryEntry = {
    kind: 'assistant',
    uuid: 'a1',
    timestamp: '2026-07-01T09:00:00.000Z',
    sidechain: false,
    model: 'claude-fable-5',
    usage: usage(10, 20),
    blocks: [],
    ...overrides,
  };
  return historyEntry;
};

const user = (timestamp = '2026-07-01T09:00:00.000Z'): HistoryEntry => {
  const historyEntry: HistoryEntry = {
    kind: 'user',
    uuid: 'u1',
    timestamp,
    sidechain: false,
    meta: false,
    text: 'hello',
    outcomes: [],
  };
  return historyEntry;
};

const toolBlock = (name: string): AssistantTurnEntry['blocks'][number] => {
  const value: AssistantTurnEntry['blocks'][number] = {
    blockType: 'tool-use',
    call: {
      id: `t-${name}`,
      name,
      input: {
        kind: 'generic',
        title: name,
        rows: [],
      },
    },
  };
  return value;
};

const session = (overrides: Partial<SessionSummary> = {}): SessionSummary => {
  const sessionSummary: SessionSummary = {
    agent: 'claude',
    actualSessionId: 's1',
    id: 's1',
    filePath: '/sessions/s1.jsonl',
    projectId: 'proj',
    messageCount: 2,
    firstTimestampMs: 1,
    lastTimestampMs: 2,
    modifiedMs: 2,
    sizeBytes: 100,
    ...overrides,
  };
  return sessionSummary;
};

describe('aggregateSession', () => {
  test('counts an assistant turn once across every total it feeds', () => {
    const aggregate = aggregateSession([assistant({
      usage: usage(10, 20, 30, 40),
      costUsd: 0.5,
      blocks: [
        toolBlock('Read'),
        toolBlock('Read'),
        toolBlock('Bash'),
      ],
    })]);

    expect(aggregate.messages).toBe(1);
    expect(aggregate.usageRecorded).toBe(true);
    expect(aggregate.inputTokens).toBe(10);
    expect(aggregate.outputTokens).toBe(20);
    expect(aggregate.cacheCreationTokens).toBe(30);
    expect(aggregate.cacheReadTokens).toBe(40);
    expect(aggregate.billingTokens).toBe(100);

    expect(aggregate.tools).toEqual({
      Bash: 1,
      Read: 2,
    });

    expect(aggregate.pricing).toEqual([{
      model: 'claude-fable-5',
      inputTokens: 80,
      outputTokens: 20,
      costUsd: 0.5,
    }]);
  });

  test('records no usage for a turn that reports none', () => {
    const aggregate = aggregateSession([assistant({ usage: undefined })]);

    expect(aggregate.usageRecorded).toBe(false);
    expect(aggregate.pricing[0]?.inputTokens).toBe(0);
  });

  test('names an unreported model rather than dropping its tokens', () => {
    const aggregate = aggregateSession([assistant({ model: undefined })]);

    expect(aggregate.pricing[0]?.model).toBe('unknown');
  });

  const EXPECTED_DAYS = {
    '2026-07-01': {
      messages: 2,
      tokens: 3,
    },
    '2026-07-02': {
      messages: 1,
      tokens: 7,
    },
  };

  test('counts both sides of the conversation towards the day it happened on', () => {
    const aggregate = aggregateSession([
      user(),
      assistant({ usage: usage(1, 2) }),
      assistant({
        timestamp: '2026-07-02T09:00:00.000Z',
        usage: usage(3, 4),
      }),
    ]);

    expect(aggregate.days).toEqual(EXPECTED_DAYS);
  });

  test('ignores turns without a usable date and entries that are not turns', () => {
    const aggregate = aggregateSession([
      user('nope'),
      {
        kind: 'summary',
        text: 'done',
      },
      {
        kind: 'system',
        uuid: 'sys',
        timestamp: '2026-07-01T09:00:00.000Z',
        sidechain: false,
        text: 'note',
      },
    ]);

    expect(aggregate.days).toEqual({});
    expect(aggregate.messages).toBe(0);
  });
});

describe('foldAggregate', () => {
  test('adds one session into a running report', () => {
    const accumulator = createAccumulator();
    const aggregate = aggregateSession([
      user(),
      assistant({
        usage: usage(10, 20, 30, 40),
        blocks: [toolBlock('Read')],
      }),
    ]);

    foldAggregate(accumulator, aggregate, session({ title: 'Named' }));

    foldAggregate(accumulator, aggregate, session({
      filePath: '/sessions/s2.jsonl',
      id: 's2',
      summary: 'Summarised',
    }));

    expect(accumulator.sessions).toBe(2);
    expect(accumulator.messages).toBe(2);
    expect(accumulator.billingTokens).toBe(200);
    expect(accumulator.usageRecorded).toBe(true);
    const found = accumulator.tools.get('Read');
    expect(found).toBe(2);

    const secondFound = accumulator.days.get('2026-07-01');

    expect(secondFound).toEqual({
      date: '2026-07-01',
      messages: 4,
      tokens: 200,
    });

    expect(accumulator.pricingEntries).toHaveLength(2);

    const mapped = accumulator.perSession
      .map((entry) => {
        return entry.title;
      });
    expect(mapped).toEqual(['Named', 'Summarised']);
  });

  test('falls back to the preview when a session has no better name', () => {
    const accumulator = createAccumulator();

    foldAggregate(accumulator, aggregateSession([]), session({ preview: 'First line' }));

    expect(accumulator.perSession[0]?.title).toBe('First line');
  });

  test('carries the owning project and agent, so a top session can be reopened from outside it', () => {
    const accumulator = createAccumulator();

    foldAggregate(accumulator, aggregateSession([]), session({
      agent: 'codex',
      projectId: 'proj-x',
    }));

    expect(accumulator.perSession[0]?.agent).toBe('codex');
    expect(accumulator.perSession[0]?.projectId).toBe('proj-x');
  });
});

describe('aggregateSince', () => {
  const earlier = assistant({ blocks: [toolBlock('Read')] });
  const later = assistant({
    timestamp: '2026-07-03T09:00:00.000Z',
    blocks: [toolBlock('Read'), toolBlock('Bash')],
  });
  const entries = [earlier, later];
  const daily = aggregateByDay(entries);

  test('adds up to the whole session without a first day', () => {
    const whole = aggregateSince(daily, undefined);

    const direct = aggregateSession(entries);
    expect(whole).toEqual(direct);
  });

  test('counts only the days from the first one on', () => {
    const recent = aggregateSince(daily, '2026-07-02');

    const days = Object.keys(recent.days);
    expect(days).toEqual(['2026-07-03']);

    expect(recent.tools).toEqual({
      Read: 1,
      Bash: 1,
    });

    expect(recent.inputTokens).toBe(10);
    expect(recent.pricing).toHaveLength(1);
  });

  test('includes the first day itself', () => {
    const recent = aggregateSince(daily, '2026-07-03');

    expect(recent.messages).toBe(1);
  });
});

const counter = (): Counter => {
  let computed = 0;

  const secondCounter: Counter = {
    calls: () => {
      return computed;
    },
    compute: async () => {
      computed += 1;

      const secondAggregateSession = aggregateSession([assistant()]);
      return Promise.resolve({ '2026-07-01': secondAggregateSession });
    },
  };
  return secondCounter;
};

describe('cachedAggregate', () => {
  test('reuses the counters of a transcript that has not changed', async () => {
    const { calls, compute } = counter();
    const unchanged = session({ filePath: '/cache/a.jsonl' });

    await cachedAggregate(unchanged, compute);
    await cachedAggregate(unchanged, compute);

    const secondCalls = calls();
    expect(secondCalls).toBe(1);
  });

  test('re-reads a transcript once it has grown', async () => {
    const { calls, compute } = counter();

    await cachedAggregate(session({ filePath: '/cache/b.jsonl' }), compute);

    await cachedAggregate(session({
      filePath: '/cache/b.jsonl',
      modifiedMs: 999,
      sizeBytes: 4_000,
      messageCount: 12,
    }), compute);

    const secondCalls = calls();
    expect(secondCalls).toBe(2);
  });
});
