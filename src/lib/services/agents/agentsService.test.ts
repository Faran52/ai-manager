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
} from 'vitest';

import {
  listAgentProjects,
  listAgentSessions,
  listNewestSessions,
  loadAgentEntries,
  resolveAgentPaths,
} from './agentsService';

import type { AgentRoots } from './agentsService';

const rootsWith = (
  home: string,
  overrides: Partial<AgentRoots>,
): AgentRoots => {
  return {
    ...resolveAgentPaths({
      env: {},
      home,
    }),
    ...overrides,
  };
};

test('aggregates projects and dispatches session discovery by agent', async () => {
  const home = await mkdtemp(join(tmpdir(), 'agents-home-'));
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
  await writeFile(join(codex, 'sessions', 'rollout-c.jsonl'), [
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
  ].join('\n'));

  const roots = rootsWith(home, {
    claude: [claude],
    codex: [codex],
  });
  const projects = await listAgentProjects(roots);

  expect(projects.map((project) => {
    return project.agent;
  }).sort((left, right) => {
    return left.localeCompare(right);
  })).toEqual(['claude', 'codex']);
  expect(await listAgentSessions(roots, 'claude', 'p')).toHaveLength(1);
  expect(await listAgentSessions(roots, 'codex', '/c')).toHaveLength(1);
  expect(await listAgentSessions(roots, 'codex')).toHaveLength(1);
});

test('carries a sibling profile through to its projects and sessions', async () => {
  const home = await mkdtemp(join(tmpdir(), 'agents-profile-'));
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

  expect(projects.find((project) => {
    return project.id === 'p';
  })?.profile).toBeUndefined();
  expect(projects.find((project) => {
    return project.id === 'q';
  })?.profile).toBe('Personal');

  const sessions = await listAgentSessions(roots, 'claude', 'q');

  expect(sessions[0]?.profile).toBe('Personal');
});

test('routes CodeBuddy through the Claude reader and Pi through its own', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agent-families-'));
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

  expect(new Set((await listAgentProjects(roots)).map((project) => {
    return project.agent;
  }))).toEqual(new Set(['codebuddy', 'pi']));
  expect(await listAgentSessions(roots, 'codebuddy', 'buddy')).toMatchObject([{ agent: 'codebuddy' }]);
  expect(await loadAgentEntries(session?.filePath ?? '', 'pi', [pi])).toHaveLength(1);
  expect(await loadAgentEntries('/missing', 'claude', [...roots.claude])).toBeUndefined();
  expect(await loadAgentEntries('/missing', 'codex', [...roots.codex])).toBeUndefined();
  await expect(loadAgentEntries(root, 'codex', [root])).resolves.toBeUndefined();
});

test('loadAgentEntries refuses Pi files outside their roots', async () => {
  const outside = await mkdtemp(join(tmpdir(), 'agent-outside-'));
  const root = await mkdtemp(join(tmpdir(), 'agent-root-'));
  const file = join(outside, 'chat.jsonl');

  await writeFile(file, '{}');

  await expect(loadAgentEntries(file, 'pi', [root])).resolves.toBeUndefined();
});

test('loadAgentEntries refuses copilot journals outside their roots', async () => {
  const outside = await mkdtemp(join(tmpdir(), 'copilot-outside-'));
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

  const root = await mkdtemp(join(tmpdir(), 'copilot-root-'));

  await expect(loadAgentEntries(file, 'copilot', [root])).resolves.toBeUndefined();
});

test('loadAgentEntries reads antigravity transcripts and refuses ones outside their roots', async () => {
  const root = await mkdtemp(join(tmpdir(), 'antigravity-root-'));
  const logs = join(root, 'brain', 'conv-1', '.system_generated', 'logs');

  await mkdir(logs, { recursive: true });

  const file = join(logs, 'transcript_full.jsonl');

  await writeFile(file, JSON.stringify({
    source: 'USER_EXPLICIT',
    created_at: '2026-04-01T08:00:00.000Z',
    content: 'Hello Antigravity',
  }));

  await expect(loadAgentEntries(file, 'antigravity', [root])).resolves.toHaveLength(1);

  const outside = await mkdtemp(join(tmpdir(), 'antigravity-outside-'));

  await expect(loadAgentEntries(file, 'antigravity', [outside])).resolves.toBeUndefined();
});

describe('listNewestSessions', () => {
  const homeWithTwo = async (): Promise<string> => {
    const home = await mkdtemp(join(tmpdir(), 'newest-'));
    const claude = join(home, '.claude', 'projects', 'p');

    await mkdir(claude, { recursive: true });

    for (const [name, day] of [['old', '01'], ['new', '09']]) {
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

    expect(sessions.map((session) => {
      return session.id;
    })).toEqual(['new', 'old']);
  });

  test('stops at the cap it was given', async () => {
    const home = await homeWithTwo();
    const sessions = await listNewestSessions(resolveAgentPaths({
      env: {},
      home,
    }), 1);

    expect(sessions.map((session) => {
      return session.id;
    })).toEqual(['new']);
  });
});
