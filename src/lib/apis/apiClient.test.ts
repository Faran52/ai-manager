import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  deleteProject,
  deleteSession,
  fetchMessages,
  fetchProjects,
  fetchRecentEdits,
  fetchSearch,
  fetchSessions,
  fetchSettings,
  fetchStats,
  fetchStorage,
  postPluginAction,
  renameSession,
  writeSettings,
} from './apiClient';

import type { SessionMutationBody } from './contracts';

const jsonResponse = (body: object, status = 200): Response => {
  const json = JSON.stringify(body);
  return new Response(json, {
    status,
    headers: { 'content-type': 'application/json' },
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('session mutations', () => {
  test('validates rename and delete acknowledgements', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ ok: true });
    }));

    const target: SessionMutationBody = {
      agent: 'claude',
      filePath: '/f.jsonl',
      actualSessionId: 's',
    };

    const newRenameSession = renameSession({
      ...target,
      title: 'New',
    });
    await expect(newRenameSession).resolves.toEqual({ ok: true });

    const session = deleteSession(target);
    await expect(session).resolves.toEqual({ ok: true });

    const project = deleteProject({
      agent: 'claude',
      projectId: 'p',
    });
    await expect(project).resolves.toEqual({ ok: true });
  });

  test('rejects invalid mutation acknowledgements', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ ok: false });
    }));

    const session = deleteSession({
      agent: 'codex',
      filePath: '/f.jsonl',
      actualSessionId: 's',
    });
    await expect(session).rejects.toThrow('unexpected shape');
  });
});

describe('fetchProjects', () => {
  test('returns validated project payloads', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        return jsonResponse({
          projects: [{
            id: 'p1',
            name: 'p1',
          }],
        });
      }),
    );

    const { projects } = await fetchProjects();

    expect(projects).toHaveLength(1);
    expect(projects[0]).toMatchObject({ id: 'p1' });
  });

  test('surfaces server error messages', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ error: 'scan failed' }, 500);
    }));

    const projects = fetchProjects();
    await expect(projects).rejects.toThrow('scan failed');
  });

  test('falls back to a status-based message for non-JSON errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        return new Response('<html>boom</html>', { status: 502 });
      }),
    );

    const projects = fetchProjects();
    await expect(projects).rejects.toThrow('project list failed (502)');
  });

  test('reports network failures as unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      throw new TypeError('connection refused');
    }));

    const projects = fetchProjects();
    await expect(projects).rejects.toThrow('project list unreachable');
  });

  test('rejects payloads with an unexpected shape', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ nope: true });
    }));

    const projects = fetchProjects();
    await expect(projects).rejects.toThrow('unexpected shape');
  });
});

describe('fetchSessions', () => {
  test('validates the sessions array', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ sessions: [] });
    }));

    const sessions = fetchSessions({
      projectId: 'p',
      agent: 'claude',
    });
    await expect(sessions).resolves.toEqual({ sessions: [] });
  });
});

describe('fetchMessages', () => {
  test('accepts a page payload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        return jsonResponse({
          entries: [{
            kind: 'summary',
            text: 'x',
          }],
          total: 1,
          hasMore: false,
          nextOffset: 1,
        });
      },
      ),
    );

    const page = await fetchMessages({
      filePath: '/f.jsonl',
      agent: 'claude',
      offset: 0,
      limit: 10,
    });

    expect(page.total).toBe(1);
  });

  test('rejects pages missing totals', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ entries: [] });
    }));

    const messages = fetchMessages({
      filePath: '/f.jsonl',
      agent: 'claude',
      offset: 0,
      limit: 10,
    });

    await expect(messages).rejects.toThrow(
      'session messages returned an unexpected shape',
    );
  });
});

