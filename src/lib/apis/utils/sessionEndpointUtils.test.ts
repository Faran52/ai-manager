import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  newDirWithSession,
  refusalsOf,
  stubAgentEnv,
} from '@mocks/endpointRequestFixtures';

import {
  handleDeleteProject,
  handleDeleteSessions,
  handleFileHistory,
  handleListProjects,
  handleListSessions,
  handleLoadSession,
  handleRecentEdits,
  handleRenameSession,
  handleSearch,
  parseLoadSessionBody,
} from './sessionEndpointUtils';

stubAgentEnv();

describe('handleListProjects', () => {
  test('returns the scanned projects', { timeout: 20_000 }, async () => {
    const dir = await newDirWithSession();
    const json = await handleListProjects({}, {
      claudeDir: dir,
      codexDir: dir,
      home: dir,
    });

    expect(json).toMatchObject({
      projects: [{
        id: 'proj',
        name: 'proj',
        sessionCount: 1,
      }],
    });
  });
});

describe('session mutation endpoints', () => {
  test('renames and deletes validated Claude history', async () => {
    const dir = await newDirWithSession();
    const filePath = join(dir, 'projects', 'proj', 's.jsonl');
    const deps = {
      claudeDir: dir,
      codexDir: dir,
    };
    const target = {
      agent: 'claude',
      filePath,
      actualSessionId: 's',
    };

    await handleRenameSession({
      ...target,
      title: 'Native title',
    }, deps);

    await handleDeleteSessions({ sessions: [target] }, deps);

    await handleDeleteProject({
      agent: 'claude',
      projectId: 'proj',
    }, deps);

    const secondStat = stat(filePath);
    await expect(secondStat).rejects.toThrow();
  });

  test('rejects malformed mutation targets and titles', async () => {
    const valid = {
      agent: 'claude',
      filePath: '/x',
      actualSessionId: 's',
    };
    const malformed = [
      {
        ...valid,
        agent: 'other',
      },
      {
        ...valid,
        filePath: '',
      },
      {
        ...valid,
        actualSessionId: '',
      },
    ];
    const refusals = await refusalsOf([
      handleDeleteSessions({}),
      handleDeleteSessions({ sessions: [] }),
      handleDeleteSessions({ sessions: ['s'] }),
      ...malformed
        .map((target) => {
          return handleDeleteSessions({ sessions: [valid, target] });
        }),
      handleRenameSession({
        agent: 'claude',
        filePath: '/x',
        actualSessionId: 's',
        title: 1,
      }),
      handleDeleteProject({}),
    ]);

    expect(refusals).toHaveLength(8);
  });
});

describe('handleListSessions', () => {
  test('rejects bodies without a usable projectId', async () => {
    const refusals = await refusalsOf([
      handleListSessions({}),
    ]);

    expect(refusals).toHaveLength(1);
  });

  test('returns sessions for the requested project', async () => {
    const dir = await newDirWithSession();
    const json = await handleListSessions(
      {
        projectId: 'proj',
        agent: 'claude',
      },
      {
        claudeDir: dir,
        codexDir: dir,
      },
    );

    expect(json).toMatchObject({
      sessions: [{
        id: 's',
        messageCount: 2,
      }],
    });
  });
});

describe('handleLoadSession', () => {
  test('parses agent-aware optional paging fields', () => {
    const loadSessionBody = parseLoadSessionBody({ filePath: '/x.jsonl' });
    expect(loadSessionBody).toBeUndefined();

    const xJsonlLoadSessionBody = parseLoadSessionBody({
      filePath: '/x.jsonl',
      agent: 'claude',
      offset: 'x',
      limit: 'x',
      includeSidechain: false,
    });

    expect(xJsonlLoadSessionBody).toEqual({
      filePath: '/x.jsonl',
      agent: 'claude',
      offset: undefined,
      limit: undefined,
      includeSidechain: false,
    });
  });

  test('requires a filePath', async () => {
    const refusals = await refusalsOf([
      handleLoadSession({}),
      handleLoadSession({ filePath: '' }),
    ]);

    expect(refusals).toHaveLength(2);
  });

  test('reports missing session files as 404', async () => {
    const refusals = await refusalsOf([
      handleLoadSession({
        filePath: '/nowhere/s.jsonl',
        agent: 'claude',
      }),
    ]);

    expect(refusals).toHaveLength(1);
  });

  test('paginates and clamps the requested page size', async () => {
    const dir = await newDirWithSession();
    const filePath = join(dir, 'projects', 'proj', 's.jsonl');
    const parsed = await handleLoadSession(
      {
        filePath,
        agent: 'claude',
        offset: 0,
        limit: 99_999,
      },
      { claudeDir: dir },
    );

    expect(parsed).toMatchObject({
      total: 2,
      hasMore: false,
      nextOffset: 2,
    });

    expect(parsed.entries).toHaveLength(2);
  });
});

describe('handleSearch', () => {
  test('requires a query field', async () => {
    const refusals = await refusalsOf([
      handleSearch({}),
      handleSearch({ query: 5 }),
    ]);

    expect(refusals).toHaveLength(2);
  });

  test('searches within the resolved history directory', { timeout: 20_000 }, async () => {
    const dir = await newDirWithSession();
    const json = await handleSearch({ query: 'needle' }, {
      claudeDir: dir,
      codexDir: dir,
    });
    expect(json).toMatchObject({ truncated: false });
  });
});

