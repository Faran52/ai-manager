import { renderHook, waitFor } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';

import { useFileHistory } from './useFileHistory';

const payload = {
  history: {
    path: '/repo/a.ts',
    versions: [{
      version: 1,
      savedMs: 1,
      sizeBytes: 2,
    }],
  },
  diff: null,
};

const request = {
  sessionId: 's1',
  path: '/repo/a.ts',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useFileHistory', () => {
  test('loads the versions kept for a file', async () => {
    stubRequests(vi.fn(() => {
      return payload;
    }));

    const { result } = renderHook(() => {
      return useFileHistory(request);
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    expect(result.current.data?.history.versions).toHaveLength(1);
  });

  test('reports a failure to read them', async () => {
    stubRequests(vi.fn(() => {
      return failWith('denied');
    }));

    const { result } = renderHook(() => {
      return useFileHistory(request);
    });

    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });

    expect(result.current.error).toBe('denied');
  });

  test('ignores a response that lands after unmount', () => {
    let resolveFetch = (): void => {
      return undefined;
    };

    stubRequests(vi.fn(() => {
      return new Promise<object>((resolve) => {
        resolveFetch = () => {
          resolve(payload);
        };
      });
    }));

    const { result, unmount } = renderHook(() => {
      return useFileHistory(request);
    });

    unmount();
    resolveFetch();

    expect(result.current.data).toBeUndefined();
  });
});
