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

import { useAgentSetup } from './useAgentSetup';

import type { AgentSetup } from '@services/agents/agentsService';

const SETUPS: readonly AgentSetup[] = [
  {
    agent: 'claude',
    mcpServers: [{
      name: 'context7',
      scope: 'user',
      source: '/home/.claude.json',
      command: undefined,
    }],
    rules: [{
      path: '/repo/CLAUDE.md',
      scope: 'project',
      bytes: 12,
      modifiedMs: 0,
    }],
    modelAuth: {
      format: 'claude',
      model: undefined,
      authMethod: 'none',
    },
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useAgentSetup', () => {
  const EXPECTED_DATA = {
    setups: [],
    findings: [],
    plugins: [],
    trust: {
      known: false,
      trusted: false,
      onboarded: false,
    },
  };

  test('reads every project when given no project path', async () => {
    const fetchSpy = vi.fn(() => {
      const response = new Response(JSON.stringify(EXPECTED_DATA));
      return Promise.resolve(response);
    });
    vi.stubGlobal('fetch', fetchSpy);

    const { result } = renderHook(() => {
      return useAgentSetup('');
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    expect(result.current.data).toEqual(EXPECTED_DATA);
    // The empty path is the scope, so it goes to the server like any other.
    expect(fetchSpy).toHaveBeenCalled();
  });

  test('loads setup for a project', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      const json = JSON.stringify({
        setups: SETUPS,
        findings: [],
      });
      return new Response(json);
    }));

    const { result } = renderHook(() => {
      return useAgentSetup('/repo');
    });

    await waitFor(() => {
      expect(result.current.data?.setups[0]?.mcpServers[0]?.name).toBe('context7');
    });
  });

  test('refetches when reloaded', async () => {
    const fetchSpy = vi.fn(() => {
      const json = JSON.stringify({
        setups: SETUPS,
        findings: [],
      });
      return new Response(json);
    });

    vi.stubGlobal('fetch', fetchSpy);

    const { result } = renderHook(() => {
      return useAgentSetup('/repo');
    });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
  });

  test('drops a response that lands after unmount', async () => {
    let release: (() => void)
      | undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });

    vi.stubGlobal('fetch', vi.fn(async () => {
      await pending;

      const json = JSON.stringify({
        setups: SETUPS,
        findings: [],
      });
      return new Response(json);
    }));

    const { result, unmount } = renderHook(() => {
      return useAgentSetup('/repo');
    });

    unmount();
    release?.();
    await pending;

    expect(result.current.status).toBe('loading');
  });
});
