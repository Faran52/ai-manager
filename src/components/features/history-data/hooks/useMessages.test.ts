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

import { emitChange } from '@mocks/eventSource';

import { useMessages } from './useMessages';

import type { HistoryEntry } from '@services/history/historyService';
import type { SessionPage } from '@services/session/sessionService';

interface HookProps {
  readonly include: boolean;
}

interface WatchProps {
  readonly filePath: string | null;
  readonly modifiedMs: number;
}

const offsetFrom = (body: BodyInit | null | undefined): number => {
  if (typeof body !== 'string') {
    throw new Error('request offset missing');
  }

  const parsed: unknown = JSON.parse(body);

  if (typeof parsed !== 'object' || parsed == null || !('offset' in parsed) || typeof parsed.offset !== 'number') {
    throw new Error('request offset missing');
  }

  return parsed.offset;
};

let page: (offset: number) => SessionPage;

const entry = (text: string): HistoryEntry => {
  const historyEntry: HistoryEntry = {
    kind: 'user',
    uuid: text,
    timestamp: 't',
    sidechain: false,
    meta: false,
    text,
    outcomes: [],
  };
  return historyEntry;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

let fetchCalls = (): number => {
  return 0;
};

const stubFetch = (): void => {
  let calls = 0;

  fetchCalls = () => {
    return calls;
  };

  vi.stubGlobal(
    'fetch',
    vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      const payload = page(offsetFrom(init?.body));

      const json = JSON.stringify(payload);
      return new Response(json);
    }),
  );
};

describe('useMessages', () => {
  test('stays empty and ready without a file', async () => {
    const { result } = renderHook(() => {
      return useMessages(null, 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });

    expect(result.current.entries).toEqual([]);
  });

  test('loads the first page then appends on loadMore', async () => {
    stubFetch();

    page = (offset) => {
      const value = offset === 0
        ? {
            entries: [entry('one')],
            total: 3,
            messageCount: 3,
            hasMore: true,
            nextOffset: 1,
          }
        : {
            entries: [entry('two'), entry('three')],
            total: 3,
            messageCount: 3,
            hasMore: false,
            nextOffset: 3,
          };
      return value;
    };

    const { result } = renderHook(() => {
      return useMessages('/f.jsonl', 'claude', false);
    });

    await waitFor(() => {
      const mapped = result.current.entries
        .map((e) => {
          return e.kind === 'user' ? e.text : '';
        });
      expect(mapped).toEqual(['one']);
    });

    expect(result.current.hasMore).toBe(true);

    act(() => {
      result.current.loadMore();
    });

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(3);
    });

    expect(result.current.messageCount).toBe(3);
    expect(result.current.hasMore).toBe(false);
  });

  test('refetches from scratch when the sidechain filter flips', async () => {
    stubFetch();

    page = (offset) => {
      const value = offset === 0
        ? {
            entries: [entry('main'), entry('side')],
            total: 2,
            messageCount: 2,
            hasMore: false,
            nextOffset: 2,
          }
        : {
            entries: [],
            total: 0,
            messageCount: 0,
            hasMore: false,
            nextOffset: 0,
          };
      return value;
    };

    const { result, rerender } = renderHook(
      (props: HookProps) => {
        return useMessages('/f.jsonl', 'claude', props.include);
      },
      { initialProps: { include: true } },
    );

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(2);
    });

    rerender({ include: false });

    await waitFor(() => {
      const calls = fetchCalls();
      expect(calls).toBeGreaterThanOrEqual(2);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });
  });

  test('reports load failures', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return new Response('{"error":"gone"}', { status: 404 });
    }));

    const { result } = renderHook(() => {
      return useMessages('/missing.jsonl', 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('error');
    });

    expect(result.current.error).toBe('gone');
  });
});

describe('useMessages guards', () => {
  test('ignores resolutions after unmount', () => {
    let resolveFetch!: (value: Response) => void;

    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        return new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        });
      }),
    );

    const { result, unmount } = renderHook(() => {
      return useMessages('/f.jsonl', 'claude', false);
    });

    unmount();
    const parsed: unknown = JSON.parse('{"entries":[],"total":0,"hasMore":false,"nextOffset":0}');
    resolveFetch(Response.json(parsed));

    expect(result.current.entries).toEqual([]);
  });

  test('loadMore is a no-op when nothing remains', async () => {
    const fetchMock = vi.fn(() => {
      return Response.json({
        entries: [entry('only')],
        total: 1,
        hasMore: false,
        nextOffset: 1,
      });
    },
    );

    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => {
      return useMessages('/f.jsonl', 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(1);
    });

    act(() => {
      result.current.loadMore();
    });

    expect(fetchMock.mock.calls).toHaveLength(1);
  });
});

