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

import { useSearch } from './useSearch';

import type { RequestName } from '@lib/apis/messages';

interface BodyWithQuery {
  query: string;
}

const isBodyWithQuery = (value: unknown): value is BodyWithQuery => {
  return typeof value === 'object' && value !== null && 'query' in value;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useSearch', () => {
  test('transitions through loading to ready with the outcome', async () => {
    stubRequests(vi.fn(() => {
      const json = {
        hits: [],
        truncated: false,
      };
      return json;
    }));

    const { result } = renderHook(() => {
      return useSearch();
    });

    expect(result.current.phase).toBe('idle');

    act(() => {
      result.current.run('needle', null);
    });

    expect(result.current.query).toBe('needle');

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });
  });

  test('records failures on the error path', async () => {
    stubRequests(vi.fn((): Promise<object> => {
      const response = failWith('too broad');
      return Promise.resolve(response);
    }));

    const { result } = renderHook(() => {
      return useSearch();
    });

    act(() => {
      result.current.run('a', null);
    });

    await waitFor(() => {
      expect(result.current.error).toBe('too broad');
    });
  });
});

describe('useSearch races', () => {
  test('drops a slow response that resolves after a newer query', async () => {
    let releaseSlow: ((response: object) => void)
      | undefined;

    stubRequests(vi.fn((_name: RequestName, body: object) => {
      const query = isBodyWithQuery(body) ? body.query : '';

      if (query === 'slow') {
        return new Promise<object>((resolve) => {
          releaseSlow = resolve;
        });
      }

      const json = {
        hits: [],
        truncated: false,
      };
      return json;
    }));

    const { result } = renderHook(() => {
      return useSearch();
    });

    act(() => {
      result.current.run('slow', null);
    });

    act(() => {
      result.current.run('fast', null);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });

    await act(async () => {
      const staleJson = {
        hits: [{ stale: true }],
        truncated: false,
      };
      const staleResponse = staleJson;

      releaseSlow?.(staleResponse);

      await Promise.resolve();
    });

    expect(result.current.phase).toBe('ready');

    expect(result.current.outcome).toEqual({
      hits: [],
      truncated: false,
    });
  });

  test('clears a previous error when a new run starts', async () => {
    stubRequests(vi.fn(() => {
      const typeError = new TypeError('network down');
      return Promise.reject(typeError);
    }));

    const { result } = renderHook(() => {
      return useSearch();
    });

    act(() => {
      result.current.run('boom', null);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('error');
    });

    act(() => {
      result.current.run('again', null);
    });

    expect(result.current.error).toBeUndefined();

    await waitFor(() => {
      expect(result.current.phase).toBe('error');
    });
  });
});

describe('useSearch stale errors', () => {
  test('drops a slow failure that rejects after a newer query succeeded', async () => {
    let rejectSlow: ((cause: unknown) => void)
      | undefined;

    stubRequests(vi.fn((_name: RequestName, body: object) => {
      const query = isBodyWithQuery(body) ? body.query : '';

      if (query === 'slow') {
        return new Promise<object>((_, reject) => {
          rejectSlow = reject;
        });
      }

      const json = {
        hits: [],
        truncated: false,
      };
      return json;
    }));

    const { result } = renderHook(() => {
      return useSearch();
    });

    act(() => {
      result.current.run('slow', null);
    });

    act(() => {
      result.current.run('fast', null);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });

    await act(async () => {
      rejectSlow?.(new TypeError('late network death'));
      await Promise.resolve();
    });

    expect(result.current.phase).toBe('ready');
    expect(result.current.error).toBeUndefined();
  });
});
