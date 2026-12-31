import { expect, test } from 'vitest';

import { deletionBatchesOf } from './deletionBatchUtils';

import type { AgentId } from '@config/agents';
import type { SessionSummary } from '@services/history/historyService';

const chat = (agent: AgentId, id: string): SessionSummary => {
  const session: SessionSummary = {
    agent,
    actualSessionId: id,
    id,
    filePath: `/r/${id}.jsonl`,
    projectId: 'p',
    messageCount: 1,
    firstTimestampMs: 0,
    lastTimestampMs: 0,
    modifiedMs: 0,
    sizeBytes: 1,
  };
  return session;
};

test('keeps the chats of an agent that links them together, and sends every other one alone', () => {
  const batches = deletionBatchesOf([
    chat('claude', 'a'),
    chat('codex', 'b'),
    chat('cursor', 'c'),
    chat('claude', 'd'),
    chat('codex', 'e'),
  ]);

  const ids = batches
    .map((batch) => {
      return batch
        .map((session) => {
          return session.id;
        });
    });

  expect(ids).toEqual([
    ['b', 'e'],
    ['c'],
    ['a'],
    ['d'],
  ]);
});
