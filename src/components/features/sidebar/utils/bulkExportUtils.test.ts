import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { exportSessions } from './bulkExportUtils';

import type { SessionSummary } from '@services/history/historyService';

const NOW = Date.parse('2026-08-29T12:00:00Z');

afterEach(() => {
  vi.unstubAllGlobals();
});

const session = (id: string, title?: string): SessionSummary => {
  const sessionSummary: SessionSummary = {
    agent: 'claude',
    actualSessionId: id,
    id,
    filePath: `/sessions/${id}.jsonl`,
    projectId: 'p',
    title,
    messageCount: 1,
    firstTimestampMs: NOW,
    lastTimestampMs: NOW,
    modifiedMs: NOW,
    sizeBytes: 10,
  };
  return sessionSummary;
};

const page = (text: string, hasMore: boolean, nextOffset: number): object => {
  const value: object = {
    entries: [{
      kind: 'user',
      uuid: text,
      timestamp: '2026-08-29T10:00:00Z',
      sidechain: false,
      meta: false,
      text,
      outcomes: [],
    }],
    total: 1,
    messageCount: 1,
    hasMore,
    nextOffset,
  };
  return value;
};

describe('exportSessions', () => {
  test('writes one document per session, separated', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      const theQuestionPage = page('the question', false, 1);
      return Response.json(theQuestionPage);
    }));

    const result = await exportSessions([session('a', 'First'), session('b', 'Second')], 'webapp', NOW);

    expect(result.failed).toBe(0);
    expect(result.markdown).toContain('First');
    expect(result.markdown).toContain('Second');
    expect(result.markdown).toContain('---');
  });

  test('walks every page of a long transcript', async () => {
    let calls = 0;

    vi.stubGlobal('fetch', vi.fn(() => {
      calls += 1;

      const secondPage = page(`chunk ${String(calls)}`, calls < 3, calls);
      return Response.json(secondPage);
    }));

    const result = await exportSessions([session('a')], 'webapp', NOW);

    expect(calls).toBe(3);
    expect(result.markdown).toContain('chunk 1');
    expect(result.markdown).toContain('chunk 3');
  });

  test('stops walking a session that never reports an end', async () => {
    let calls = 0;

    vi.stubGlobal('fetch', vi.fn(() => {
      calls += 1;

      const endlessPage = page('endless', true, calls);
      return Response.json(endlessPage);
    }));

    await exportSessions([session('a')], 'webapp', NOW);

    expect(calls).toBe(20);
  });

  test('counts a session it could not read rather than losing the rest', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      const value = url.endsWith('/messages')
        ? new Response('{"error":"gone"}', { status: 500 })
        : Response.json(page('q', false, 1));
      return value;
    }));

    const result = await exportSessions([session('a')], 'webapp', NOW);

    expect(result.failed).toBe(1);
    expect(result.markdown).toBe('');
  });

  test('falls back through the titles a session might carry', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      const qPage = page('q', false, 1);
      return Response.json(qPage);
    }));

    const bare = {
      ...session('fallback-id'),
      title: undefined,
      summary: undefined,
      preview: undefined,
    };
    const result = await exportSessions([bare], 'webapp', NOW);

    expect(result.markdown).toContain('fallback-id');
  });

  test('produces nothing for an empty selection', async () => {
    const secondExportSessions = await exportSessions([], 'webapp', NOW);

    expect(secondExportSessions).toEqual({
      markdown: '',
      failed: 0,
    });
  });
});
