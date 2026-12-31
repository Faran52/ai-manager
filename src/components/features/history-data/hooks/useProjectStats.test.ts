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

import { useProjectStats } from './useProjectStats';

import type { ProjectSummary } from '@services/history/historyService';
import type { ProjectStats } from '@services/stats/statsService';

const PROJECT: ProjectSummary = {
  agent: 'claude',
  id: 'p',
  name: 'Project',
  sessionCount: 1,
  messageCount: 2,
  lastActivityMs: 1,
};

const stats: ProjectStats = {
  projectId: 'p',
  today: '2026-12-31',
  totals: {
    usageRecorded: true,
    sessions: 1,
    messages: 2,
    inputTokens: 3,
    outputTokens: 4,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    billingTokens: 7,
    costUsd: 0,
  },
  models: [],
  tools: [],
  activity: [],
  topSessions: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useProjectStats', () => {
  test('skips fetching without a project', async () => {
    const fetchSpy = vi.fn();
    stubRequests(fetchSpy);

    const { result } = renderHook(() => {
      return useProjectStats(null);
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    expect(result.current.data).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('loads and reloads stats for a project', async () => {
    stubRequests(vi.fn(() => {
      const json = { stats };
      return json;
    }));

    const { result } = renderHook(() => {
      return useProjectStats(PROJECT);
    });

    await waitFor(() => {
      expect(result.current.data?.totals.messages).toBe(2);
    });
  });
});

describe('useProjectStats reload and errors', () => {
  test('asks again when the period changes', async () => {
    const request = vi.fn(() => {
      const json = { stats };
      return json;
    });
    stubRequests(request);
    const { result } = renderHook(() => {
      return useProjectStats(PROJECT);
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    const first = JSON.stringify(request.mock.lastCall);
    expect(first).toContain('30');

    act(() => {
      result.current.setRange('all');
    });

    // Old figures never stand under the new period.
    expect(result.current.data).toBeUndefined();

    await waitFor(() => {
      expect(request).toHaveBeenCalledTimes(2);
    });

    const second = JSON.stringify(request.mock.lastCall);
    expect(second).not.toContain('30');
  });

  test('reports failures and supports reload', async () => {
    const fetchMock = vi.fn((): Promise<object> => {
      const response = failWith('stats down');
      return Promise.resolve(response);
    });

    stubRequests(fetchMock);
    const { result } = renderHook(() => {
      return useProjectStats(PROJECT);
    });

    await waitFor(() => {
      expect(result.current.error).toBe('stats down');
    });

    fetchMock
      .mockImplementation((): Promise<object> => {
        const response = { stats };
        return Promise.resolve(response);
      });

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });
});

describe('useProjectStats unmount safety', () => {
  test('ignores resolutions after unmount', () => {
    let resolveFetch!: (value: object) => void;

    stubRequests(vi.fn(() => {
      return new Promise<object>((resolve) => {
        resolveFetch = resolve;
      });
    }));

    const { result, unmount } = renderHook(() => {
      return useProjectStats(PROJECT);
    });

    expect(result.current.data).toBeUndefined();

    unmount();
    resolveFetch({ stats: null });

    expect(result.current.data).toBeUndefined();
  });
});
