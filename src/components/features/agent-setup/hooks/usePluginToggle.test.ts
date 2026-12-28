import { renderHook } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';

import { usePluginToggle } from './usePluginToggle';

import type { InstalledPlugin } from '@services/agents/agentsService';

const PLUGIN: InstalledPlugin = {
  id: 'context7@acme',
  marketplace: 'acme',
  scope: 'user',
  enabled: true,
  version: '1.4.0',
  knownMarketplace: true,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('usePluginToggle', () => {
  test('asks to disable a plugin that is on', async () => {
    const fetchSpy = vi.fn<DesktopBindings['request']>(() => {
      return Promise.resolve({ ok: true });
    });
    stubRequests(fetchSpy);
    const reload = vi.fn();

    const { result } = renderHook(() => {
      return usePluginToggle('/repo', reload);
    });
    await result.current(PLUGIN);

    const sent = fetchSpy.mock.calls[0]?.[1];

    expect(sent).toEqual({
      projectPath: '/repo',
      plugin: 'context7@acme',
      scope: 'user',
      action: 'disable',
    });
  });

  test('asks to enable a plugin that is off', async () => {
    const fetchSpy = vi.fn<DesktopBindings['request']>(() => {
      return Promise.resolve({ ok: true });
    });
    stubRequests(fetchSpy);

    const { result } = renderHook(() => {
      const mock = vi.fn();
      return usePluginToggle('/repo', mock);
    });

    await result.current({
      ...PLUGIN,
      enabled: false,
    });

    const sent = fetchSpy.mock.calls[0]?.[1];

    expect(sent).toEqual({
      projectPath: '/repo',
      plugin: 'context7@acme',
      scope: 'user',
      action: 'enable',
    });
  });

  test('reloads after a successful write', async () => {
    stubRequests(vi.fn(() => {
      const json = { ok: true };
      return json;
    }));

    const reload = vi.fn();

    const { result } = renderHook(() => {
      return usePluginToggle('/repo', reload);
    });
    await result.current(PLUGIN);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('reloads even when the write fails, and lets the failure through', async () => {
    stubRequests(vi.fn(() => {
      return failWith('nope');
    }));

    const reload = vi.fn();

    const { result } = renderHook(() => {
      return usePluginToggle('/repo', reload);
    });

    const current = result.current(PLUGIN);
    await expect(current).rejects.toBeDefined();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('usePluginToggle for a Claude profile', () => {
  test('names the profile so the action lands in that config dir', async () => {
    const fetchSpy = vi.fn<DesktopBindings['request']>(() => {
      return Promise.resolve({ ok: true });
    });
    stubRequests(fetchSpy);

    const { result } = renderHook(() => {
      const mock = vi.fn();
      return usePluginToggle('/repo', mock);
    });
    await result.current(PLUGIN, 'Personal');

    const sent = fetchSpy.mock.calls[0]?.[1];

    expect(sent).toMatchObject({ profile: 'Personal' });
  });
});