describe('useMessages live refresh', () => {
  test('reloads every loaded page when the source file changes', async () => {
    stubFetch();

    page = (offset) => {
      const value = offset === 0
        ? {
            entries: [entry('one')],
            total: 1,
            messageCount: 1,
            hasMore: false,
            nextOffset: 1,
          }
        : {
            entries: [],
            total: 0,
            messageCount: 0,
            hasMore: false,
            nextOffset: 0,
          };
      return value;
    };

    const { result, rerender } = renderHook(
      (props: WatchProps) => {
        return useMessages(props.filePath, 'claude', false, props.modifiedMs);
      },
      {
        initialProps: {
          filePath: '/f.jsonl',
          modifiedMs: 1,
        },
      },
    );

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(1);
    });

    page = () => {
      const value = {
        entries: [entry('one'), entry('two')],
        total: 2,
        messageCount: 2,
        hasMore: false,
        nextOffset: 2,
      };
      return value;
    };

    rerender({
      filePath: '/f.jsonl',
      modifiedMs: 2,
    });

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(2);
    });

    expect(result.current.syncing).toBe(false);
    expect(result.current.phase).toBe('ready');
  });

  test('keeps the visible feed when a refresh fails', async () => {
    stubFetch();

    page = () => {
      const value = {
        entries: [entry('one')],
        total: 1,
        messageCount: 1,
        hasMore: true,
        nextOffset: 1,
      };
      return value;
    };

    const { result, rerender } = renderHook(
      (props: WatchProps) => {
        return useMessages(props.filePath, 'claude', false, props.modifiedMs);
      },
      {
        initialProps: {
          filePath: '/f.jsonl',
          modifiedMs: 1,
        },
      },
    );

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(1);
    });

    vi.stubGlobal('fetch', vi.fn(() => {
      return new Response('{"error":"gone"}', { status: 500 });
    }));

    rerender({
      filePath: '/f.jsonl',
      modifiedMs: 2,
    });

    await waitFor(() => {
      expect(result.current.syncing).toBe(false);
    });

    expect(result.current.entries).toHaveLength(1);
    expect(result.current.error).toBeUndefined();
  });

  test('ignores a source change with no file to reload', async () => {
    const fetchMock = vi.fn(() => {
      return Response.json({
        entries: [],
        total: 0,
        messageCount: 0,
        hasMore: false,
        nextOffset: 0,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender } = renderHook(
      (props: WatchProps) => {
        return useMessages(props.filePath, 'claude', false, props.modifiedMs);
      },
      {
        initialProps: {
          filePath: null,
          modifiedMs: 1,
        },
      },
    );

    rerender({
      filePath: null,
      modifiedMs: 2,
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });

    expect(fetchMock.mock.calls).toHaveLength(0);
  });

  test('lets the first load win over a source change that arrives with it', async () => {
    stubFetch();

    page = () => {
      const value = {
        entries: [entry('one')],
        total: 1,
        messageCount: 1,
        hasMore: false,
        nextOffset: 1,
      };
      return value;
    };

    const { result, rerender } = renderHook(
      (props: WatchProps) => {
        return useMessages(props.filePath, 'claude', false, props.modifiedMs);
      },
      {
        initialProps: {
          filePath: '/f.jsonl',
          modifiedMs: 1,
        },
      },
    );

    rerender({
      filePath: '/f.jsonl',
      modifiedMs: 2,
    });

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(1);
    });

    const calls = fetchCalls();
    expect(calls).toBe(1);
  });

  test('refetches the tail when the open conversation grows on disk', async () => {
    page = () => {
      const value = {
        entries: [entry('a')],
        total: 1,
        messageCount: 1,
        hasMore: false,
        nextOffset: 1,
      };
      return value;
    };

    stubFetch();

    const { result } = renderHook(() => {
      return useMessages('/f.jsonl', 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });

    const before = fetchCalls();

    await act(async () => {
      emitChange();
      await Promise.resolve();
    });

    await waitFor(() => {
      const calls = fetchCalls();
      expect(calls).toBeGreaterThan(before);
    });
  });

  test('watches nothing when no conversation is open', async () => {
    stubFetch();

    const { result } = renderHook(() => {
      return useMessages(null, 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });

    await act(async () => {
      emitChange();
      await Promise.resolve();
    });

    const calls = fetchCalls();
    expect(calls).toBe(0);
  });

  test('leaves a change alone while the first page is still loading', async () => {
    page = () => {
      const value = {
        entries: [entry('a')],
        total: 1,
        messageCount: 1,
        hasMore: false,
        nextOffset: 1,
      };
      return value;
    };

    let calls = 0;

    vi.stubGlobal('fetch', vi.fn(() => {
      calls += 1;

      // Never settles, so the feed stays on its first load.
      return new Promise<Response>(() => {
        return undefined;
      });
    }));

    const { result } = renderHook(() => {
      return useMessages('/f.jsonl', 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('loading');
    });

    await act(async () => {
      emitChange();
      await Promise.resolve();
    });

    expect(calls).toBe(1);
  });

  test('seeks the end by paging in everything that is left', async () => {
    const total = 7;

    page = (offset) => {
      const slice = Array.from({ length: Math.min(3, total - offset) }, (_, index) => {
        return entry(`e${String(offset + index)}`);
      });

      const value = {
        entries: slice,
        total,
        messageCount: total,
        hasMore: offset + slice.length < total,
        nextOffset: offset + slice.length,
      };
      return value;
    };

    stubFetch();

    const { result } = renderHook(() => {
      return useMessages('/f.jsonl', 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.entries).toHaveLength(3);
    });

    expect(result.current.hasMore).toBe(true);

    act(() => {
      result.current.seekEnd();
    });

    await waitFor(() => {
      expect(result.current.seeking).toBe(false);
    });

    expect(result.current.entries).toHaveLength(total);
    expect(result.current.hasMore).toBe(false);
  });

  test('ignores a seek when the whole session is already in hand', async () => {
    page = () => {
      const value = {
        entries: [entry('only')],
        total: 1,
        messageCount: 1,
        hasMore: false,
        nextOffset: 1,
      };
      return value;
    };

    stubFetch();

    const { result } = renderHook(() => {
      return useMessages('/f.jsonl', 'claude', false);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe('ready');
    });

    const before = fetchCalls();

    act(() => {
      result.current.seekEnd();
    });

    expect(result.current.seeking).toBe(false);
    const calls = fetchCalls();
    expect(calls).toBe(before);
  });
});
