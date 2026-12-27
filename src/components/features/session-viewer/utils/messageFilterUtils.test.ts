import {
  blockIsVisible,
  countVisibleEntries,
  decodeMessageFilters,
  defaultMessageFilters,
  encodeMessageFilters,
  entryIsVisible,
  hasActiveMessageFilters,
  toggleMessageFilter,
  visibleAssistantBlocks,
} from './messageFilterUtils';

import type { AssistantBlock, HistoryEntry } from '@services/history/historyService';

const entries: readonly HistoryEntry[] = [
  {
    kind: 'user',
    uuid: 'u1',
    timestamp: 't1',
    sidechain: false,
    meta: false,
    text: 'question',
    outcomes: [],
  },
  {
    kind: 'user',
    uuid: 'u2',
    timestamp: 't2',
    sidechain: false,
    meta: false,
    text: '',
    command: '/review',
    outcomes: [],
  },
  {
    kind: 'user',
    uuid: 'u3',
    timestamp: 't3',
    sidechain: false,
    meta: false,
    text: '',
    outcomes: [{
      toolUseId: 'tool',
      status: 'ok',
      images: [],
    }],
  },
  {
    kind: 'assistant',
    uuid: 'a1',
    timestamp: 't4',
    sidechain: false,
    blocks: [
      {
        blockType: 'text',
        text: 'answer',
      },
      {
        blockType: 'thinking',
        thinking: 'reason',
      },
      { blockType: 'redacted' },
      {
        blockType: 'tool-use',
        call: {
          id: 'tool',
          name: 'Read',
          input: {
            kind: 'generic',
            title: 'Read',
            rows: [],
          },
        },
      },
    ],
  },
  {
    kind: 'system',
    uuid: 's1',
    timestamp: 't5',
    sidechain: false,
    text: 'notice',
  },
  {
    kind: 'summary',
    text: 'summary',
  },
];

describe('message filters', () => {
  test('covers every role and content category', () => {
    const defaults = defaultMessageFilters();
    const userText = entries.at(0);
    const userCommand = entries.at(1);
    const userTool = entries.at(2);
    const assistant = entries.at(3);

    if (userText == null || userCommand == null || userTool == null || assistant == null) {
      throw new Error('filter fixtures missing');
    }

    const visibleEntries = countVisibleEntries(entries, defaults);
    expect(visibleEntries).toBe(5);

    expect(assistant.kind === 'assistant' && assistant.blocks
      .every((block) => {
        return blockIsVisible(block, defaults);
      })).toBe(true);

    const noHuman = toggleMessageFilter(defaults, 'human');
    const noAi = toggleMessageFilter(defaults, 'ai');
    const noText = toggleMessageFilter(defaults, 'text');
    const noThinking = toggleMessageFilter(defaults, 'thinking');
    const noTools = toggleMessageFilter(defaults, 'tools');
    const noCommands = toggleMessageFilter(defaults, 'commands');

    const activeMessageFilters = hasActiveMessageFilters(defaults);
    expect(activeMessageFilters).toBe(false);
    const secondActiveMessageFilters = hasActiveMessageFilters(noHuman);
    expect(secondActiveMessageFilters).toBe(true);
    const secondVisibleEntries = countVisibleEntries(entries, noHuman);
    expect(secondVisibleEntries).toBe(3);
    const secondEntryIsVisible = entryIsVisible(assistant, noAi);
    expect(secondEntryIsVisible).toBe(false);
    const thirdEntryIsVisible = entryIsVisible(userText, noText);
    expect(thirdEntryIsVisible).toBe(false);
    const fourthEntryIsVisible = entryIsVisible(userCommand, noCommands);
    expect(fourthEntryIsVisible).toBe(false);
    const fifthEntryIsVisible = entryIsVisible(userTool, noTools);
    expect(fifthEntryIsVisible).toBe(false);

    expect(assistant.kind === 'assistant' && assistant.blocks
      .map((block) => {
        return blockIsVisible(block, noThinking);
      })).toEqual([
      true,
      false,
      false,
      true,
    ]);
  });
});

test('splits a turn into the blocks a filter keeps and the count it drops', () => {
  const blocks: readonly AssistantBlock[] = [
    {
      blockType: 'text',
      text: 'shown',
    },
    {
      blockType: 'thinking',
      thinking: 'hidden',
    },
    {
      blockType: 'tool-use',
      call: {
        id: 'c1',
        name: 'Bash',
        input: {
          kind: 'bash',
          command: 'ls',
        },
      },
    },
  ];
  const noThinking = toggleMessageFilter(defaultMessageFilters(), 'thinking');
  const result = visibleAssistantBlocks(blocks, noThinking);

  expect(result.blocks).toHaveLength(2);
  expect(result.hiddenCount).toBe(1);
  const secondDefaultMessageFilters = defaultMessageFilters();
  expect(visibleAssistantBlocks(blocks, secondDefaultMessageFilters).hiddenCount).toBe(0);
});

test('round-trips filters through storage and rejects damaged values', () => {
  const secondDefaultMessageFilters = defaultMessageFilters();
  const filters = toggleMessageFilter(toggleMessageFilter(secondDefaultMessageFilters, 'human'), 'thinking');
  const encoded = encodeMessageFilters(filters);

  expect(encoded).toBe('011011');
  const messageFilters = decodeMessageFilters(encoded);
  expect(messageFilters).toEqual(filters);
  const secondMessageFilters = decodeMessageFilters('111111');
  expect(secondMessageFilters).toEqual(defaultMessageFilters());

  const items = [
    null,
    '',
    '11111',
    '1111111',
    '11111x',
  ];

  for (const damaged of items) {
    const thirdMessageFilters = decodeMessageFilters(damaged);
    expect(thirdMessageFilters).toEqual(defaultMessageFilters());
  }
});
