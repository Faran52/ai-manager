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

import { useProjects } from './useProjects';

import type { ProjectSummary } from '@services/history/historyService';

const project = (id: string): ProjectSummary => {
  const projectSummary: ProjectSummary = {
    agent: 'claude',
    id,
    name: id,
    sessionCount: 1,
    messageCount: 2,
    lastActivityMs: 0,
  };
  return projectSummary;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useProjects', () => {
  test('loads projects after mount', async () => {
    stubRequests(vi.fn(() => {
      const json = { projects: [project('p')] };
      return json;
    }));

    const { result } = renderHook(() => {
      return useProjects();
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    expect(result.current.data?.at(0)?.id).toBe('p');
  });

  test('surfaces errors with reload support', async () => {
    stubRequests(vi.fn(() => {
      return failWith('nope');
    }));

    const { result } = renderHook(() => {
      return useProjects();
    });

    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });

    expect(result.current.error).toBe('nope');

    stubRequests(vi.fn((): Promise<object> => {
      const response = { projects: [project('q')] };
      return Promise.resolve(response);
    }));

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(result.current.data?.at(0)?.id).toBe('q');
    });
  });
});

describe('useProjects lifecycle', () => {
  test('ignores resolutions after unmount', () => {
    let resolveFetch!: (value: object) => void;

    stubRequests(vi.fn(
      () => {
        return new Promise<object>((resolve) => {
          resolveFetch = resolve;
        });
      },
    ));

    const { result, unmount } = renderHook(() => {
      return useProjects();
    });

    unmount();
    resolveFetch({ projects: [] });

    expect(result.current.status).toBe('loading');
  });
});
