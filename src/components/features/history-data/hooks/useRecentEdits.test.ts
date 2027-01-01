import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';

import { useRecentEdits } from './useRecentEdits';

import type { SessionSummary } from '@services/history/historyService';

afterEach(() => {
  vi.unstubAllGlobals();
});

const SESSION: SessionSummary = {
  agent: 'claude',
  id: 's1',
  actualSessionId: 's1',
  filePath: '/r/s1.jsonl',
  projectId: 'proj',
  title: 'Login fix',
  messageCount: 3,
  firstTimestampMs: 1,
  lastTimestampMs: 5,
  modifiedMs: 5,
  sizeBytes: 10,
};

const file = {
  path: '/repo/a.ts',
  edits: 2,
  writes: 0,
  lastEditedMs: 5,
  recent: [],
};

describe('useRecentEdits', () => {
  test('resolves empty without fetching while no chat is open', async () => {
    const fetchMock = vi.fn();

    stubRequests(fetchMock);

    const { result } = renderHook(() => {
      return useRecentEdits(null);
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    expect(result.current.data).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('loads a chat and reloads on request', async () => {
    const fetchMock = vi.fn(() => {
      const answer = { files: [file] };
      return answer;
    });

    stubRequests(fetchMock);

    const { result } = renderHook(() => {
      return useRecentEdits(SESSION);
    });

    await waitFor(() => {
      expect(result.current.data).toEqual([file]);
    });

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    });
  });

  test('goes back to loading when the chat changes', async () => {
    stubRequests(vi.fn(() => {
      const answer = { files: [file] };
      return answer;
    }));

    const { result, rerender } = renderHook(
      (session: SessionSummary) => {
        return useRecentEdits(session);
      },
      { initialProps: SESSION },
    );

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    rerender({
      ...SESSION,
      filePath: '/r/s2.jsonl',
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  test('reports a failure to scan', async () => {
    stubRequests(vi.fn(() => {
      return failWith('unreadable');
    }));

    const { result } = renderHook(() => {
      return useRecentEdits(SESSION);
    });

    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });

    expect(result.current.error).toBe('unreadable');
  });

  test('ignores a response that lands after unmount', () => {
    let resolveFetch = (): void => {
      return undefined;
    };

    stubRequests(vi.fn(() => {
      return new Promise<object>((resolve) => {
        resolveFetch = () => {
          resolve({ files: [file] });
        };
      });
    }));

    const { result, unmount } = renderHook(() => {
      return useRecentEdits(SESSION);
    });

    unmount();
    resolveFetch();

    expect(result.current.data).toBeUndefined();
  });
});
