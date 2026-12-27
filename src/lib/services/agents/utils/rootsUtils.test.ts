import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from 'vitest';

import { resolveAgentPaths, rootProfileLabel } from './rootsUtils';

test('resolves every agent path on Linux with environment overrides', () => {
  const paths = resolveAgentPaths({
    home: '/home/me',
    platform: 'linux',
    env: {
      CLAUDE_CONFIG_DIR: '/claude',
      CODEX_HOME: '/codex',
    },
  });

  const keys = Object.keys(paths);
  expect(keys).toHaveLength(8);
  expect(paths.claude).toEqual(['/claude']);
  expect(paths.codex).toEqual(['/codex']);
  expect(paths.codebuddy).toEqual(['/home/me/.codebuddy']);
  expect(paths.pi).toEqual(['/home/me/.pi/agent/sessions']);
  expect(paths.ompi).toEqual(['/home/me/.omp/agent/sessions']);
});

test('uses platform-specific editor locations and default paths', () => {
  const mac = resolveAgentPaths({
    home: '/Users/me',
    platform: 'darwin',
    env: {},
  });
  const windows = resolveAgentPaths({
    home: 'C:/Users/me',
    platform: 'win32',
    env: {},
  });

  expect(mac.copilot[0]).toContain('Library/Application Support/Code/User/workspaceStorage');
  expect(windows.copilot[0]).toContain('AppData/Roaming/Code/User/workspaceStorage');
  expect(windows.cursor[0]).toContain('AppData/Roaming/Cursor/User/globalStorage/state.vscdb');
  expect(windows.cursor[1]).toContain('AppData/Roaming/Cursor/User/workspaceStorage');
  expect(mac.claude[0]).toBe('/Users/me/.claude');
  expect(mac.codex[0]).toBe('/Users/me/.codex');
});

test('finds a differently named sibling profile and keeps the default first', async () => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'roots-'));

  await mkdir(join(home, '.claude'));
  await mkdir(join(home, '.claude-work'));
  await mkdir(join(home, '.Claude-Personal'));
  await mkdir(join(home, '.codex-alt'));

  const paths = resolveAgentPaths({
    home,
    platform: 'linux',
    env: {},
  });

  expect(paths.claude).toEqual([
    join(home, '.claude'),
    join(home, '.Claude-Personal'),
    join(home, '.claude-work'),
  ]);

  expect(paths.codex).toEqual([join(home, '.codex'), join(home, '.codex-alt')]);
});

test('leaves a file that merely shares the prefix out of the sibling scan', async () => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'roots-'));

  await mkdir(join(home, '.claude'));
  await writeFile(join(home, '.claude.json'), '{}');

  const paths = resolveAgentPaths({
    home,
    platform: 'linux',
    env: {},
  });

  expect(paths.claude).toEqual([join(home, '.claude')]);
});

test('labels a sibling by the name that sets it apart from the default', () => {
  const usersMeRootProfileLabel = rootProfileLabel('/Users/me/.claude-personal', '.claude');
  expect(usersMeRootProfileLabel).toBe('Personal');
  const secondRootProfileLabel = rootProfileLabel('/Users/me/.Claude-Personal', '.claude');
  expect(secondRootProfileLabel).toBe('Personal');
  const thirdRootProfileLabel = rootProfileLabel('/Users/me/.claude_WORK', '.claude');
  expect(thirdRootProfileLabel).toBe('Work');
});

test('gives the plain default root no profile label', () => {
  const usersMeRootProfileLabel = rootProfileLabel('/Users/me/.claude', '.claude');
  expect(usersMeRootProfileLabel).toBeUndefined();
  const secondRootProfileLabel = rootProfileLabel('/Users/me/.CLAUDE', '.claude');
  expect(secondRootProfileLabel).toBeUndefined();
});

test('gives a root outside the naming convention no profile label', () => {
  const usersMeRootProfileLabel = rootProfileLabel('/Users/me/custom-claude-dir', '.claude');
  expect(usersMeRootProfileLabel).toBeUndefined();
});

test('gives a sibling with nothing left after the separator no profile label', () => {
  const usersMeRootProfileLabel = rootProfileLabel('/Users/me/.claude---', '.claude');
  expect(usersMeRootProfileLabel).toBeUndefined();
});

test('finds a sibling even where an explicit CLAUDE_CONFIG_DIR points elsewhere', async () => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'roots-'));

  await mkdir(join(home, '.claude'));
  await mkdir(join(home, '.claude-work'));

  const paths = resolveAgentPaths({
    home,
    platform: 'linux',
    env: { CLAUDE_CONFIG_DIR: join(home, '.claude-work') },
  });

  expect(paths.claude).toEqual([join(home, '.claude-work'), join(home, '.claude')]);
});
