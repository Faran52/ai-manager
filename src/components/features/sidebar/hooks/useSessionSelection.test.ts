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

import { fixtureRow } from '@mocks/sessionRowFixtures';

import { useSessionSelection } from './useSessionSelection';

import type { SessionSummary } from '@services/history/historyService';

interface PausedProps {
  readonly paused: boolean;
}

interface OpenProps {
  readonly open: string | null;
}

interface VisibleProps {
  readonly visible: readonly SessionSummary[];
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

const OPEN_ON_THIRD: OpenProps = { open: '/r/c.jsonl' };

describe('useSessionSelection', () => {
  test('takes what is given as one, and lets it go once all of it is picked', () => {
    const { result } = renderHook(() => {
      return useSessionSelection(ALL, null, false);
    });

    act(() => {
      result.current.toggle([FIRST]);
    });

    expect(result.current.active).toBe(true);
    const mixed = result.current.stateOf(ALL);
    expect(mixed).toBe('mixed');

    act(() => {
      result.current.toggle(ALL);
    });

    expect(result.current.selectedSessions).toEqual(ALL);
    const whole = result.current.stateOf(ALL);
    expect(whole).toBe(true);

    act(() => {
      result.current.toggle(ALL);
    });

    expect(result.current.selectedSessions).toEqual([]);
    const none = result.current.stateOf(ALL);
    expect(none).toBe(false);

    act(() => {
      result.current.toggle([]);
    });

    expect(result.current.selectedSessions).toEqual([]);
  });

  test('reaches from the last row touched, or the open one, with every part between', () => {
    const rows = ALL
      .map((entry) => {
        return fixtureRow(entry.id, {
          session: entry,
          sessions: [entry],
        });
      });
    const [
      first,
      second,
      third,
    ] = rows;
    const { result, rerender } = renderHook(({ open }: OpenProps) => {
      return useSessionSelection(ALL, open, false);
    }, { initialProps: OPEN_ON_THIRD });

    if (first == null || second == null || third == null) {
      throw new Error('three rows');
    }

    act(() => {
      result.current.extendTo(second, rows);
    });

    expect(result.current.selectedSessions).toEqual([second.session, third.session]);

    act(() => {
      result.current.exit();
    });

    act(() => {
      result.current.toggle(first.sessions);
    });

    act(() => {
      result.current.extendTo(second, rows);
    });

    expect(result.current.selectedSessions).toEqual([first.session, second.session]);

    rerender({ open: null });

    act(() => {
      result.current.exit();
    });

    act(() => {
      result.current.extendTo(third, rows);
    });

    expect(result.current.selectedSessions).toEqual([third.session]);
  });

  test('never acts on a row the filter has hidden', () => {
    const { result, rerender } = renderHook(({ visible }: VisibleProps) => {
      return useSessionSelection(visible, null, false);
    }, { initialProps: { visible: ALL } });

    act(() => {
      result.current.toggle(ALL);
    });

    rerender({ visible: [FIRST] });

    expect(result.current.selectedSessions).toEqual([FIRST]);
  });

  test('leaves on Escape unless a dialog above it holds the key', () => {
    const { result, rerender } = renderHook(({ paused }: PausedProps) => {
      return useSessionSelection(ALL, null, paused);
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
