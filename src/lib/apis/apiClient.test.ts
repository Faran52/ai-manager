import {
  describe,
  expect,
  test,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';

import {
  deleteProject,
  deleteSessions,
  fetchAgentSetup,
  fetchFileHistory,
  fetchMessages,
  fetchProjects,
  fetchRecentEdits,
  fetchSearch,
  fetchSessions,
  fetchSettings,
  fetchStats,
  fetchStorage,
  postPluginAction,
  reclaimStorage,
  renameSession,
  writeSettings,
} from './apiClient';

import type {
  ListSessionsBody,
  PluginActionBody,
  SessionMutationBody,
  WriteSettingsBody,
} from './contracts';
import type { RequestName } from './messages';

interface ClientCase {
  readonly name: RequestName;
  readonly send: () => Promise<object>;
  readonly answer: object;
}

const project: ListSessionsBody = {
  agent: 'claude',
  projectId: 'p',
};

const session: SessionMutationBody = {
  agent: 'claude',
  filePath: '/f.jsonl',
  actualSessionId: 's',
};

const settings: WriteSettingsBody = {
  projectPath: '/repo',
  scope: 'user',
  patch: {
    permissions: {
      allow: [],
      deny: [],
      ask: [],
      additionalDirectories: [],
    },
    env: [],
  },
};

const plugin: PluginActionBody = {
  projectPath: '/repo',
  plugin: 'a@b',
  scope: 'user',
  action: 'enable',
};

const done = { ok: true };

const cases: readonly ClientCase[] = [
  {
    name: 'projects',
    send: fetchProjects,
    answer: { projects: [] },
  },
  {
    name: 'sessions',
    send: () => {
      return fetchSessions(project);
    },
    answer: { sessions: [] },
  },
  {
    name: 'messages',
    send: () => {
      return fetchMessages({
        agent: 'claude',
        filePath: '/f.jsonl',
      });
    },
    answer: {
      entries: [],
      total: 0,
    },
  },
  {
    name: 'search',
    send: () => {
      return fetchSearch({ query: 'q' });
    },
    answer: {
      hits: [],
      truncated: false,
    },
  },
  {
    name: 'stats',
    send: () => {
      return fetchStats(project);
    },
    answer: { stats: null },
  },
  {
    name: 'storage',
    send: fetchStorage,
    answer: {
      agents: [],
      totalBytes: 0,
    },
  },
  {
    name: 'storage-reclaim',
    send: () => {
      return reclaimStorage({ paths: ['/cache'] });
    },
    answer: { result: { removed: [] } },
  },
  {
    name: 'recent-edits',
    send: () => {
      return fetchRecentEdits({
        agent: 'claude',
        id: 's',
        filePath: '/r/s.jsonl',
        title: 'Login fix',
        modifiedMs: 1,
      });
    },
    answer: { files: [] },
  },
  {
    name: 'file-history',
    send: () => {
      return fetchFileHistory({
        sessionId: 's',
        path: '/a.ts',
      });
    },
    answer: {
      history: { versions: [] },
      diff: null,
    },
  },
  {
    name: 'settings',
    send: () => {
      return fetchSettings({ projectPath: '/repo' });
    },
    answer: { scopes: [] },
  },
  {
    name: 'settings-write',
    send: () => {
      return writeSettings(settings);
    },
    answer: { scope: {} },
  },
  {
    name: 'agent-setup',
    send: () => {
      return fetchAgentSetup({ projectPath: '' });
    },
    answer: { setups: [] },
  },
  {
    name: 'plugin-action',
    send: () => {
      return postPluginAction(plugin);
    },
    answer: done,
  },
  {
    name: 'session-delete',
    send: () => {
      return deleteSessions({ sessions: [session] });
    },
    answer: done,
  },
  {
    name: 'session-rename',
    send: () => {
      return renameSession({
        ...session,
        title: 'New',
      });
    },
    answer: done,
  },
  {
    name: 'project-delete',
    send: () => {
      return deleteProject(project);
    },
    answer: done,
  },
];

describe.each(cases)('$name', ({
  name,
  send,
  answer,
}) => {
  test('asks for it by name and returns the answer', async () => {
    const request = stubRequests(() => {
      return answer;
    });

    const outcome = send();

    await expect(outcome).resolves.toEqual(answer);

    expect(request.mock.calls[0]?.[0]).toBe(name);
  });

  test('rejects an answer of another shape', async () => {
    stubRequests(() => {
      const answer = { ok: false };
      return answer;
    });

    const outcome = send();

    await expect(outcome).rejects.toThrow('returned an unexpected shape');
  });
});

test('passes on the reason the worker gave', async () => {
  stubRequests(() => {
    return failWith('Session file not found.');
  });

  const outcome = fetchProjects();

  await expect(outcome).rejects.toThrow('Session file not found.');
});
