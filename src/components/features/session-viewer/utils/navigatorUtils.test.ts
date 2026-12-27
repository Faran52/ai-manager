import { expect, test } from 'vitest';

import { previewOf } from './navigatorUtils';

import type { HistoryEntry, UserTurnEntry } from '@services/history/historyService';

const user = (overrides: Partial<UserTurnEntry>): HistoryEntry => {
  const historyEntry: HistoryEntry = {
    kind: 'user',
    uuid: 'u',
    timestamp: '2026-05-05T10:00:00Z',
    sidechain: false,
    meta: false,
    text: '',
    outcomes: [],
    ...overrides,
  };
  return historyEntry;
};

test('previews a user turn by its text, then its command, then its injected context', () => {
  const preview = previewOf(user({ text: '  the   question  ' }));
  expect(preview).toBe('the question');
  const reviewPreview = previewOf(user({ command: '/review' }));
  expect(reviewPreview).toBe('/review');
  const injectedContextPreview = previewOf(user({ injectedText: 'injected context' }));
  expect(injectedContextPreview).toBe('injected context');
  const secondPreview = previewOf(user({}));
  expect(secondPreview).toBe('');
});

test('previews an assistant turn by its first text or the tool it called', () => {
  const preview = previewOf({
    kind: 'assistant',
    uuid: 'a1',
    timestamp: 't',
    sidechain: false,
    blocks: [{
      blockType: 'text',
      text: 'the  answer',
    }],
  });
  expect(preview).toBe('the answer');

  const assistantPreview = previewOf({
    kind: 'assistant',
    uuid: 'a2',
    timestamp: 't',
    sidechain: false,
    blocks: [{
      blockType: 'tool-use',
      call: {
        id: 't1',
        name: 'Bash',
        input: {
          kind: 'bash',
          command: 'ls',
        },
      },
    }],
  });
  expect(assistantPreview).toBe('Bash');

  const secondPreview = previewOf({
    kind: 'assistant',
    uuid: 'a3',
    timestamp: 't',
    sidechain: false,
    blocks: [{ blockType: 'redacted' }],
  });
  expect(secondPreview).toBe('');
});

test('previews system notices and summaries by their text', () => {
  const preview = previewOf({
    kind: 'system',
    uuid: 's',
    timestamp: 't',
    sidechain: false,
    text: 'hook\nran',
  });
  expect(preview).toBe('hook ran');

  const summaryPreview = previewOf({
    kind: 'summary',
    text: 'the recap',
  });
  expect(summaryPreview).toBe('the recap');
});
