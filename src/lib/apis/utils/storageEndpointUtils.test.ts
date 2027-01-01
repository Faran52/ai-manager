import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  refusalsOf,
  stubAgentEnv,
} from '@mocks/endpointRequestFixtures';

import { handleReclaimStorage, handleStorageReport } from './storageEndpointUtils';

vi.mock('node:os', { spy: true });

stubAgentEnv();

describe('storage reclaim endpoint', () => {
  test('removes rebuildable working files and reports what it freed', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'reclaim-api-'));
    const cache = join(home, '.claude', 'cache');

    await mkdir(cache, { recursive: true });
    await writeFile(join(cache, 'blob'), 'x'.repeat(500), 'utf8');

    const json = await handleReclaimStorage({ paths: [cache] }, { home });

    expect(json).toMatchObject({
      result: {
        removed: [cache],
        freedBytes: 500,
        refused: [],
      },
    });
  });

  test('refuses anything that is not rebuildable', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'reclaim-api-'));
    const projects = join(home, '.claude', 'projects');

    await mkdir(projects, { recursive: true });
    await writeFile(join(projects, 'a.jsonl'), 'kept', 'utf8');

    const reclaimStorage = await handleReclaimStorage({ paths: [projects] }, { home });
    const json = reclaimStorage;

    expect(json)
      .toMatchObject({ result: { refused: [projects] } });
  });

  test('falls back to the real home when none is given', async () => {
    const json = await handleReclaimStorage({ paths: ['/definitely/not/a/cache'] });

    expect(json).toMatchObject({
      result: {
        removed: [],
        refused: ['/definitely/not/a/cache'],
      },
    });
  });

  test('rejects a request that names no paths', async () => {
    const refusals = await refusalsOf([
      handleReclaimStorage({}),
      handleReclaimStorage({ paths: [] }),
      handleReclaimStorage({ paths: [4] }),
    ]);

    expect(refusals).toHaveLength(3);
  });
});

describe('storage endpoint', () => {
  test('reports what the agents hold', { timeout: 30_000 }, async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'storage-api-'));

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'big.jsonl'), 'x'.repeat(500), 'utf8');

    const json = await handleStorageReport({}, { home });
    expect(json).toMatchObject({ agents: [{ agent: 'claude' }] });
  });

  test('measures the real home when the caller names none', { timeout: 30_000 }, async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'storage-home-'));
    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'big.jsonl'), 'x'.repeat(500), 'utf8');
    vi.mocked(homedir).mockReturnValue(home);

    const report = await handleStorageReport({});

    expect(report).toMatchObject({ agents: [{ agent: 'claude' }] });
  });
});
