import {
  act,
  renderHook,
  screen,
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';
import { toastWrapper } from '@mocks/toastHostFixtures';

import { useBulkActions } from './useBulkActions';

import type { SessionSummary } from '@services/history/historyService';

const SESSIONS: readonly SessionSummary[] = [{
  agent: 'claude',
  actualSessionId: 'a',
  id: 'a',
  filePath: '/r/a.jsonl',
  projectId: 'p',
  messageCount: 1,
  firstTimestampMs: 0,
  lastTimestampMs: 0,
  modifiedMs: 0,
  sizeBytes: 1,
}];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useBulkActions', () => {
  test('reports an export that could not read every transcript', async () => {
    stubRequests(vi.fn(() => {
      return failWith('gone');
    }));

    const { result } = renderHook(() => {
      return useBulkActions(SESSIONS, undefined);
    }, { wrapper: toastWrapper });

    act(() => {
      result.current.exportSelected();
    });

    const couldNotExportText = await screen.findByText('Could not export every selected session.');
    expect(couldNotExportText).toBeDefined();
  });

  test('reports a file the browser would not save', async () => {
    stubRequests(vi.fn(() => {
      const answer = {
        entries: [{
          kind: 'summary',
          text: 'So far',
        }],
        total: 1,
        messageCount: 0,
        hasMore: false,
      };
      return answer;
    }));

    vi.spyOn(URL, 'createObjectURL')
      .mockImplementation(() => {
        throw new Error('save refused');
      });

    const { result } = renderHook(() => {
      return useBulkActions(SESSIONS, 'webapp');
    }, { wrapper: toastWrapper });

    act(() => {
      result.current.exportSelected();
    });

    const saveRefusedText = await screen.findByText('save refused');
    expect(saveRefusedText).toBeDefined();
  });
});
