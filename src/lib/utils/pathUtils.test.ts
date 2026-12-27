import {
  mkdir,
  mkdtemp,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { containedIn } from './pathUtils';

const workspace = async (): Promise<string> => {
  const path = join(tmpdir(), 'containment-');
  return mkdtemp(path);
};

describe('containedIn', () => {
  test('accepts files nested inside a root', async () => {
    const root = await workspace();
    const file = join(root, 'projects', 'a.jsonl');

    await mkdir(join(root, 'projects'), { recursive: true });
    await writeFile(file, '');

    const secondContainedIn = await containedIn([root], file);
    expect(secondContainedIn).toBe(true);
    const projectsContainedIn = await containedIn([join(root, 'projects')], file);
    expect(projectsContainedIn).toBe(true);
  });

  test('rejects paths outside every root', async () => {
    const root = await workspace();
    const secondWorkspace = await workspace();
    const other = join(secondWorkspace, 'elsewhere.jsonl');

    await writeFile(other, '');

    const secondContainedIn = await containedIn([root], other);
    expect(secondContainedIn).toBe(false);
  });

  test('rejects missing candidates and unusable roots', async () => {
    const root = await workspace();

    const secondContainedIn = await containedIn([root], join(root, 'missing.jsonl'));
    expect(secondContainedIn).toBe(false);
    const missingDirContainedIn = await containedIn([join(root, 'missing-dir')], root);
    expect(missingDirContainedIn).toBe(false);
  });

  test('follows symlinks to their real destination before judging', async () => {
    const root = await workspace();
    const outsideDir = await workspace();
    const outside = join(outsideDir, 'secret.jsonl');

    await writeFile(outside, '');
    await symlink(outside, join(root, 'link.jsonl'));

    const secondContainedIn = await containedIn([root], join(root, 'link.jsonl'));
    expect(secondContainedIn).toBe(false);
  });
});