describe('fetchSearch and fetchStats', () => {
  test('validates search outcomes', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({
        hits: [],
        truncated: false,
      });
    }));

    const outcome = fetchSearch({ query: 'q' });
    await expect(outcome).resolves.toMatchObject({ truncated: false });
  });

  test('passes stats through untouched when absent', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ stats: null });
    }));

    const stats = fetchStats({
      projectId: 'ghost',
      agent: 'claude',
    });
    await expect(stats).resolves.toEqual({ stats: null });
  });
});

describe('unreadable bodies', () => {
  test('rejects when the response body cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      const value = {
        ok: true,
        status: 200,
        text: () => {
          throw new Error('stream broken');
        },
      };
      return value;
    }));

    const projects = fetchProjects();
    await expect(projects).rejects.toThrow('project list returned an unreadable body');
  });
});

const UNUSABLE_BODIES = [
  {
    body: '{"foo":1}',
    status: 503,
    message: 'project list failed (503)',
  },
  {
    body: '{"projects":',
    status: 200,
    message: 'project list returned malformed JSON',
  },
];

describe('bodies the client cannot use', () => {
  test.each(UNUSABLE_BODIES)('$message', async ({
    body,
    status,
    message,
  }) => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return new Response(body, { status });
    }));

    const projects = fetchProjects();
    await expect(projects).rejects.toThrow(message);
  });
});

describe('settings endpoints', () => {
  const scope = {
    scope: 'user',
    path: '/home/.claude/settings.json',
    exists: true,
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

  test('reads scopes and returns the scope a save reports', async () => {
    vi.stubGlobal('fetch', vi.fn((path: string) => {
      return path.endsWith('/settings')
        ? jsonResponse({ scopes: [scope] })
        : jsonResponse({ scope });
    }));

    const settings = fetchSettings({ projectPath: '/repo' });
    await expect(settings).resolves.toEqual({ scopes: [scope] });

    const repoSettings = writeSettings({
      projectPath: '/repo',
      scope: 'user',
      patch: {
        permissions: scope.permissions,
        env: [],
      },
    });
    await expect(repoSettings).resolves.toEqual({ scope });
  });

  test('rejects settings responses of the wrong shape', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ scopes: 'three' });
    }));

    const settings = fetchSettings({ projectPath: '/repo' });
    await expect(settings).rejects.toThrow('unexpected shape');

    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ scope: null });
    }));

    const repoSettings = writeSettings({
      projectPath: '/repo',
      scope: 'user',
      patch: {
        permissions: scope.permissions,
        env: [],
      },
    });
    await expect(repoSettings).rejects.toThrow('unexpected shape');
  });
});

describe('recent edits endpoint', () => {
  test('returns the files it was told about', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ files: [{ path: '/repo/a.ts' }] });
    }));

    const recentEdits = fetchRecentEdits({
      agent: 'claude',
      projectId: 'p',
    });
    await expect(recentEdits).resolves.toEqual({ files: [{ path: '/repo/a.ts' }] });
  });

  test('rejects a response of the wrong shape', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ files: 'many' });
    }));

    const recentEdits = fetchRecentEdits({
      agent: 'claude',
      projectId: 'p',
    });
    await expect(recentEdits).rejects.toThrow('unexpected shape');
  });
});

describe('storage endpoint', () => {
  test('returns the measured report', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({
        agents: [],
        totalBytes: 0,
        partial: false,
      });
    }));

    const storage = fetchStorage();
    await expect(storage).resolves.toMatchObject({ totalBytes: 0 });
  });

  test('rejects a response of the wrong shape', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ agents: 'many' });
    }));

    const storage = fetchStorage();
    await expect(storage).rejects.toThrow('unexpected shape');
  });
});

describe('plugin endpoints', () => {
  test('posts a plugin action and reads the acknowledgement', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return jsonResponse({ ok: true });
    }));

    const repoPostPluginAction = postPluginAction({
      projectPath: '/repo',
      plugin: 'review@official',
      scope: 'user',
      action: 'enable',
    });
    await expect(repoPostPluginAction).resolves.toEqual({ ok: true });
  });
});
