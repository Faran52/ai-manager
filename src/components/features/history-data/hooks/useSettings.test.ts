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

import { stubRequests } from '@mocks/desktopBindings';

import { useSettings } from './useSettings';

afterEach(() => {
  vi.unstubAllGlobals();
});

const scope = {
  scope: 'user',
  path: '/home/.claude/settings.json',
  exists: false,
  readable: true,
  permissions: {
    allow: [],
    deny: [],
    ask: [],
    additionalDirectories: [],
  },
  env: [],
  preservedKeys: [],
};

describe('useSettings', () => {
  test('waits until a path is offered', () => {
    const fetchMock = vi.fn();

    stubRequests(fetchMock);

    renderHook(() => {
      return useSettings(null);
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('loads scopes for a project and reloads on request', async () => {
    const fetchMock = vi.fn(() => {
      const answer = { scopes: [scope] };
      return answer;
    });

    stubRequests(fetchMock);

    const { result } = renderHook(() => {
      return useSettings('/repo');
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    expect(result.current.data).toEqual([scope]);

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    });
  });
});
