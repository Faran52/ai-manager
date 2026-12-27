import {
  act,
  fireEvent,
  renderHook,
} from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { useSessionSelection } from './useSessionSelection';

import type { SessionSummary } from '@services/history/historyService';

interface PausedProps {
  readonly paused: boolean;
}

const session = (id: string, agent: SessionSummary['agent'] = 'claude'): SessionSummary => {
  const sessionSummary: SessionSummary = {
    agent,
    actualSessionId: id,
    id,
    filePath: `/r/${id}.jsonl`,
    projectId: 'p',
    messageCount: 1,
    firstTimestampMs: 0,
    lastTimestampMs: 0,
    modifiedMs: 0,
    sizeBytes: 1,
  };
  return sessionSummary;
};

const FIRST = session('a');
const ALL = [
  FIRST,
  session('b'),
  session('c', 'pi'),
];

describe('useSessionSelection', () => {
  test('picks rows one at a time, or every one at once', () => {
    const { result } = renderHook(() => {
      return useSessionSelection(ALL, ALL, false);
    });

    act(() => {
      result.current.enter();
      result.current.toggle(FIRST);
    });

    expect(result.current.active).toBe(true);

    const mapped = result.current.selectedSessions
      .map((entry) => {
        return entry.id;
      });
    expect(mapped).toEqual(['a']);

    act(() => {
      result.current.toggleAll();
    });

    expect(result.current.selectedPaths).toEqual([
      '/r/a.jsonl',
      '/r/b.jsonl',
      '/r/c.jsonl',
    ]);

    expect(result.current.allSelected).toBe(true);

    act(() => {
      result.current.toggleAll();
      result.current.toggle(FIRST);
      result.current.toggle(FIRST);
    });

    expect(result.current.selectedPaths).toEqual([]);
  });

  test('leaves on Escape unless a dialog above it holds the key', () => {
    const { result, rerender } = renderHook(({ paused }: PausedProps) => {
      return useSessionSelection(ALL, ALL, paused);
    }, { initialProps: { paused: true } });

    act(() => {
      result.current.enter();
    });

    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });

    expect(result.current.active).toBe(true);

    rerender({ paused: false });

    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });

    expect(result.current.active).toBe(false);
  });
});
