import { act, renderHook } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test,
} from 'vitest';

import {
  projectsDrawerStorageKey,
  projectsPaneStorageKey,
  sessionsListStorageKey,
} from '@config/storageKeys';

import { PROJECTS_WIDTH, usePaneLayout } from './usePaneLayout';

afterEach(() => {
  localStorage.clear();
});

describe('usePaneLayout', () => {
  test('starts from the stored widths and open flags, clamped to range', () => {
    localStorage.setItem(projectsPaneStorageKey, '999');
    localStorage.setItem(projectsDrawerStorageKey, 'false');

    const { result } = renderHook(() => {
      return usePaneLayout();
    });

    expect(result.current.projects.width).toBe(PROJECTS_WIDTH.max);
    expect(result.current.projects.open).toBe(false);
    expect(result.current.sessions.open).toBe(true);
  });

  test('falls back when nothing usable is stored', () => {
    localStorage.setItem(projectsPaneStorageKey, 'garbage');

    const { result } = renderHook(() => {
      return usePaneLayout();
    });

    expect(result.current.projects.width).toBe(PROJECTS_WIDTH.fallback);
  });

  test('takes a new width and remembers the result', () => {
    const { result } = renderHook(() => {
      return usePaneLayout();
    });

    act(() => {
      result.current.projects.onResize(PROJECTS_WIDTH.min);
      result.current.sessions.onResize(340);
      result.current.sessions.onClose();
    });

    expect(result.current.projects.width).toBe(PROJECTS_WIDTH.min);
    expect(result.current.sessions.width).toBe(340);
    const stored = localStorage.getItem(projectsPaneStorageKey);
    expect(stored).toBe(String(PROJECTS_WIDTH.min));
    const secondStored = localStorage.getItem(sessionsListStorageKey);
    expect(secondStored).toBe('false');
  });
});
