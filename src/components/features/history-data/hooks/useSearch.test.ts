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

import { useSearch } from './useSearch';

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
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        const json = JSON.stringify({
          hits: [],
          truncated: false,
        });
        return new Response(json);
      }),
    );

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
    vi.stubGlobal(
      'fetch',
      vi.fn((): Promise<Response> => {
        const response = new Response('{"error":"too broad"}', { status: 400 });
        return Promise.resolve(response);
      }),
    );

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
    let releaseSlow: ((response: Response) => void)
      | undefined;

    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        const raw: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
        const query = isBodyWithQuery(raw) ? raw.query : '';

        if (query === 'slow') {
          return new Promise<Response>((resolve) => {
            releaseSlow = resolve;
          });
        }

        const json = JSON.stringify({
          hits: [],
          truncated: false,
        });
        return new Response(json);
      }),
    );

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
      const staleJson = JSON.stringify({
        hits: [{ stale: true }],
        truncated: false,
      });
      const staleResponse = new Response(staleJson);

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
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        const typeError = new TypeError('network down');
        return Promise.reject(typeError);
      }),
    );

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

    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        const raw: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
        const query = isBodyWithQuery(raw) ? raw.query : '';

        if (query === 'slow') {
          return new Promise<Response>((_, reject) => {
            rejectSlow = reject;
          });
        }

        const json = JSON.stringify({
          hits: [],
          truncated: false,
        });
        return new Response(json);
      }),
    );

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