describe('handler fallbacks', () => {
  test('list projects resolves the real claude dir when deps are omitted', async () => {
    const tempDir = tmpdir();
    const apiHomeMkdtemp = await mkdtemp(join(tempDir, 'api-home-'));
    vi.stubEnv('HOME', apiHomeMkdtemp);
    const { projects } = await handleListProjects({});

    expect(projects).toEqual([]);
  });

  test('load session clamps tiny and huge page sizes', async () => {
    const dir = await newDirWithSession();
    const filePath = join(dir, 'projects', 'proj', 's.jsonl');

    const tiny = await handleLoadSession({
      filePath,
      agent: 'claude',
      limit: 0,
    }, { claudeDir: dir });
    const body = tiny;

    expect(body).toMatchObject({ total: 2 });

    const offsetBack = await handleLoadSession({
      filePath,
      agent: 'claude',
      offset: -9,
    }, { claudeDir: dir });

    expect(offsetBack).toMatchObject({ total: 2 });
  });
});

describe('load session body variants', () => {
  test('accepts explicit sidechain inclusion', async () => {
    const dir = await newDirWithSession();
    const filePath = join(dir, 'projects', 'proj', 's.jsonl');
    const response = await handleLoadSession({
      filePath,
      agent: 'claude',
      offset: -4,
      limit: 1.9,
      includeSidechain: true,
    }, { claudeDir: dir });
    const body = response;

    expect(body).toMatchObject({ total: 2 });
  });
});

describe('search and load body guards', () => {
  test('rejects non-string projectId on search', async () => {
    const refusals = await refusalsOf([
      handleSearch({
        query: 'q',
        projectId: 7,
      }),
    ]);

    expect(refusals).toHaveLength(1);
  });
});

describe('read-path containment', () => {
  test('refuses session files outside the agent root even when they exist', async () => {
    const dir = await newDirWithSession();
    const outside = await newDirWithSession();
    const outsideFile = join(outside, 'projects', 'proj', 's.jsonl');

    const refusals = await refusalsOf([
      handleLoadSession({
        filePath: outsideFile,
        agent: 'claude',
      }, { claudeDir: dir }),
    ]);

    expect(refusals).toHaveLength(1);
  });

  test('refuses project ids that traverse directories', async () => {
    const dir = await newDirWithSession();
    const response = await handleListSessions({
      projectId: '../other',
      agent: 'claude',
    }, {
      claudeDir: dir,
    });
    expect(response).toEqual({ sessions: [] });
  });
});

describe('recent edits endpoint', () => {
  test('lists the files a project changed', { timeout: 30_000 }, async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'edits-api-'));
    const projectDir = join(home, '.claude', 'projects', 'proj');

    await mkdir(projectDir, { recursive: true });

    await writeFile(join(projectDir, 's.jsonl'), JSON.stringify({
      type: 'assistant',
      uuid: 'a1',
      timestamp: '2026-06-01T10:00:00Z',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 't1',
          name: 'Edit',
          input: {
            file_path: '/repo/a.ts',
            old_string: 'x',
            new_string: 'y',
          },
        }],
      },
    }), 'utf8');

    const json = await handleRecentEdits({
      agent: 'claude',
      projectId: 'proj',
    }, { home });

    expect(json).toMatchObject({
      files: [{
        path: '/repo/a.ts',
        edits: 1,
      }],
    });
  });

  test('answers for the whole machine when no project is named', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'edits-api-'));
    const json = await handleRecentEdits({}, { home });
    expect(json).toMatchObject({ files: [] });
  });

  test('rejects a request it cannot make sense of', async () => {
    const refusals = await refusalsOf([
      handleRecentEdits({ projectId: 4 }),
      handleRecentEdits({ agent: 'nope' }),
    ]);

    expect(refusals).toHaveLength(2);
  });
});

describe('file history endpoint', () => {
  const SESSION = 'session-9';
  const TRACKED = '/repo/a.ts';

  const newSnapshotHome = async (): Promise<string> => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'file-history-api-'));
    const dir = join(home, '.claude', 'file-history', SESSION);
    const key = createHash('sha256')
      .update(TRACKED)
      .digest('hex')
      .slice(0, 16);

    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${key}@v1`), 'one\ntwo', 'utf8');
    await writeFile(join(dir, `${key}@v2`), 'one\nTWO', 'utf8');

    return home;
  };

  test('compares the newest version when no version is asked for', async () => {
    const home = await newSnapshotHome();
    const json = await handleFileHistory({
      sessionId: SESSION,
      path: TRACKED,
    }, { home });

    expect(json).toMatchObject({
      history: { versions: [{ version: 1 }, { version: 2 }] },
      diff: {
        version: 2,
        firstRecorded: false,
      },
    });
  });

  test('compares the version that was asked for', async () => {
    const home = await newSnapshotHome();
    const json = await handleFileHistory({
      sessionId: SESSION,
      path: TRACKED,
      version: 1,
    }, { home });
    expect(json).toMatchObject({ diff: { firstRecorded: true } });
  });

  test('reports no comparison for a file that was never kept', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'file-history-api-'));
    const json = await handleFileHistory({
      sessionId: SESSION,
      path: TRACKED,
    }, { home });

    expect(json).toMatchObject({
      history: { versions: [] },
      diff: null,
    });
  });

  test('reports no comparison for a version that was never kept', async () => {
    const home = await newSnapshotHome();
    const json = await handleFileHistory({
      sessionId: SESSION,
      path: TRACKED,
      version: 7,
    }, { home });
    expect(json).toMatchObject({ diff: null });
  });

  test('rejects a request without a session and a path', async () => {
    const refusals = await refusalsOf([
      handleFileHistory({}),
      handleFileHistory({
        sessionId: SESSION,
        path: TRACKED,
        version: 'two',
      }),
      handleFileHistory({ sessionId: SESSION }),
    ]);

    expect(refusals).toHaveLength(3);
  });
});
