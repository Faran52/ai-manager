import {
  mkdir,
  mkdtemp,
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

import { listCursorSessions } from '../history/utils/cursorStoreUtils';

import {
  type AgentRoots,
  listAgentProjects,
  listAgentSessions,
  listNewestSessions,
  loadAgentEntries,
  resolveAgentPaths,
} from './agentsService';

vi.mock('../history/utils/cursorStoreUtils', { spy: true });

const rootsWith = (
  home: string,
  overrides: Partial<AgentRoots>,
): AgentRoots => {
  const agentRoots: AgentRoots = {
    ...resolveAgentPaths({
      env: {},
      home,
    }),
    ...overrides,
  };
  return agentRoots;
};

test('aggregates projects and dispatches session discovery by agent', async () => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'agents-home-'));
  const claude = join(home, 'claude-root');
  const codex = join(home, 'codex-root');

  await mkdir(join(claude, 'projects', 'p'), { recursive: true });

  await writeFile(join(claude, 'projects', 'p', 's.jsonl'), JSON.stringify({
    type: 'user',
    uuid: 'u',
    timestamp: '2026-01-01T00:00:00Z',
    message: {
      role: 'user',
      content: 'Hi',
    },
  }));

  await mkdir(join(codex, 'sessions'), { recursive: true });

  const path = [
    JSON.stringify({
      type: 'session_meta',
      timestamp: '2026-01-02T00:00:00Z',
      payload: {
        id: 'c',
        cwd: '/c',
      },
    }),
    JSON.stringify({
      type: 'response_item',
      timestamp: '2026-01-02T00:00:00Z',
      payload: {
        type: 'message',
        role: 'user',
        content: [{ text: 'Codex' }],
      },
    }),
  ].join('\n');
  await writeFile(join(codex, 'sessions', 'rollout-c.jsonl'), path);

  const roots = rootsWith(home, {
    claude: [claude],
    codex: [codex],
  });
  const projects = await listAgentProjects(roots);

  const sorted = projects
    .map((project) => {
      return project.agent;
    })
    .sort((left, right) => {
      return left.localeCompare(right);
    });
  expect(sorted).toEqual(['claude', 'codex']);

  const agentSessions = await listAgentSessions(roots, 'claude', 'p');
  expect(agentSessions).toHaveLength(1);
  const secondAgentSessions = await listAgentSessions(roots, 'codex', '/c');
  expect(secondAgentSessions).toHaveLength(1);
  const thirdAgentSessions = await listAgentSessions(roots, 'codex');
  expect(thirdAgentSessions).toHaveLength(1);
});

test('carries a sibling profile through to its projects and sessions', async () => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'agents-profile-'));
  const primary = join(home, '.claude');
  const personal = join(home, '.claude-personal');

  await mkdir(join(primary, 'projects', 'p'), { recursive: true });

  await writeFile(join(primary, 'projects', 'p', 's.jsonl'), JSON.stringify({
    type: 'user',
    uuid: 'u',
    timestamp: '2026-01-01T00:00:00Z',
    message: {
      role: 'user',
      content: 'Hi',
    },
  }));

  await mkdir(join(personal, 'projects', 'q'), { recursive: true });

  await writeFile(join(personal, 'projects', 'q', 's.jsonl'), JSON.stringify({
    type: 'user',
    uuid: 'u2',
    timestamp: '2026-01-01T00:00:00Z',
    message: {
      role: 'user',
      content: 'Hi personal',
    },
  }));

  const roots = rootsWith(home, { claude: [primary, personal] });
  const projects = await listAgentProjects(roots);

  expect(projects
    .find((project) => {
      return project.id === 'p';
    })?.profile).toBeUndefined();

  expect(projects
    .find((project) => {
      return project.id === 'q';
    })?.profile).toBe('Personal');

  const sessions = await listAgentSessions(roots, 'claude', 'q');

  expect(sessions[0]?.profile).toBe('Personal');
});

test('routes CodeBuddy through the Claude reader and Pi through its own', async () => {
  const tempDir = tmpdir();
  const root = await mkdtemp(join(tempDir, 'agent-families-'));
  const codebuddy = join(root, 'codebuddy');
  const pi = join(root, 'pi');

  await mkdir(join(codebuddy, 'projects', 'buddy'), { recursive: true });

  await writeFile(join(codebuddy, 'projects', 'buddy', 'b.jsonl'), JSON.stringify({
    type: 'user',
    uuid: 'b',
    timestamp: '2026-01-01T00:00:00Z',
    message: {
      role: 'user',
      content: 'Buddy',
    },
  }));

  await mkdir(join(pi, '--repo--'), { recursive: true });

  await writeFile(join(pi, '--repo--', 'p.jsonl'), JSON.stringify({
    type: 'message',
    timestamp: '2026-01-02T00:00:00Z',
    message: {
      role: 'user',
      content: 'Pi',
    },
  }));

  const roots = rootsWith(root, {
    claude: [join(root, 'missing-claude')],
    codex: [join(root, 'missing-codex')],
    codebuddy: [codebuddy],
    pi: [pi],
  });
  const [session] = await listAgentSessions(roots, 'pi', '--repo--');

  const agentProjects = (await listAgentProjects(roots));
  const set = new Set(agentProjects
    .map((project) => {
      return project.agent;
    }));
  expect(set).toEqual(new Set(['codebuddy', 'pi']));

  const agentSessions = await listAgentSessions(roots, 'codebuddy', 'buddy');
  expect(agentSessions).toMatchObject([{ agent: 'codebuddy' }]);
  const agentEntries = await loadAgentEntries(session?.filePath ?? '', 'pi', [pi]);
  expect(agentEntries).toHaveLength(1);
  const missingAgentEntries = await loadAgentEntries('/missing', 'claude', [...roots.claude]);
  expect(missingAgentEntries).toBeUndefined();
  const secondAgentEntries = await loadAgentEntries('/missing', 'codex', [...roots.codex]);
  expect(secondAgentEntries).toBeUndefined();
  const thirdAgentEntries = loadAgentEntries(root, 'codex', [root]);
  await expect(thirdAgentEntries).resolves.toBeUndefined();
});

