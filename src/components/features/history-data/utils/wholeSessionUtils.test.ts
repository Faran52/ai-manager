import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { stubRequests } from '@mocks/desktopBindings';

import { readWholeSession } from './wholeSessionUtils';

const chat = {
  agent: 'claude' as const,
  filePath: '/f.jsonl',
};

const stubPages = (pages: number, step: number): ReturnType<typeof vi.fn> => {
  let calls = 0;
  const answer = vi.fn(() => {
    calls += 1;

    const page = {
      entries: [{
        kind: 'summary',
        text: String(calls),
      }],
      total: pages,
      messageCount: pages,
      hasMore: calls < pages,
      nextOffset: calls * step,
    };
    return page;
  });
  stubRequests(answer);
  return answer;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

test('reads a long chat to its end, however many pages it takes', async () => {
  stubPages(45, 400);

  const entries = await readWholeSession(chat);

  expect(entries).toHaveLength(45);
});

test('stops at a page that does not move on', async () => {
  const answer = stubPages(1000, 0);

  await readWholeSession(chat);

  expect(answer).toHaveBeenCalledTimes(1);
});
