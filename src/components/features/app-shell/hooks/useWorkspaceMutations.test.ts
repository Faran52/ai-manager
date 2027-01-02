import { act, renderHook } from '@testing-library/react';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';

import { useWorkspaceMutations } from './useWorkspaceMutations';
import { useWorkspaceSelection } from './useWorkspaceSelection';

import type { ProjectSummary, SessionSummary } from '@services/history/historyService';

const sessionOf = (id: string): SessionSummary => {
  const session: SessionSummary = {
    agent: 'codex',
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
  return session;
};

const setup = () => {
  const reloadProjects = vi.fn();
  const reloadSessions = vi.fn();
  const hook = renderHook(() => {
    const workspace = useWorkspaceSelection([], vi.fn());
    const mutations = useWorkspaceMutations(workspace, reloadProjects, reloadSessions);
    const both = {
      workspace,
      mutations,
    };
    return both;
  });

  const open = sessionOf('open');

  act(() => {
    hook.result.current.workspace.setSelectedFilePath(open.filePath);
  });

  const harness = {
    ...hook,
    open,
    reloadProjects,
    reloadSessions,
  };
  return harness;
};

test('sends a whole selection in one request and closes the open chat in it', async () => {
  const request = vi.fn(() => {
    const answer = { ok: true };
    return answer;
  });
  stubRequests(request);
  const { result, open } = setup();

  await act(() => {
    return result.current.mutations.onDeleteSessions([sessionOf('other'), open]);
  });

  expect(request).toHaveBeenCalledTimes(1);

  expect(request).toHaveBeenCalledWith('session-delete', {
    sessions: [
      {
        agent: 'codex',
        filePath: '/r/other.jsonl',
        actualSessionId: 'other',
      },
      {
        agent: 'codex',
        filePath: '/r/open.jsonl',
        actualSessionId: 'open',
      },
    ],
  });

  expect(result.current.workspace.selectedFilePath).toBeNull();
});

test('rereads the lists and keeps the open chat when a deletion fails', async () => {
  stubRequests(vi.fn(() => {
    return failWith('denied');
  }));

  const {
    result,
    open,
    reloadProjects,
    reloadSessions,
  } = setup();

  const failures = await act(() => {
    return result.current.mutations.onDeleteSessions([open]);
  });

  expect(failures).toEqual([{
    session: open,
    reason: 'denied',
  }]);

  expect(reloadProjects).toHaveBeenCalledTimes(1);
  expect(reloadSessions).toHaveBeenCalledTimes(1);
  expect(result.current.workspace.selectedFilePath).toBe(open.filePath);
});

const PROJECT: ProjectSummary = {
  agent: 'codex',
  id: 'p',
  name: 'p',
  sessionCount: 1,
  messageCount: 1,
  lastActivityMs: 0,
};

test.each([
  'goes',
  'stops halfway',
])('rereads the chats and the projects when a project deletion %s', async (ending) => {
  const goes = ending === 'goes';
  const done = { ok: true };

  stubRequests(() => {
    return goes ? done : failWith('denied');
  });

  const {
    result,
    reloadProjects,
    reloadSessions,
  } = setup();

  const [outcome] = await act(() => {
    return Promise.allSettled([result.current.mutations.onDeleteProject(PROJECT)]);
  });

  expect(outcome.status).toBe(goes ? 'fulfilled' : 'rejected');
  expect(reloadSessions).toHaveBeenCalledTimes(1);
  expect(reloadProjects).toHaveBeenCalledTimes(1);
});