test('loadAgentEntries refuses Pi files outside their roots', async () => {
  const tempDir = tmpdir();
  const outside = await mkdtemp(join(tempDir, 'agent-outside-'));
  const secondTempDir = tmpdir();
  const root = await mkdtemp(join(secondTempDir, 'agent-root-'));
  const file = join(outside, 'chat.jsonl');

  await writeFile(file, '{}');

  const agentEntries = loadAgentEntries(file, 'pi', [root]);
  await expect(agentEntries).resolves.toBeUndefined();
});

test('loadAgentEntries refuses copilot journals outside their roots', async () => {
  const tempDir = tmpdir();
  const outside = await mkdtemp(join(tempDir, 'copilot-outside-'));
  const file = join(outside, 'chat.jsonl');

  await writeFile(file, JSON.stringify({
    kind: 0,
    v: {
      sessionId: 'outside',
      requests: [{
        requestId: 'r0',
        timestamp: Date.parse('2026-02-01T10:00:00.000Z'),
        message: { text: 'Prompt' },
        response: [{ value: 'Reply' }],
      }],
    },
  }));

  const secondTempDir = tmpdir();
  const root = await mkdtemp(join(secondTempDir, 'copilot-root-'));

  const agentEntries = loadAgentEntries(file, 'copilot', [root]);
  await expect(agentEntries).resolves.toBeUndefined();
});

test('loadAgentEntries reads antigravity transcripts and refuses ones outside their roots', async () => {
  const tempDir = tmpdir();
  const root = await mkdtemp(join(tempDir, 'antigravity-root-'));
  const logs = join(root, 'brain', 'conv-1', '.system_generated', 'logs');

  await mkdir(logs, { recursive: true });

  const file = join(logs, 'transcript_full.jsonl');

  await writeFile(file, JSON.stringify({
    source: 'USER_EXPLICIT',
    created_at: '2026-04-01T08:00:00.000Z',
    content: 'Hello Antigravity',
  }));

  const agentEntries = loadAgentEntries(file, 'antigravity', [root]);
  await expect(agentEntries).resolves.toHaveLength(1);

  const secondTempDir = tmpdir();
  const outside = await mkdtemp(join(secondTempDir, 'antigravity-outside-'));

  const secondAgentEntries = loadAgentEntries(file, 'antigravity', [outside]);
  await expect(secondAgentEntries).resolves.toBeUndefined();
});

test('asks the Cursor store for the sessions of one project', async () => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'agents-cursor-'));
  const store = join(home, 'state.vscdb');
  const roots = rootsWith(home, { cursor: [store] });

  await listAgentSessions(roots, 'cursor', '/repo/app');

  expect(listCursorSessions).toHaveBeenCalledWith([store], '/repo/app');
});

describe('listNewestSessions', () => {
  const homeWithTwo = async (): Promise<string> => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'newest-'));
    const claude = join(home, '.claude', 'projects', 'p');

    await mkdir(claude, { recursive: true });

    const items = [['old', '01'], ['new', '09']];

    for (const [name, day] of items) {
      await writeFile(join(claude, `${String(name)}.jsonl`), JSON.stringify({
        type: 'user',
        uuid: String(name),
        timestamp: `2026-01-${String(day)}T00:00:00Z`,
        message: {
          role: 'user',
          content: 'Hi',
        },
      }));
    }

    return home;
  };

  test('gathers sessions from every project, newest first', async () => {
    const home = await homeWithTwo();
    const sessions = await listNewestSessions(resolveAgentPaths({
      env: {},
      home,
    }), 10);

    const mapped = sessions
      .map((session) => {
        return session.id;
      });
    expect(mapped).toEqual(['new', 'old']);
  });

  test('stops at the cap it was given', async () => {
    const home = await homeWithTwo();
    const sessions = await listNewestSessions(resolveAgentPaths({
      env: {},
      home,
    }), 1);

    const mapped = sessions
      .map((session) => {
        return session.id;
      });
    expect(mapped).toEqual(['new']);
  });
});
