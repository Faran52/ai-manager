import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  conversationMessageCount,
  firstUserMessageText,
  pairToolOutcomes,
} from './outcomeUtils';

import type {
  AssistantTurnEntry,
  HistoryEntry,
  ToolOutcome,
} from '../historyService';

const outcome = (toolUseId: string): ToolOutcome => {
  const toolOutcome: ToolOutcome = {
    toolUseId,
    status: 'ok',
    images: [],
  };
  return toolOutcome;
};

const userWith = (...ids: readonly string[]): HistoryEntry => {
  const historyEntry: HistoryEntry = {
    kind: 'user',
    uuid: `u-${ids.join()}`,
    timestamp: 't',
    sidechain: false,
    meta: false,
    text: '',
    outcomes: ids.map(outcome),
  };
  return historyEntry;
};

const assistantWith = (...ids: readonly string[]): AssistantTurnEntry => {
  const assistantTurnEntry: AssistantTurnEntry = {
    kind: 'assistant',
    uuid: `a-${ids.join()}`,
    timestamp: 't',
    sidechain: false,
    blocks: ids
      .map((id) => {
        const entry = {
          blockType: 'tool-use',
          call: {
            id,
            name: 'tool',
            input: {
              kind: 'generic',
              title: 'tool',
              rows: [],
            },
          },
        } as const;
        return entry;
      }),
  };
  return assistantTurnEntry;
};

describe('pairToolOutcomes', () => {
  test('indexes outcomes only when a matching tool call exists', () => {
    const entries = [assistantWith('tu1'), userWith('tu1', 'missing', '')];
    const pairs = pairToolOutcomes(entries);

    const found = pairs.get('tu1');

    expect(found).toEqual({
      toolUseId: 'tu1',
      status: 'ok',
      images: [],
    });

    const present = pairs.has('missing');
    expect(present).toBe(false);
    const secondPresent = pairs.has('');
    expect(secondPresent).toBe(false);
  });
});

describe('conversation semantics', () => {
  test('normalizes counts across source-specific tool envelope shapes', () => {
    const user: HistoryEntry = {
      kind: 'user',
      uuid: 'question',
      timestamp: 't1',
      sidechain: false,
      meta: false,
      text: 'Question',
      outcomes: [],
    };
    const answer: AssistantTurnEntry = {
      kind: 'assistant',
      uuid: 'answer',
      timestamp: 't4',
      sidechain: false,
      blocks: [{
        blockType: 'text',
        text: 'Answer',
      }],
    };
    const splitTools = [
      user,
      assistantWith('call'),
      userWith('call'),
      answer,
    ];
    const combinedTools: HistoryEntry[] = [
      user,
      {
        ...answer,
        uuid: 'combined',
        blocks: [
          ...answer.blocks,
          ...assistantWith('call').blocks,
        ],
      },
      userWith('call'),
    ];
    const plain = [user, answer];

    const mapped = [
      splitTools,
      combinedTools,
      plain,
    ].map(conversationMessageCount);

    expect(mapped).toEqual([
      2,
      2,
      2,
    ]);

    const secondMapped = [
      splitTools,
      combinedTools,
      plain,
    ].map(firstUserMessageText);

    expect(secondMapped).toEqual([
      'Question',
      'Question',
      'Question',
    ]);
  });
});
