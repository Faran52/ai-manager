import {
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
} from 'vitest';

import { repoRootOf, withRepoRoots } from './worktreeUtils';

import type { ProjectSummary } from '../types';

const project = (overrides: Partial<ProjectSummary> = {}): ProjectSummary => {
  const projectSummary: ProjectSummary = {
    agent: 'claude',
    id: 'p1',
    name: 'app',
    actualPath: '/repo/app',
    sessionCount: 2,
    messageCount: 8,
    lastActivityMs: 10,
    ...overrides,
  };
  return projectSummary;
};

describe('repoRootOf', () => {
  let root = '';

  beforeEach(async () => {
    const tempDir = tmpdir();
    root = await mkdtemp(join(tempDir, 'aim-worktree-'));
  });

  afterEach(async () => {
    await rm(root, {
      recursive: true,
      force: true,
    });
  });

  test('names the repository a linked worktree belongs to', async () => {
    await writeFile(join(root, '.git'), 'gitdir: /repo/app/.git/worktrees/feature-x\n', 'utf8');

    const repoRoot = await repoRootOf(root);
    expect(repoRoot).toBe('/repo/app');
  });

  test('tolerates the whitespace git writes around the pointer', async () => {
    await writeFile(join(root, '.git'), '  gitdir:   /repo/app/.git/worktrees/wt  \n\n', 'utf8');

    const repoRoot = await repoRootOf(root);
    expect(repoRoot).toBe('/repo/app');
  });

  test('says nothing for a folder with no git marker at all', async () => {
    const repoRoot = await repoRootOf(root);
    expect(repoRoot).toBeUndefined();
  });

  test('names the repository of a Claude Code worktree that is gone', async () => {
    const repoRoot = await repoRootOf('/missing/app/.claude/worktrees/agent-1');
    expect(repoRoot).toBe('/missing/app');
  });

  test('says nothing for a main tree, whose .git is a directory', async () => {
    await writeFile(join(root, 'other'), 'x', 'utf8');

    const repoRoot = await repoRootOf(join(root, 'missing'));
    expect(repoRoot).toBeUndefined();
  });

  test.each([
    ['a marker that is not a gitdir pointer', 'ref: refs/heads/main\n'],
    ['worktrees naming a folder rather than the segment', 'gitdir: /repo/worktrees/app/.git\n'],
    ['a pointer with no worktrees segment at all', 'gitdir: /repo/app/.git\n'],
  ])('says nothing for %s', async (_case, marker) => {
    await writeFile(join(root, '.git'), marker, 'utf8');

    const repoRoot = await repoRootOf(root);
    expect(repoRoot).toBeUndefined();
  });
});

describe('withRepoRoots', () => {
  let root = '';

  beforeEach(async () => {
    const tempDir = tmpdir();
    root = await mkdtemp(join(tempDir, 'aim-worktree-'));
  });

  afterEach(async () => {
    await rm(root, {
      recursive: true,
      force: true,
    });
  });

  test('tags a worktree project with the repository that owns it', async () => {
    await writeFile(join(root, '.git'), 'gitdir: /repo/app/.git/worktrees/feature-x\n', 'utf8');

    const tagged = await withRepoRoots([
      project({ actualPath: '/repo/app' }),
      project({
        id: 'p2',
        name: 'feature-x',
        actualPath: root,
      }),
      project({
        id: 'p3',
        actualPath: undefined,
      }),
    ]);

    expect(tagged[0]?.repoPath).toBeUndefined();
    expect(tagged[1]?.repoPath).toBe('/repo/app');
    expect(tagged[2]?.repoPath).toBeUndefined();
  });

  test('hands back the very same list when nothing is a worktree', async () => {
    const projects = [project(), project({
      id: 'p2',
      actualPath: undefined,
    })];

    const secondWithRepoRoots = await withRepoRoots(projects);
    expect(secondWithRepoRoots).toBe(projects);
  });

  test('reads a folder once however many agents report it', async () => {
    await writeFile(join(root, '.git'), 'gitdir: /repo/app/.git/worktrees/wt\n', 'utf8');

    const tagged = await withRepoRoots([
      project({ actualPath: root }),
      project({
        id: 'p2',
        agent: 'codex',
        actualPath: root,
      }),
    ]);

    const mapped = tagged
      .map((entry) => {
        return entry.repoPath;
      });
    expect(mapped).toEqual(['/repo/app', '/repo/app']);
  });
});
